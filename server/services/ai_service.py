import re
import httpx
from typing import List, Dict, Any
import os
import math

GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8001")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")


def calculate_burstiness_multiplier(sentences: List[str]) -> float:
    """Calculates standard deviation of sentence lengths to find robotic rhythms."""
    lengths = [len(s.split()) for s in sentences if len(s.split()) > 5]
    
    if len(lengths) < 3:
        return 1.0 
        
    mean = sum(lengths) / len(lengths)
    variance = sum((x - mean) ** 2 for x in lengths) / len(lengths)
    std_dev = math.sqrt(variance)
    
    if std_dev < 3.0:
        return 1.25  # Highly robotic/uniform
    elif std_dev < 4.5:
        return 1.10  # Somewhat robotic
    elif std_dev > 8.5:
        return 0.80  # Highly human/varied
    elif std_dev > 6.5:
        return 0.90  # Somewhat varied
    else:
        return 1.0

async def run_ai_sentence_detection(raw_text: str, http_client: httpx.AsyncClient) -> Dict[str, Any]:
    """Splits text, queries the GPU batch endpoint, and returns a clean average."""
    
    raw_sentences = re.split(r'(?<=[.!?;\n]) +|\n+', raw_text)
    sentences: List[str] = [s.strip() for s in raw_sentences if s.strip()]

    if not sentences:
        return {"overall_ai_probability": 0.0, "sentences": []}

    try:
        response = await http_client.post(
            f"{GPU_SERVER_URL}/v1/detect-ai-batch",
            headers={"X-Internal-API-Key": INTERNAL_API_KEY},
            json={"texts": sentences},
            timeout=30.0 
        )
        
        if response.status_code == 200:
            data = response.json()
            gpu_results = data.get("results", [])
            
            sentence_results = []
            valid_probs = []
            ai_sentence_count = 0
            
            for i, res in enumerate(gpu_results):
                sentence = sentences[i]
                ai_prob = res.get("ai_probability", 0.0)
                
                # Still ignore very short fragments (lists, headers)
                if len(sentence.split()) <= 5:
                    ai_prob = 0.0
                else:
                    valid_probs.append(ai_prob)
                    
                label = "AI" if ai_prob > 0.5 else "Human"
                if label == "AI":
                    ai_sentence_count += 1
                
                sentence_results.append({
                    "sentence": sentence,
                    "label": label,
                    "ai_probability": round(ai_prob * 100, 2)
                })
                
            # 1. Base Average
            base_overall_prob = sum(valid_probs) / len(valid_probs) if valid_probs else 0.0
            
            # 2. Density Scaling (The QuillBot Curve)
            total_valid = len(valid_probs)
            density_ratio = (ai_sentence_count / total_valid) if total_valid > 0 else 0
            
            density_boost = 1.0
            if density_ratio < 0.10: 
                density_boost = 0.0    # Strict Floor: Squashes noise on human text
            elif density_ratio <= 0.25:
                density_boost = 0.40  
            elif density_ratio <= 0.40:
                density_boost = 0.85  
            elif density_ratio > 0.75: 
                density_boost = 1.25   # Aggressive Ceiling: Boosts obvious AI text
            elif density_ratio > 0.55: 
                density_boost = 1.10  
            
            # 3. Burstiness Multiplier
            burstiness_multiplier = calculate_burstiness_multiplier(sentences)
            
            # 4. Density Override (Prevents modern AI from faking human variance)
            if density_ratio > 0.70 and burstiness_multiplier < 1.0:
                burstiness_multiplier = 1.0  
            
            # 5. Final Calculation
            final_overall_prob = base_overall_prob * burstiness_multiplier * density_boost
            final_overall_prob = max(0.0, min(1.0, final_overall_prob))

            return {
                "overall_ai_probability": round(final_overall_prob * 100, 2),
                "sentences": sentence_results
            }
            
    except Exception as e:
        print(f"⚠️ GPU AI Batch Detection Error: {e}")

    # Fallback
    return {
        "overall_ai_probability": 0.0,
        "sentences": [{"sentence": s, "label": "Human", "ai_probability": 0.0} for s in sentences]
    }