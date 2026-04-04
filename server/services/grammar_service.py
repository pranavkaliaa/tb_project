import os
import httpx
import asyncio
import language_tool_python
from typing import List,AsyncGenerator
import nltk
import hashlib
from datetime import datetime


# Import the strict schemas from your models domain (created in the previous step)
from models import GrammarSuggestion,StyleResponse
import db


# --- 1. LanguageTool Setup (Red Lines) ---
# Lazy initialization to prevent blocking the app startup
_lang_tool = None

def init_language_tool():
    """
    Explicitly initializes LanguageTool. 
    Intended to be called during server startup to pre-download dependencies.
    """
    global _lang_tool
    if _lang_tool is None:
        print("🔄 Initializing LanguageTool (this may download files on first run)...")
        # This is a blocking synchronous call
        _lang_tool = language_tool_python.LanguageTool('en-US')
        print("✅ LanguageTool initialized successfully.")

def get_language_tool():
    global _lang_tool
    if _lang_tool is None:
        # Fallback just in case it wasn't initialized
        init_language_tool()
    return _lang_tool

def close_language_tool():
    """Call this on application shutdown to free up RAM."""
    global _lang_tool
    if _lang_tool is not None:
        _lang_tool.close()
        _lang_tool = None

def _run_language_tool_sync(text: str) -> List[dict]:
    """Synchronous wrapper. Returns raw dicts for easy JSON serialization."""
    tool = get_language_tool()
    matches = tool.check(text)
    
    red_lines = []
    for match in matches:
        if match.replacements:
            bad_text = text[match.offset : match.offset + match.error_length]
            suggestion = GrammarSuggestion(
                original_text=bad_text,
                suggestion=match.replacements[0],
                explanation=match.message,
                line_type="red"
            )
            red_lines.append(suggestion.model_dump())
    return red_lines

# Retrieve environment variables
GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

def _get_cache_key(sentence: str, task: str) -> str:
    """Generates a unique hash string for a specific sentence and task."""
    unique_string = f"{task}::{sentence.strip()}"
    return hashlib.md5(unique_string.encode('utf-8')).hexdigest()

async def _call_coedit(sentence: str, task: str, explanation: str, line_type: str, client: httpx.AsyncClient) -> dict:
    """Hits the CoEdit GPU endpoint, utilizing MongoDB for distributed caching."""
    
    cache_key = _get_cache_key(sentence, task)
    
    # 1. Check MongoDB First
    if db.db_connected:
        cached_doc = await db.grammar_cache_collection.find_one({"_id": cache_key})
        if cached_doc:
            edited_text = cached_doc.get("edited_text")
            
            # If the cached result means "no change needed"
            if not edited_text or edited_text.strip().lower() == sentence.strip().lower():
                return None
                
            # Otherwise, yield the cached suggestion instantly
            suggestion = GrammarSuggestion(
                original_text=sentence,
                suggestion=edited_text,
                explanation=explanation,
                line_type=line_type
            )
            return suggestion.model_dump()

    # 2. If not in Mongo (or Mongo is down), call the GPU
    try:
        response = await client.post(
            f"{GPU_SERVER_URL}/v1/grammar/edit",
            json={"text": sentence, "task": task},
            headers={"X-Internal-API-Key": INTERNAL_API_KEY},
            timeout=20.0 
        )
        response.raise_for_status()
        edited_text = response.json()["edited_text"]
        
        # 3. Save the raw result to MongoDB using an Upsert
        # The TTL index we created will automatically delete this after 1 hour
        if db.db_connected:
            await db.grammar_cache_collection.update_one(
                {"_id": cache_key},
                {
                    "$set": {
                        "edited_text": edited_text,
                        "created_at": datetime.utcnow()
                    }
                },
                upsert=True
            )
        
        # 4. Return the suggestion if a change was actually made
        if edited_text and edited_text.strip().lower() != sentence.strip().lower():
            suggestion = GrammarSuggestion(
                original_text=sentence,
                suggestion=edited_text,
                explanation=explanation,
                line_type=line_type
            )
            return suggestion.model_dump()
            
        return None
        
    except Exception as e:
        print(f"⚠️ CoEdit Failed ({line_type}) for '{sentence[:20]}...': {repr(e)}")
        return None

# --- Combined Orchestration ---
async def analyze_grammar_stream(text: str, audience: str = "General", tone: str = "Neutral") -> AsyncGenerator[dict, None]:
    if not text or not text.strip():
        yield {"status": "done", "line_type": "all", "suggestions": []}
        return

    # 1. Fire off LanguageTool immediately
    red_task = asyncio.create_task(asyncio.to_thread(_run_language_tool_sync, text))

    # 2. Break the massive text into manageable sentences
    sentences: List[str] = []
    for paragraph in text.split('\n'):
        if paragraph.strip():
            sentences.extend(nltk.sent_tokenize(paragraph))

    tone_instruction = f"Rewrite to make this {tone.lower()}" if tone.lower() != "neutral" else "Make this text neutral"
    
    # 3. Use a Semaphore to prevent DDoS-ing your own GPU server
    # This allows max 15 concurrent sentence requests at a time
    semaphore = asyncio.Semaphore(15)

    async def bounded_coedit_call(sentence: str, task: str, explanation: str, line_type: str, client: httpx.AsyncClient):
        async with semaphore:
            return await _call_coedit(sentence, task, explanation, line_type, client)

    # 4. Stream results
    async with httpx.AsyncClient(limits=httpx.Limits(max_connections=50)) as client:
        llm_tasks = []
        for sentence in sentences:
            # Skip tiny fragments that don't need stylistic editing
            if len(sentence.strip()) < 5:
                continue
                
            llm_tasks.append(bounded_coedit_call(
                sentence, "Rewrite to make this easier to understand", "Rewritten for better clarity and flow.", "blue", client
            ))
            llm_tasks.append(bounded_coedit_call(
                sentence, "Paraphrase this", "Alternative phrasing for better engagement.", "green", client
            ))
            llm_tasks.append(bounded_coedit_call(
                sentence, tone_instruction, f"Adjusted to match a {tone} tone.", "purple", client
            ))

        # Yield Red instantly
        try:
            red_results = await red_task
            yield {"status": "partial", "line_type": "red", "suggestions": red_results}
        except Exception as e:
            yield {"status": "partial", "line_type": "red", "suggestions": [], "error": str(e)}

        # Yield Blue, Green, Purple instantly as each individual sentence finishes!
        for completed_task in asyncio.as_completed(llm_tasks):
            result = await completed_task
            if result:
                 yield {"status": "partial", "line_type": result["line_type"], "suggestions": [result]}

    # 5. Signal completion
    yield {"status": "done"}