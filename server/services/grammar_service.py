import os
import httpx
import asyncio
import difflib
import string
import traceback
from typing import AsyncGenerator, List, Dict

GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8000")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

# Increased semaphore since we are running 3x the requests. The H200 can easily handle 15.
gpu_semaphore = asyncio.Semaphore(5) 

async def _call_gec_model(text: str, instruction: str) -> str:
    """Hits the local CoEdit endpoint."""
    async with httpx.AsyncClient(limits=httpx.Limits(max_connections=100)) as client:
        response = await client.post(
            f"{GPU_SERVER_URL}/api/gec/correct",
            json={"text": text, "instruction": instruction},
            headers={"X-Internal-API-Key": INTERNAL_API_KEY},
            timeout=120.0 
        )
        response.raise_for_status()
        
        if "application/json" not in response.headers.get("content-type", ""):
            return text

        return response.json().get("corrected_text", "")

def _build_json_from_diff(original: str, corrected: str, pass_intent: str, target_tone: str) -> list:
    """
    Generates UI-compliant JSON. 
    Now strictly forces colors based on the `pass_intent` (correctness, clarity, tone).
    """
    if not original.strip().endswith(('.', '!', '?')) and corrected.strip().endswith('.'):
        corrected = corrected.strip()[:-1]

    if original.strip() == corrected.strip():
        return []

    orig_words, corr_words = original.split(), corrected.split()
    matcher = difflib.SequenceMatcher(None, orig_words, corr_words)
    suggestions = []

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag != 'equal':
            orig_snippet = " ".join(orig_words[i1:i2])
            new_snippet = " ".join(corr_words[j1:j2])
            
            if not new_snippet.strip() and tag == 'delete':
                start_orig, start_corr = max(0, i1 - 1), max(0, j1 - 1)
                orig_snippet = " ".join(orig_words[start_orig:i2])
                new_snippet = " ".join(corr_words[start_corr:j2])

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
                "line_type": line_type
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

    async def process_para(p_id: str, text: str):
        async with gpu_semaphore:
            try:
                # 1. Define our concurrent passes
                tasks = [
                    # Pass 1: Strict Correctness (Red)
                    _call_gec_model(text, "Fix grammatical errors in this sentence: "),
                    # Pass 2: Clarity & Vocab (Blue/Green)
                    _call_gec_model(text, "Make this sentence clearer: ") 
                ]
                
                # Pass 3: Tone (Purple) - Only run if they selected a specific tone
                if tone.lower() not in ["neutral", "general", "none", ""]:
                    tasks.append(_call_gec_model(text, f"Rewrite this sentence to make it more {tone.lower()}: "))

                # 2. Execute all 2-3 passes simultaneously on the GPU!
                results = await asyncio.gather(*tasks)

                # 3. Process the diffs and assign the explicit colors
                all_suggestions = []
                
                # Correctness results
                all_suggestions.extend(_build_json_from_diff(text, results[0], "correctness", tone))
                # Clarity results
                all_suggestions.extend(_build_json_from_diff(text, results[1], "clarity", tone))
                # Tone results (if it was executed)
                if len(results) > 2:
                    all_suggestions.extend(_build_json_from_diff(text, results[2], "tone", tone))

                # 4. Clean up overlaps (e.g. if Clarity and Correctness both fixed a missing comma)
                final_suggestions = _deduplicate_suggestions(all_suggestions)
                
                return p_id, final_suggestions
            except Exception as e:
                print(f"⚠️ Error processing paragraph {p_id}: {repr(e)}")
                traceback.print_exc()
                return p_id, []

    # Run the multi-pass logic for all active paragraphs concurrently
    tasks = [process_para(p["id"], p["text"]) for p in active_paragraphs]

    for completed_task in asyncio.as_completed(tasks):
        p_id, suggestions = await completed_task
        if suggestions:
            # Stream the combined array of red, blue, green, and purple suggestions back
            for suggestion in suggestions:
                yield {
                    "status": "partial",
                    "paragraph_id": p_id, 
                    "line_type": suggestion["line_type"],
                    "suggestions": [suggestion] # Sending one at a time via stream
                }

    yield {"status": "done"}