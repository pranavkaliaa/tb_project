import os
import re
import hashlib
import unicodedata
import asyncio
import httpx
from typing import List, Dict, Any
from langdetect import detect, DetectorFactory

import db

# Force consistent language detection results
DetectorFactory.seed = 0

# Retrieve environment variables for the GPU Server
GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8001")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

# --- 1. Phase A: Multilingual Sanitization & Detection ---

def detect_text_language(text: str) -> str:
    """Detects the ISO 639-1 language code (e.g., 'en', 'es', 'zh-cn')."""
    try:
        # We only need the first few hundred characters to accurately guess the language
        sample = text[:500] 
        return detect(sample)
    except:
        return "en" # Fallback to English if detection fails

def sanitize_multilingual_text(text: str) -> str:
    """Normalizes text while preserving global alphabets and accents."""
    # Use NFC instead of NFKD to preserve characters like 'ñ', 'é', 'ü'
    normalized = unicodedata.normalize('NFC', text).lower()
    
    # \w natively matches Unicode letters from ANY language (Arabic, Cyrillic, etc.)
    # This removes punctuation but keeps global letters and numbers.
    clean_text = re.sub(r'[^\w\s]', '', normalized)
    return " ".join(clean_text.split())

async def get_ai_authorship_probability(text: str, http_client: httpx.AsyncClient) -> float:
    """Calls your dedicated GPU server to run the DeBERTa-v3 AI detection."""
    try:
        response = await http_client.post(
            f"{GPU_SERVER_URL}/v1/detect-ai",
            headers={"X-Internal-API-Key": INTERNAL_API_KEY},
            json={"text": text},
            timeout=15.0
        )
        if response.status_code == 200:
            data = response.json()
            # The pipeline usually returns a list of dicts: [{'label': 'LABEL_1', 'score': 0.98}]
            # You may need to adjust "LABEL_1" based on the abhi099k model's specific output for "AI"
            results = data.get("result", [])
            if results and isinstance(results, list):
                # We assume the model outputs the probability of the highest predicted class
                # We extract the score and convert to a clean percentage
                score = results[0].get("score", 0.0)
                return round(score * 100, 2)
        return 0.0
    except Exception as e:
        print(f"⚠️ GPU AI Detection API Error: {e}")
        return 0.0 # Fail gracefully so plagiarism check can still continue

# --- 2. Phase B: Smart N-Gram Routing & Hashing ---

def generate_multilingual_ngrams(text: str, lang_code: str) -> List[str]:
    """
    Dynamically switches between Word-Level (English/Spanish) 
    and Character-Level (Chinese/Japanese) shingling.
    """
    cjk_languages = ['zh-cn', 'zh-tw', 'ja', 'ko', 'th']
    
    if lang_code in cjk_languages:
        # CHARACTER-LEVEL SHINGLING for languages without spaces
        chars = text.replace(" ", "")
        n = 15
        if len(chars) < n:
            return [chars] if chars else []
        return [chars[i:i+n] for i in range(len(chars)-n+1)]
    else:
        # WORD-LEVEL SHINGLING for standard languages
        words = text.split()
        n = 5
        if len(words) < n:
            return [" ".join(words)] if words else []
        return [" ".join(words[i:i+n]) for i in range(len(words)-n+1)]

def hash_shingle(shingle: str) -> str:
    return hashlib.sha256(shingle.encode('utf-8')).hexdigest()

# --- 3. Phase C: Asynchronous SERP Scraping ---
async def scrape_serp_for_shingle(shingle: str, lang_code: str, http_client: httpx.AsyncClient) -> List[str]:
    """
    Fires off an exact-match query to Serper.dev, injecting the detected language.
    """
    api_key = os.getenv("SERPER_API_KEY")
    if not api_key:
        print("⚠️ SERPER_API_KEY not found in .env. Skipping live web search.")
        return []

    exact_match_query = f'"{shingle}"'
    api_url = "https://google.serper.dev/search"
    
    headers = {
        'X-API-KEY': api_key,
        'Content-Type': 'application/json'
    }
    
    payload = {
        "q": exact_match_query,
        "hl": lang_code, # Injects the detected language
        "gl": "us",
        "num": 3 
    }

    try:
        response = await http_client.post(
            api_url, 
            headers=headers, 
            json=payload, 
            timeout=10.0 
        )
        
        if response.status_code == 200:
            data = response.json()
            organic_results = data.get('organic', [])
            return [result.get('link') for result in organic_results if 'link' in result]
        else:
            print(f"⚠️ SERP API Error ({response.status_code}): {response.text}")
            return []
            
    except httpx.TimeoutException:
        print(f"⚠️ SERP API Timeout for shingle: {shingle}")
        return []
    except Exception as e:
        print(f"⚠️ SERP API Unexpected Error: {e}")
        return []

async def run_plagiarism_scan(raw_text: str, http_client: httpx.AsyncClient) -> Dict[str, Any]:
    """Executes the full Hybrid Engine pipeline concurrently with safety batching."""
    
    # 1. Detect Language immediately
    detected_lang = detect_text_language(raw_text)
    
    # 2. Fire off the AI Check to the GPU server concurrently
    ai_task = asyncio.create_task(get_ai_authorship_probability(raw_text, http_client))
    
    # 3. Split into sentences (Supports global punctuation like 。 and ！)
    sentences = re.split(r'(?<=[.!?。！？]) +|(?<=[。！？])', raw_text)
    all_shingles_map = {} 
    
    for sentence in sentences:
        if not sentence.strip(): continue
        clean_sentence = sanitize_multilingual_text(sentence)
        shingles = generate_multilingual_ngrams(clean_sentence, detected_lang)
        for s in shingles:
            h = hash_shingle(s)
            all_shingles_map[h] = s
            
    if not all_shingles_map:
        ai_prob = await ai_task
        return {"ai_probability": ai_prob, "plagiarism_score": 0.0, "matched_sources": []}

    hashes_to_check = list(all_shingles_map.keys())
    total_shingles = len(hashes_to_check)
    
    # 4. The Vault Lookup (MongoDB RAM)
    found_in_db = await db.plagiarism_hashes_collection.find({"_id": {"$in": hashes_to_check}}).to_list(length=None)
    
    matched_sources = []
    found_hashes = set()
    
    for doc in found_in_db:
        found_hashes.add(doc["_id"])
        if doc.get("found_on_urls"):
            matched_sources.append({
                "url": doc["found_on_urls"][0],
                "matched_text": doc["shingle_text"]
            })
            
    # 5. Scrape the Unknowns via SERP API (With Batching)
    unknown_hashes = [h for h in hashes_to_check if h not in found_hashes]
    
    if unknown_hashes:
        # BATCHING: Limit to 20 concurrent requests to prevent rate limiting
        semaphore = asyncio.Semaphore(20)
        
        async def bounded_scrape(shingle: str, lang: str):
            async with semaphore:
                return await scrape_serp_for_shingle(shingle, lang, http_client)

        tasks = [bounded_scrape(all_shingles_map[h], detected_lang) for h in unknown_hashes]
        serp_results = await asyncio.gather(*tasks)
        
        new_db_docs = []
        for h, urls in zip(unknown_hashes, serp_results):
            if urls: # Plagiarism found on the live web
                matched_sources.append({"url": urls[0], "matched_text": all_shingles_map[h]})
                new_db_docs.append({
                    "_id": h,
                    "shingle_text": all_shingles_map[h],
                    "found_on_urls": urls,
                    "query_count": 1
                })
            else: # Completely unique text
                new_db_docs.append({
                    "_id": h,
                    "shingle_text": all_shingles_map[h],
                    "found_on_urls": [], # Empty means clean
                    "query_count": 1
                })
                
        # 6. Persist to The Vault
        if new_db_docs:
            await db.plagiarism_hashes_collection.insert_many(new_db_docs, ordered=False)

    # Await the AI task if it hasn't finished yet
    ai_prob = await ai_task

    # Calculate final score
    plagiarized_shingles = len(matched_sources)
    plag_score = (plagiarized_shingles / total_shingles) * 100 if total_shingles > 0 else 0.0

    return {
        "ai_probability": ai_prob,
        "plagiarism_score": round(plag_score, 2),
        "matched_sources": matched_sources
    }