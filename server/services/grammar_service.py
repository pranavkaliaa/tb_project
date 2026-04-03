import os
import asyncio
import language_tool_python
from typing import List,AsyncGenerator
from fastapi import status
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_ollama import ChatOllama

# Import the strict schemas from your models domain (created in the previous step)
from models import GrammarSuggestion,StyleResponse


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
GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8001")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")
CUSTOM_LLM_MODEL = os.getenv("CUSTOM_LLM_MODEL", "qwen2.5:14b")

# Initialize the native Ollama LLM
llm = ChatOllama(
    base_url=GPU_SERVER_URL,
    model=CUSTOM_LLM_MODEL,
    temperature=0.0, # Strict 0.0 for analytical tasks
    # Inject the required custom headers for your GPU server's Security dependency
    client_kwargs={
        "headers": {
            "X-Internal-API-Key": INTERNAL_API_KEY,
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        }
    }
)

# Bind the Pydantic schema directly to the model. 
# Ollama natively supports this via JSON schema enforcement.
structured_llm = llm.with_structured_output(StyleResponse)

# --- 3. Combined Orchestration ---
async def analyze_grammar_stream(text: str, audience: str = "General", tone: str = "Neutral") -> AsyncGenerator[dict, None]:
    """
    Yields 'red' (LanguageTool), then 'blue', 'green', and 'purple' (LLM) suggestions.
    """
    if not text or not text.strip():
        yield {"status": "done", "line_type": "all", "suggestions": []}
        return

    # 1. Fire off both tasks simultaneously
    red_task = asyncio.create_task(asyncio.to_thread(_run_language_tool_sync, text))

    # 2. Fire off the heavy LLM stylistic task using Classic Grammarly logic
    system_prompt = f"""You are an expert copyeditor mimicking the 'Grammarly Classic' experience.
The user has set their writing goals:
- Target Audience: {audience}
- Desired Tone: {tone}

Analyze the text and provide suggestions categorizing them STRICTLY into these three types:
1. 'blue' (Clarity): Fix wordy, awkward, or confusing phrasing. Make it concise and direct.
2. 'green' (Engagement): Enhance vocabulary. Replace bland, overused words (like 'very', 'good', 'bad') with compelling alternatives.
3. 'purple' (Delivery): Adjust the phrasing so it perfectly matches the requested tone ({tone}) and audience ({audience}). Fix anything that sounds off-target.

Rules:
- DO NOT check for basic spelling or simple punctuation errors (another tool handles that).
- Extract the exact original text segment, provide a better suggestion, and briefly explain why.
"""
    
    messages = [
        SystemMessage(
            content=system_prompt
        ),
        HumanMessage(content=f"Text to analyze:\n\n{text}")
    ]
    llm_task = asyncio.create_task(structured_llm.ainvoke(messages))

    # 2. Wait for the fast task (LanguageTool) and yield immediately
    try:
        red_results = await red_task
        yield {"status": "partial", "line_type": "red", "suggestions": red_results}
    except Exception as e:
        print(f"⚠️ LanguageTool Error: {e}")
        yield {"status": "partial", "line_type": "red", "suggestions": [], "error": str(e)}

    # 3. Wait for the heavy LLM task and yield when ready
    try:
        llm_response = await llm_task
        llm_results = [s.model_dump() for s in llm_response.suggestions] if (llm_response and llm_response.suggestions) else []
        
        # Stream each category separately so the frontend can animate them in one by one
        for color in ["blue", "green", "purple"]:
            color_results = [s for s in llm_results if s["line_type"] == color]
            if color_results:
                yield {"status": "partial", "line_type": color, "suggestions": color_results}

    except Exception as e:
        print(f"⚠️ LLM Style Error: {e}")
        yield {"status": "partial", "line_type": "llm_features", "suggestions": [], "error": "Style engine failed."}
    # 4. Signal completion so the frontend knows to stop showing loading states
    yield {"status": "done"}