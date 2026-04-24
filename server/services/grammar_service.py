import os
import httpx
import asyncio
import difflib
import re
import string
import traceback
import string
from typing import AsyncGenerator, List, Dict

GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8000")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

http_client = httpx.AsyncClient(
    limits=httpx.Limits(max_connections=100, max_keepalive_connections=50),
    timeout=httpx.Timeout(60.0)
)

# Increased semaphore since we are running 3x the requests. The H200 can easily handle 15.
tunnel_semaphore = asyncio.Semaphore(10)

async def _call_remote_endpoint(text: str, system_prompt: str, endpoint_path: str) -> str:
    """Formats the prompt specifically for Qwen 2.5 (ChatML) and sends it to Linux."""
    
    # Fail-safe: Don't send empty strings to the GPU
    if not text or not text.strip():
        return text

    endpoint = f"{GPU_SERVER_URL.rstrip('/')}{endpoint_path}"
    
    # 2. UNIFIED ARCHITECTURE: We route everything to Qwen 2.5 now using ChatML
    final_prompt = (
        f"<|im_start|>system\n"
        f"/no_think {system_prompt}<|im_end|>\n"
        f"<|im_start|>user\n"
        f"Original Text: {text}<|im_end|>\n"
        f"<|im_start|>assistant\n"
    )

    payload = {"text": "", "instruction": final_prompt}
    headers = {"X-Internal-API-Key": INTERNAL_API_KEY}

    try:
        # 3. FAST POST: Using the global Keep-Alive client
        response = await http_client.post(endpoint, json=payload, headers=headers)
        response.raise_for_status()
        
        output = response.json().get("corrected_text", "").strip()

        import re
        output = re.sub(r'<think>.*?</think>', '', output, flags=re.DOTALL).strip()
        
        # 4. CLEANER STRIPPING: Safely remove rogue wrapping quotes
        if output.startswith('"') and output.endswith('"'):
            output = output[1:-1].strip()
            
        return output

    # 5. GRANULAR ERROR HANDLING: Know exactly why it failed
    except httpx.TimeoutException:
        print(f"⏳ Timeout on {endpoint_path} for text: {text[:20]}...")
        return text
    except httpx.HTTPStatusError as e:
        print(f"🛑 HTTP {e.response.status_code} Error on {endpoint_path}: {e.response.text[:100]}")
        return text
    except Exception as e:
        print(f"⚠️ Remote Connection Error on {endpoint_path}: {repr(e)}")
        return text

def _build_json_from_diff(original: str, corrected: str, pass_intent: str, target_tone: str) -> list:
    """
    Generates UI-compliant JSON. 
    Now strictly forces colors based on the `pass_intent` (correctness, clarity, tone).
    """
    if not original.strip().endswith(('.', '!', '?')) and corrected.strip().endswith('.'):
        corrected = corrected.strip()[:-1]

    if original.strip() == corrected.strip():
        return []

    # Use regex to find exact character boundaries of each word
    orig_word_matches = list(re.finditer(r'\S+', original))
    corr_word_matches = list(re.finditer(r'\S+', corrected))

    orig_words = [m.group() for m in orig_word_matches]
    corr_words = [m.group() for m in corr_word_matches]

    matcher = difflib.SequenceMatcher(None, orig_words, corr_words)
    suggestions = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag != 'equal':
            orig_snippet = " ".join(orig_words[i1:i2])
            new_snippet = " ".join(corr_words[j1:j2])

            # Calculate EXACT start and end character offsets within the sentence
            start_char = orig_word_matches[i1].start() if i1 < len(orig_word_matches) else len(original)
            end_char = orig_word_matches[i2 - 1].end() if i2 > i1 and (i2 - 1) < len(orig_word_matches) else start_char
            
            if not new_snippet.strip() and tag == 'delete':
                start_orig, start_corr = max(0, i1 - 1), max(0, j1 - 1)
                orig_snippet = " ".join(orig_words[start_orig:i2])
                new_snippet = " ".join(corr_words[start_corr:j2])
                # Recalculate offsets for the expanded snippet
                start_char = orig_word_matches[start_orig].start() if start_orig < len(orig_word_matches) else len(original)

            # --- HARDCODED COLOR ROUTING BASED ON THE AI PASS ---
            if pass_intent == "correctness":
                line_type = "red"
                explanation = "Grammar or spelling correction."
            elif pass_intent == "tone":
                line_type = "purple"
                explanation = f"Adjusted for a {target_tone.lower()} tone."
            else: # clarity pass
                # Distinguish between Blue (Clarity) and Green (Vocab) based on word count
                if len(orig_snippet.split()) == 1 and len(new_snippet.split()) == 1:
                    line_type = "green"
                    explanation = "Enhanced vocabulary choice."
                else:
                    line_type = "blue"
                    explanation = "Rewritten for better clarity and flow."

            suggestions.append({
                "original_text": orig_snippet,
                "suggestion": new_snippet,
                "explanation": explanation, 
                "line_type": line_type,
                "local_start": start_char, # <-- NEW: Sending exact start coordinate
                "local_end": end_char      # <-- NEW: Sending exact end coordinate
            })
            
    return suggestions

def _deduplicate_suggestions(suggestions: list) -> list:
    """Removes duplicate suggestions so the UI doesn't show the exact same fix twice."""
    seen = set()
    unique = []
    for s in suggestions:
        # Create a unique signature for the edit
        sig = f"{s['original_text']}||{s['suggestion']}"
        if sig not in seen:
            seen.add(sig)
            unique.append(s)
    return unique

async def analyze_grammar_stream(document_id: str, paragraphs: List[Dict], audience: str = "General", tone: str = "Neutral") -> AsyncGenerator[dict, None]:
    if not paragraphs:
        yield {"status": "done", "line_type": "all", "suggestions": []}
        return

    active_paragraphs = [p for p in paragraphs if not p.get("locked", False)]
    if not active_paragraphs:
         yield {"status": "done"}
         return

    # Task A: The Instant Red Pass (Spelling & Basic Grammar)
    async def fetch_tier1(p_id: str, text: str):
        if not text.strip(): return p_id, [] # Guard against blank frontend inputs
        
        # STRICT PROMPT: Only fix spelling.
        sys_prompt = "You are a strict proofreader. Fix ONLY spelling and basic grammar errors. Do not alter the sentence structure, vocabulary, or tone. Do not add any new sentences or facts. Output ONLY the fixed text."
        async with tunnel_semaphore:
            result = await _call_remote_endpoint(text, sys_prompt, "/api/gec/correct")
            return p_id, _build_json_from_diff(text, result, "correctness", tone)

    # Task B: The Deep Clarity Pass (Blue Lines)
    async def fetch_tier2_clarity(p_id: str, text: str):
        if not text.strip(): return p_id, []
        
        # ANTI-HALLUCINATION PROMPT
        sys_prompt = "You are a strict copyeditor. Rewrite the user's text to improve clarity and flow. DO NOT add new sentences, context, or facts that were not in the original text. Output ONLY the rewritten text."
        async with tunnel_semaphore:
            result = await _call_remote_endpoint(text, sys_prompt, "/api/gec/correct")
            return p_id, _build_json_from_diff(text, result, "clarity", tone)

    # Task C: The Deep Tone Pass (Purple/Green Lines)
    async def fetch_tier2_tone(p_id: str, text: str):
        if not text.strip(): return p_id, []
        
        # ANTI-HALLUCINATION PROMPT
        sys_prompt = f"You are a strict copyeditor. Rewrite the user's text to perfectly match a {tone.lower()} tone. DO NOT add new sentences, context, or facts that were not in the original text. Output ONLY the rewritten text."
        async with tunnel_semaphore:
            result = await _call_remote_endpoint(text, sys_prompt, "/api/gec/correct")
            return p_id, _build_json_from_diff(text, result, "tone", tone)

    def _normalize_for_dedup(text: str) -> str:
        """Strips punctuation, spaces, and casing to catch sneaky duplicates."""
        if not text: return ""
        return text.translate(str.maketrans('', '', string.punctuation)).strip().lower()
    
    # --- NEW: PRIORITY MERGE ENGINE ---
    async def process_paragraph_with_priority(p_id: str, text: str):
        # 1. Fire all passes for this paragraph simultaneously
        tasks = [
            fetch_tier1(p_id, text),          # Index 0: Red
            fetch_tier2_clarity(p_id, text) ,  # Index 1: Blue
            fetch_tier2_tone(p_id, text)     # Priority 3: GREEN (Vocabulary/Style/Etc)
        ]
        if tone.lower() not in ["neutral", "general", "none", ""]:
            tasks.append(fetch_tier2_tone(p_id, text)) # Index 2: Purple

        # 2. Wait for them all to finish (vLLM processes them in parallel instantly)
        results = await asyncio.gather(*tasks)

        seen_originals = set()
        final_suggestions = []

        # 3. Evaluate in strict priority order (Red -> Blue -> Green -> Purple)
        for pass_result in results:
            _, suggestions = pass_result
            for sug in suggestions:
                raw_original = sug.get("original_text", "")
                
                # Failsafe: Drop hallucinated blank originals immediately
                if not raw_original.strip():
                    continue
                # Normalize the text so "Cows " and "Cows," are treated as duplicates
                orig_key = _normalize_for_dedup(raw_original)
                
                # If a higher-priority pass already flagged this text, ignore the lower-priority one
                if orig_key not in seen_originals:
                    seen_originals.add(orig_key)
                    final_suggestions.append(sug)

        return p_id, final_suggestions


    # Run the Priority Merge concurrently across all paragraphs
    para_tasks = [process_paragraph_with_priority(p["id"], p["text"]) for p in active_paragraphs]

    for completed_para in asyncio.as_completed(para_tasks):
        try:
            p_id, unique_suggestions = await completed_para
            
            # Stream the deduplicated results to the frontend cleanly
            if unique_suggestions:
                for sug in unique_suggestions:
                    yield {
                        "status": "partial",
                        "paragraph_id": p_id, 
                        "line_type": sug["line_type"],
                        "suggestions": [sug] 
                    }
        except Exception as e:
            print(f"⚠️ Paragraph stream error: {e}")

    yield {"status": "done"}