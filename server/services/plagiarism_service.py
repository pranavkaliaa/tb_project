import os
import re
import hashlib
import asyncio
import httpx
from collections import deque
from typing import Deque, List, Dict, Any, Optional
from langdetect import detect, DetectorFactory



import db

# Force consistent language detection results
DetectorFactory.seed = 0

# Retrieve environment variables for the GPU Server
GPU_SERVER_URL = os.getenv("CUSTOM_API_BASE_URL", "http://localhost:8001")
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")
N8N_SEARCH_WEBHOOK_URL = os.getenv("N8N_SEARCH_WEBHOOK_URL")


# Search rate-limit controls
SEARCH_MAX_REQUESTS_PER_SECOND = 1
SEARCH_RATE_PERIOD_SECONDS = 1.1
SEARCH_MAX_CONCURRENT_REQUESTS = 1
SEARCH_MAX_RETRIES = 3
SEARCH_BACKOFF_BASE_SECONDS = 1.0


# DupliChecker-Style Tuning Constants

URL_DENSITY_THRESHOLD = 2 # URLs must match at least 2 chunks to be considered valid
MIN_SENTENCE_WORDS = 8     # Lowered to 8 to catch short textbook definitions/facts
LONG_SENTENCE_THRESHOLD = 15 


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

# --- Phase B: Sliding Window Chunking ---

def generate_smart_sentence_chunks(text: str) -> List[Dict[str, Any]]:
    """Splits by sentences and optimizes the search string for the API."""
    # Added semicolon to catch textbook list items/clauses
    sentences = re.split(r'(?<=[.!?;\n]) +|\n+', text)
    chunks = []

    for sentence in sentences:
        clean_sentence = sentence.strip()
        words = clean_sentence.split()
        word_count = len(words)

        if word_count >= MIN_SENTENCE_WORDS:
            # API PROTECTION: Google/Bing often fail exact-match queries longer than 30 words.
            # We take the first 25 words to ensure the search engine actually processes it.
            search_words = words[:25]
            
            # Strip internal punctuation for the search query to increase hit rate 
            # on sites that format things slightly differently, but keep the original for display.
            search_query = re.sub(r'[^\w\s]', '', " ".join(search_words)).strip()

            chunks.append({
                "original_text": clean_sentence,
                "search_text": search_query, 
                "word_count": word_count,
                "hash": hashlib.sha256(clean_sentence.encode('utf-8')).hexdigest()
            })
            
    return chunks


# N8N API 

def is_valid_snippet_match(search_query: str, snippet: str) -> bool:
    """
    Verifies that the search engine didn't return a 'fuzzy' result by checking 
    if a solid chain of exact words actually exists in the SERP snippet.
    """
    if not snippet or not snippet.strip():
        # If the search engine provides no snippet, we discard it to prevent false positives.
        return False 
        
    # Strip punctuation from snippet to allow clean matching
    clean_snippet = re.sub(r'[^\w\s]', '', snippet).lower()
    q_words = search_query.lower().split()
    
    # If it's a short query, require the whole thing to be in the snippet
    if len(q_words) <= 5:
        return search_query.lower() in clean_snippet
        
    # For longer queries, check if ANY 6-word consecutive sequence exists in the snippet.
    # (Search engines often truncate snippets with '...', so we just need a strong partial match)
    for i in range(len(q_words) - 5):
        chunk = " ".join(q_words[i:i+6])
        if chunk in clean_snippet:
            return True
            
    return False

async def scrape_serp_for_shingle(shingle: str, lang_code: str, http_client: httpx.AsyncClient) -> List[str]:
    """
    Fires off an exact-match query to your custom n8n SearxNG webhook.
    """
    exact_match_query = f'"{shingle}"'
    
    for attempt in range(SEARCH_MAX_RETRIES):
        try:
            # Your n8n webhook expects the query parameter 'q'
            response = await http_client.get(
                N8N_SEARCH_WEBHOOK_URL,
                params={"q": exact_match_query, "language": lang_code},
                timeout=15.0 
            )

            if response.status_code == 200:
                data = response.json()
                
                # Handle n8n array wrapping. Sometimes n8n returns a list of lists: [[{...}, {...}]]
                if isinstance(data, list):
                    if len(data) > 0 and isinstance(data[0], list):
                        results_list = data[0]
                    else:
                        results_list = data
                else:
                    results_list = data.get('results', data.get('organic', data.get('items', [])))
                
                links = []
                for result in results_list:
                    # 1. Try to get the standard 'url' or 'link' key
                    url = result.get('url') or result.get('link')
                    
                    # 2. Fallback: Reconstruct the URL from the 'parsed_url' array if needed
                    # parsed_url format: [scheme, netloc, path, params, query, fragment]
                    if not url and result.get('parsed_url') and len(result['parsed_url']) >= 3:
                        parsed = result['parsed_url']
                        scheme, netloc, path = parsed[0], parsed[1], parsed[2]
                        # Only append query parameters if they exist
                        query_string = f"?{parsed[4]}" if len(parsed) > 4 and parsed[4] else ""
                        url = f"{scheme}://{netloc}{path}{query_string}"
                    
                    raw_snippet = str(result.get('content', '')) + " " + str(result.get('title', ''))

                    # Only accept the URL if the snippet proves it's an exact match
                    if url and is_valid_snippet_match(shingle, raw_snippet):
                        links.append(url)

                    
                        
                return links

            if response.status_code == 429:
                print(f"⚠️ n8n Webhook (429): Rate Limit Hit. Retrying...")
                await asyncio.sleep(SEARCH_BACKOFF_BASE_SECONDS * (2 ** attempt))
                continue

            print(f"⚠️ n8n Webhook Error ({response.status_code}): {response.text}")
            return []

        except httpx.TimeoutException:
            if attempt == SEARCH_MAX_RETRIES - 1:
                print(f"⚠️ n8n Webhook Timeout for shingle: {shingle}")
                return []
            await asyncio.sleep(SEARCH_BACKOFF_BASE_SECONDS * (2 ** attempt))
        except Exception as e:
            print(f"⚠️ n8n Webhook Unexpected Error: {e}")
            return []

    return []


async def run_plagiarism_scan(raw_text: str, http_client: httpx.AsyncClient) -> Dict[str, Any]:
    # 1. Init
    detected_lang = detect_text_language(raw_text)
    total_words = len(raw_text.split())
    ai_task = asyncio.create_task(get_ai_authorship_probability(raw_text, http_client))
    # ai_task = "N/A" # Temporarily disable AI detection to focus on plagiarism logic
    if total_words < 10:
        # return {"ai_probability": await ai_task, "plagiarism_score": 0.0, "sources": []}
        return {"ai_probability": await ai_task, "plagiarism_score": 0.0, "sources": []}

    # 2. Chunking
    chunks = generate_smart_sentence_chunks(raw_text)
    chunk_map = {c["hash"]: c for c in chunks}
    hashes_to_check = list(chunk_map.keys())

    if not hashes_to_check:
        # return {"ai_probability": await ai_task, "plagiarism_score": 0.0, "sources": []}
        return {"ai_probability": await ai_task, "plagiarism_score": 0.0, "sources": []}

    # 3. DB Vault Lookup
    found_in_db = await db.plagiarism_hashes_collection.find({"_id": {"$in": hashes_to_check}}).to_list(length=None)
    db_cache = {doc["_id"]: doc.get("found_on_urls", []) for doc in found_in_db}
    
    # 4. Search Unknowns
    unknown_hashes = [h for h in hashes_to_check if h not in db_cache]
    if unknown_hashes:
        semaphore = asyncio.Semaphore(SEARCH_MAX_CONCURRENT_REQUESTS)
        rate_limiter = AsyncRateLimiter(SEARCH_MAX_REQUESTS_PER_SECOND, SEARCH_RATE_PERIOD_SECONDS)
        
        async def bounded_scrape(h: str):
            async with semaphore:
                await rate_limiter.acquire()
                urls = await scrape_serp_for_shingle(chunk_map[h]["search_text"], detected_lang, http_client)
                return h, urls

        search_results = await asyncio.gather(*[bounded_scrape(h) for h in unknown_hashes])
        
        # Batch DB Insert
        new_db_docs = [
            {"_id": h, "shingle_text": chunk_map[h]["search_text"], "found_on_urls": urls, "query_count": 1}
            for h, urls in search_results
        ]
        if new_db_docs:
            await db.plagiarism_hashes_collection.insert_many(new_db_docs, ordered=False)
            
        # Update cache with new results
        for h, urls in search_results:
            db_cache[h] = urls


   

    # 5. Map Matches & Group By URL
    url_groups = {} # url -> list of matched chunk dictionaries

    for h, urls in db_cache.items():
        if urls:
            chunk_info = chunk_map[h]
            for url in urls:
                if url not in url_groups:
                    url_groups[url] = []
                url_groups[url].append(chunk_info)

    # 6. Filter by Density and Build Validated Chunks
    final_sources = []
    confirmed_plagiarized_hashes = set()

    for url, matched_chunks in url_groups.items():
        is_valid_source = False
        
        # RULE A: Standard Copying (Density check)
        if len(matched_chunks) >= URL_DENSITY_THRESHOLD:
            is_valid_source = True
            
        # RULE B: The Textbook/Flashcard Exception
        elif any(c["word_count"] >= LONG_SENTENCE_THRESHOLD for c in matched_chunks):
            is_valid_source = True

        if is_valid_source:
            # Deduplicate the matched texts for the frontend
            unique_matched_texts = list({c["original_text"] for c in matched_chunks})
            
            final_sources.append({
                "url": url,
                "matched_segments": unique_matched_texts
            })
            
            # Add these hashes to our confirmed set for the exact percentage calculation
            for c in matched_chunks:
                confirmed_plagiarized_hashes.add(c["hash"])

    # 7. Calculate Exact Percentage
    plagiarized_word_count = sum(chunk_map[h]["word_count"] for h in confirmed_plagiarized_hashes)
    plag_score = min((plagiarized_word_count / total_words) * 100, 100.0)

    return {
        # Safely output 0.0 as a float to satisfy Pydantic instead of "N/A"
        "ai_probability": await ai_task,
        "plagiarism_score": round(plag_score, 2),
        "matched_sources": sorted(final_sources, key=lambda x: len(x["matched_segments"]), reverse=True)
    }