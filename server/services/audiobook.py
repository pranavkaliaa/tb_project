import asyncio
import os
import uuid
import httpx
from datetime import datetime
from bson import ObjectId
from google.cloud import storage
import db
import re 

def chunk_text_by_sentences(text: str, max_chars: int = 950) -> list[str]:
    """
    Splits text into chunks of max `max_chars` characters, 
    preferring to break strictly at sentence boundaries (. ! ?).
    """
    # Regex splits by spaces that follow sentence-ending punctuation
    sentences: list[str] = re.split(r'(?<=[.!?])\s+', text.strip())
    chunks: list[str] = []
    current_chunk: str = ""

    for sentence in sentences:
        if not sentence.strip():
            continue

        # Fallback: If a single sentence is bizarrely larger than the limit, split by words
        if len(sentence) > max_chars:
            if current_chunk:
                chunks.append(current_chunk.strip())
                current_chunk = ""
                
            words: list[str] = sentence.split(' ')
            for word in words:
                if len(current_chunk) + len(word) + 1 <= max_chars:
                    current_chunk += f"{word} "
                else:
                    chunks.append(current_chunk.strip())
                    current_chunk = f"{word} "
                    
        # Normal behavior: group sentences until hitting the limit
        elif len(current_chunk) + len(sentence) + 1 <= max_chars:
            current_chunk += f"{sentence} "
        else:
            chunks.append(current_chunk.strip())
            current_chunk = f"{sentence} "

    if current_chunk:
        chunks.append(current_chunk.strip())

    return chunks

# Map your Voicebox UUIDs to their target languages based on your JSON
LANGUAGE_PROFILES = {
    "en": {"name": "English", "profile_id": "e2d81f61-8cf6-4392-ba18-a7c529ec692e", "voice_name": "Alloy Female", "engine": "kokoro"},
#     "es": {"name": "Spanish", "profile_id": "5b0b71ad-56fc-414c-99e3-375adb41d7f9", "voice_name": "Dora", "engine": "kokoro"},
#     "fr": {"name": "French", "profile_id": "d61efe7d-40e6-4da3-a572-f193f7fc297f", "voice_name": "Siwis", "engine": "kokoro"},
#     "ja": {"name": "Japanese", "profile_id": "fa7be9c1-f8ac-4e48-80ed-4fdef0cb9a96", "voice_name": "custom_voice_japanese", "engine": "chatterbox"},
#     "pt": {"name": "Portuguese", "profile_id": "0869c5a5-b7ed-4300-a9ff-cbe160ba88a8", "voice_name": "Alex Male", "engine": "kokoro"},
#     "zh": {"name": "Chinese", "profile_id": "760a1d7e-8e7b-45b8-a050-24556a0fe973", "voice_name": "Xiaoni", "engine": "kokoro"},
#     "ko": {"name": "Korean", "profile_id": "1c4b5861-60d9-4be0-9c90-8c5c0f091621", "voice_name": "Sohee (Qwen)", "engine": "qwen_custom_voice"},
#     "ar": {"name": "Arabic", "profile_id": "dd421b10-ded6-4c92-b02c-f27029145810", "voice_name": "Custom Arabic", "engine": "chatterbox"},
#     "hi": {"name": "Hindi", "profile_id": "3964a80d-621d-4145-a0df-9a1756576b5f", "voice_name": "Psi Male", "engine": "kokoro"},
#     "de": {"name": "German", "profile_id": "8a8168ab-3237-47b1-a770-4f0492805a19", "voice_name": "custom_voice_german","engine": "chatterbox"},
#     "pl": {"name": "Polish", "profile_id": "a60b4ab3-6d1c-45d3-98bb-457ccb81ecb6", "voice_name": "custom_voice_polish","engine":"chatterbox"},
#     "it": {"name": "Italian","profile_id": "72b36bb0-2cae-4354-a948-8dba0a1fdd67", "voice_name": "custom_voice_italian","engine":"chatterbox"},
#     "ru": {"name":"Russian","profile_id":"324284bc-f190-4e8d-80b5-8813d7c980bb","voice_name":"custom_voice_russian","engine":"chatterbox"},
#     "nl": {"name":"Dutch","profile_id":"626d1d70-cb49-4521-bbff-6738eef80871","voice_name":"custom_voice_dutch","engine":"chatterbox"},
#     "tr": {"name":"Turkish","profile_id":"ea1736bf-e3c4-4a3d-b246-a8566915ca26","voice_name":"custom_voice_turkish","engine":"chatterbox"}
}

async def process_blog_to_audiobooks(
    blog_id: str, 
    content: str, 
    user_id: str, 
    gcs_client: storage.Client, 
    bucket_name: str, 
    gpu_server_url: str, 
    gpu_api_key: str
):
    print(f"🚀 Starting Audiobook Generation for Blog {blog_id}")
    
    bucket = gcs_client.bucket(bucket_name)
    final_assets = []

    # 10-minute timeout to allow all 9 languages to generate
    async with httpx.AsyncClient(timeout=600.0) as client:
        try:
            for lang_code, lang_info in LANGUAGE_PROFILES.items():
                print(f"🌐 Processing {lang_info['name']}...")
                
                # 1. Translate the Text via Cloudflare Tunnel
                translated_text: str = content

                if lang_code != "en":
                    text_chunks: list[str] = chunk_text_by_sentences(content, max_chars=950)
                    translated_chunks: list[str] = []
                    
                    for chunk in text_chunks:
                        trans_res = await client.post(
                            f"{gpu_server_url}/translate",
                            headers={"X-Internal-API-Key": gpu_api_key},
                            json={
                                "text": chunk,
                                "target_language_code": lang_code,
                                "source_language_code": "en"
                            }
                        )
                        trans_res.raise_for_status()
                        
                        # Extract the translated text, fallback to the original chunk if missing
                        chunk_result: str = trans_res.json().get("translated_text", chunk)
                        translated_chunks.append(chunk_result)
                        
                    # Reassemble the final translated text
                    translated_text = " ".join(translated_chunks)
                
                # 2. Generate Audio via Secure GPU Server Wrapper over Cloudflare
                print(f"🎙️ Generating TTS securely via GPU Proxy for {lang_info['name']}...")
                tts_payload = {
                    "text": translated_text,
                    "profile_id": lang_info["profile_id"],
                    "language": lang_code,
                    "engine": lang_info.get("engine", "qwen"), 
                    "normalize": True
                }

                # 👈 Hitting the GPU Cloudflare URL + /api/voicebox/...
                vb_res = await client.post(
                    f"{gpu_server_url}/api/voicebox/generate/stream",
                    headers={"X-Internal-API-Key": gpu_api_key}, # Required to pass your firewall
                    json=tts_payload
                )
                if vb_res.status_code != 200:
                    print(f"❌ REJECTED  DETAILS: {vb_res.text}")
                vb_res.raise_for_status()
                
                # 3. Upload Audio Bytes to GCS
                audio_bytes = vb_res.content
                gcs_path = f"audiobooks/{user_id}/{blog_id}/{lang_code}/{lang_info['profile_id']}.wav"
                
                blob = bucket.blob(gcs_path)
                await asyncio.to_thread(blob.upload_from_string, audio_bytes, content_type="audio/wav")
                
                # 4. Append to final assets array
                final_assets.append({
                    "language_code": lang_code,
                    "language_name": lang_info["name"],
                    "voices": [{
                        "voice_name": lang_info["voice_name"],
                        "audio_url": blob.public_url
                    }]
                })

            # 5. Save all GCS links to the Database
            await db.audiobooks_collection.update_one(
                {"_id": ObjectId(blog_id)},
                {"$set": {
                    "status": "completed",
                    "assets": final_assets,
                    "updated_at": datetime.utcnow()
                }}
            )
            print(f"✅ Successfully finished audiobook generation for {blog_id}")

        except Exception as e:
            import traceback
            print(f"❌ Failed to process Voicebox audiobook {blog_id}:\n{traceback.format_exc()}")
            await db.audiobooks_collection.update_one(
                {"_id": ObjectId(blog_id)},
                {"$set": {"status": "failed", "error_message": str(e), "updated_at": datetime.utcnow()}}
            )