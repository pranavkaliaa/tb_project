import os
import re
import hashlib
import unicodedata
import asyncio
import httpx
from collections import deque
from typing import Deque, List, Dict, Any, Optional
from langdetect import detect, DetectorFactory
import urllib.parse

import db

# Force consistent language detection results
DetectorFactory.seed = 0

# Retrieve environment variables for the GPU Server
GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8001")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

# # Serper rate-limit controls
# SERPER_MAX_REQUESTS_PER_SECOND = 5
# SERPER_RATE_PERIOD_SECONDS = 1.0
# SERPER_MAX_CONCURRENT_REQUESTS = 5
# SERPER_MAX_RETRIES = 3
# SERPER_BACKOFF_BASE_SECONDS = 0.5

# Search rate-limit controls
SEARCH_MAX_REQUESTS_PER_SECOND = 1
SEARCH_RATE_PERIOD_SECONDS = 1.0
SEARCH_MAX_CONCURRENT_REQUESTS = 5
SEARCH_MAX_RETRIES = 3
SEARCH_BACKOFF_BASE_SECONDS = 0.5

class AsyncRateLimiter:
    """Simple in-process async rate limiter (N calls per period)."""

    def __init__(self, max_calls: int, period_seconds: float) -> None:
        self.max_calls = max_calls
        self.period_seconds = period_seconds
        self._call_timestamps: Deque[float] = deque()
        self._lock = asyncio.Lock()

    async def acquire(self) -> None:
        while True:
            sleep_for: Optional[float] = None
            async with self._lock:
                now = asyncio.get_running_loop().time()
                while self._call_timestamps and (now - self._call_timestamps[0]) >= self.period_seconds:
                    self._call_timestamps.popleft()

                if len(self._call_timestamps) < self.max_calls:
                    self._call_timestamps.append(now)
                    return

                sleep_for = self.period_seconds - (now - self._call_timestamps[0])

            if sleep_for is not None and sleep_for > 0:
                await asyncio.sleep(sleep_for)
            else:
                await asyncio.sleep(0)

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
# async def scrape_serp_for_shingle(shingle: str, lang_code: str, http_client: httpx.AsyncClient) -> List[str]:
#     """
#     Fires off an exact-match query to Serper.dev, injecting the detected language.
#     """
#     api_key = os.getenv("SERPER_API_KEY")
#     if not api_key:
#         print("⚠️ SERPER_API_KEY not found in .env. Skipping live web search.")
#         return []

#     exact_match_query = f'"{shingle}"'
#     api_url = "https://google.serper.dev/search"
    
#     headers = {
#         'X-API-KEY': api_key,
#         'Content-Type': 'application/json'
#     }
    
#     payload = {
#         "q": exact_match_query,
#         "hl": lang_code, # Injects the detected language
#         "gl": "us",
#         "num": 3 
#     }

#     for attempt in range(SERPER_MAX_RETRIES):
#         try:
#             response = await http_client.post(
#                 api_url,
#                 headers=headers,
#                 json=payload,
#                 timeout=10.0
#             )

#             if response.status_code == 200:
#                 data = response.json()
#                 organic_results = data.get('organic', [])
#                 return [result.get('link') for result in organic_results if 'link' in result]

#             if response.status_code == 429:
#                 retry_after_header = response.headers.get("Retry-After")
#                 retry_after_seconds: Optional[float] = None
#                 if retry_after_header:
#                     try:
#                         retry_after_seconds = float(retry_after_header)
#                     except ValueError:
#                         retry_after_seconds = None

#                 backoff_seconds = retry_after_seconds if retry_after_seconds is not None else SERPER_BACKOFF_BASE_SECONDS * (2 ** attempt)
#                 print(f"⚠️ SERP API Error (429): {response.text}. Retrying in {backoff_seconds:.2f}s...")
#                 await asyncio.sleep(backoff_seconds)
#                 continue

#             print(f"⚠️ SERP API Error ({response.status_code}): {response.text}")
#             return []

#         except httpx.TimeoutException:
#             if attempt == SERPER_MAX_RETRIES - 1:
#                 print(f"⚠️ SERP API Timeout for shingle: {shingle}")
#                 return []
#             await asyncio.sleep(SERPER_BACKOFF_BASE_SECONDS * (2 ** attempt))
#         except Exception as e:
#             print(f"⚠️ SERP API Unexpected Error: {e}")
#             return []

#     return []

# Rapid API 

async def scrape_serp_for_shingle(shingle: str, lang_code: str, http_client: httpx.AsyncClient) -> List[str]:
    """
    Fires off an exact-match query to RapidAPI Google Search, injecting the detected language.
    """
    api_key = os.getenv("RAPIDAPI_KEY")
    
    exact_match_query = f'"{shingle}"'
    encoded_query = urllib.parse.quote(exact_match_query)
    
    # Passing the encoded query and limiting results (most search APIs use limit, hl, gl for filters)
    api_url = f"https://google-search116.p.rapidapi.com/?query={encoded_query}&hl={lang_code}&gl=us&limit=3"
    
    headers = {
        'x-rapidapi-key': api_key,
        'x-rapidapi-host': "google-search116.p.rapidapi.com",
        'Content-Type': "application/json"
    }

    for attempt in range(SEARCH_MAX_RETRIES):
        try:
            # Note: RapidAPI endpoint requires a GET request instead of POST
            response = await http_client.get(
                api_url,
                headers=headers,
                timeout=10.0
            )

            if response.status_code == 200:
                data = response.json()
                
                # RapidAPI search results often return an array of items or an 'organic'/'results' key
                # We check the most common JSON structures across different Google RapidAPI wrappers
                results_list = data.get('results', data.get('organic', data.get('items', [])))
                if isinstance(data, list):
                    results_list = data
                
                links = []
                for result in results_list:
                    # Depending on the specific API provider, the URL might be keyed as 'link' or 'url'
                    url = result.get('link') or result.get('url')
                    if url:
                        links.append(url)
                        
                return links

            if response.status_code == 429:
                retry_after_header = response.headers.get("Retry-After")
                retry_after_seconds: Optional[float] = None
                if retry_after_header:
                    try:
                        retry_after_seconds = float(retry_after_header)
                    except ValueError:
                        retry_after_seconds = None

                backoff_seconds = retry_after_seconds if retry_after_seconds is not None else SEARCH_BACKOFF_BASE_SECONDS * (2 ** attempt)
                print(f"⚠️ RapidAPI Error (429): Rate Limit Hit. Retrying in {backoff_seconds:.2f}s...")
                await asyncio.sleep(backoff_seconds)
                continue

            print(f"⚠️ RapidAPI Error ({response.status_code}): {response.text}")
            return []

        except httpx.TimeoutException:
            if attempt == SEARCH_MAX_RETRIES - 1:
                print(f"⚠️ RapidAPI Timeout for shingle: {shingle}")
                return []
            await asyncio.sleep(SEARCH_BACKOFF_BASE_SECONDS * (2 ** attempt))
        except Exception as e:
            print(f"⚠️ RapidAPI Unexpected Error: {e}")
            return []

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
    
    # if unknown_hashes:
    #     # Keep concurrency bounded and enforce max 5 requests/second for Serper.
    #     semaphore = asyncio.Semaphore(SERPER_MAX_CONCURRENT_REQUESTS)
    #     rate_limiter = AsyncRateLimiter(
    #         max_calls=SERPER_MAX_REQUESTS_PER_SECOND,
    #         period_seconds=SERPER_RATE_PERIOD_SECONDS
    #     )

    if unknown_hashes:
        semaphore = asyncio.Semaphore(SEARCH_MAX_CONCURRENT_REQUESTS)
        rate_limiter = AsyncRateLimiter(
            max_calls=SEARCH_MAX_REQUESTS_PER_SECOND,
            period_seconds=SEARCH_RATE_PERIOD_SECONDS
        )

        async def bounded_scrape(shingle: str, lang: str):
            async with semaphore:
                await rate_limiter.acquire()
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
