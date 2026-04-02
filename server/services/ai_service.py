import re
import httpx
from typing import List, Dict, Any
import os

GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8001")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

async def run_ai_sentence_detection(raw_text: str, http_client: httpx.AsyncClient) -> Dict[str, Any]:
    """Splits text into sentences and sends them as a single batch to the GPU."""
    
    # Split text intelligently while preserving the original sentences
    raw_sentences = re.split(r'(?<=[.!?;\n]) +|\n+', raw_text)
    sentences: List[str] = [s.strip() for s in raw_sentences if s.strip()]

    if not sentences:
        return {"overall_ai_probability": 0.0, "sentences": []}

    try:
        # Note the updated endpoint URL: /v1/detect-ai-batch
        response = await http_client.post(
            f"{GPU_SERVER_URL}/v1/detect-ai-batch",
            headers={"X-Internal-API-Key": INTERNAL_API_KEY},
            json={"texts": sentences},
            timeout=30.0 # Slightly longer timeout since it's doing the whole batch
        )
        
        if response.status_code == 200:
            data = response.json()
            gpu_results = data.get("results", [])
            
            sentence_results = []
            valid_probs = []
            
            # Map the results back to their original sentences
            for i, res in enumerate(gpu_results):
                sentence = sentences[i]
                ai_prob = res.get("ai_probability", 0.0)
                
                # Default short strings to Human to avoid false positives
                if len(sentence.split()) < 3:
                    ai_prob = 0.0
                else:
                    valid_probs.append(ai_prob)
                    
                label = "AI" if ai_prob > 0.5 else "Human"
                
                sentence_results.append({
                    "sentence": sentence,
                    "label": label,
                    "ai_probability": round(ai_prob * 100, 2)
                })
                
            overall_prob = sum(valid_probs) / len(valid_probs) if valid_probs else 0.0

            return {
                "overall_ai_probability": round(overall_prob * 100, 2),
                "sentences": sentence_results
            }
            
    except Exception as e:
        print(f"⚠️ GPU AI Batch Detection Error: {e}")

    # Fallback if the GPU server fails
    return {
        "overall_ai_probability": 0.0,
        "sentences": [{"sentence": s, "label": "Human", "ai_probability": 0.0} for s in sentences]
    }