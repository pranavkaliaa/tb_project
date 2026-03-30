import uuid
import os
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_ollama import  OllamaEmbeddings
from config import RobustGPUEmbeddings
import db

# openai_api_key = os.getenv("OPENAI_API_KEY")

custom_api_key = os.getenv("INTERNAL_API_KEY")  # This is the key your local GPU wrapper checks for
custom_api_base = os.getenv("CUSTOM_API_BASE_URL")
custom_embedding_model = os.getenv("CUSTOM_EMBEDDING_MODEL", "bge-m3")

custom_headers = {
    "X-Internal-API-Key": custom_api_key,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}

embedding_function = RobustGPUEmbeddings(
    api_base=custom_api_base,
    api_key=custom_api_key,
    model=custom_embedding_model
)

async def ingest_content_to_mongo(text_content: str) -> str:
    """
    Manually chunks text, creates embeddings, and inserts them directly into MongoDB.
    This bypasses the langchain-mongodb add_texts methods to avoid the Future error.
    """
    try: # <--- ADD THIS
        request_id = str(uuid.uuid4())
        print(f"✅ [Ingestion] Starting ingestion with new request_id: {request_id}")

        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        docs = text_splitter.split_text(text_content)
        print(f"✅ [Ingestion] Text split into {len(docs)} chunks.")

        if not docs:
            print("❌ [Ingestion] Text content resulted in zero chunks. Cannot proceed.")
            raise ValueError("No processable content found in text.")

        vectors = await embedding_function.aembed_documents(docs)
        # --- NEW CODE ---
        print(f"✅ [Ingestion] Generating embeddings one-by-one to satisfy Ollama...")
        vectors = []
        for i, doc_text in enumerate(docs):
            # aembed_query guarantees a pure string payload, bypassing the array error
            vec = await embedding_function.aembed_query(doc_text)
            vectors.append(vec)
            # Optional: Print progress for large documents
            if (i + 1) % 5 == 0:
                print(f"   -> Embedded {i + 1}/{len(docs)} chunks...")
        # --- END NEW CODE ---

        print(f"✅ [Ingestion] Generated {len(vectors)} embedding vectors.")

        if db.vector_store_collection is None:
            raise ConnectionError("Database vector collection not initialized.")

        documents_to_insert = [
            {
                "text": doc_text,
                "embedding": vectors[i],
                "request_id": request_id
            }
            for i, doc_text in enumerate(docs)
        ]

        print(f"✅ [Ingestion] Preparing to insert {len(documents_to_insert)} documents into MongoDB...")
        if documents_to_insert:
            result = await db.vector_store_collection.insert_many(documents_to_insert)
            # This is the most important new line:
            print(f"✅ [Ingestion] Successfully inserted {len(result.inserted_ids)} documents into the database.")
        
        return request_id

    except Exception as e: # <--- ADD THIS
        print(f"❌ [Ingestion] AN ERROR OCCURRED DURING INGESTION: {e}")
        raise e

async def delete_content_by_request_id(request_id: str):
    """
    Deletes all vector documents from MongoDB matching the request_id.
    (This function was already correct and remains unchanged).
    """
    if db.vector_store_collection is None:
        print("⚠️ Vector store collection not initialized. Cannot delete.")
        return

    result = await db.vector_store_collection.delete_many({"request_id": request_id})
    print(f"✅ Deleted {result.deleted_count} vector documents for request_id: {request_id}")