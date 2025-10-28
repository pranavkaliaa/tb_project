import os
from celery import Celery
from langchain_handler import process_and_store_in_mongodb
from google.cloud import storage
import tempfile
from dotenv import load_dotenv
load_dotenv()

CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0")
celery_app = Celery("tasks", broker=CELERY_BROKER_URL)
key_path = os.getenv("GCS_PROFILE_RAG_BUCKET")
storage_client = storage.Client.from_service_account_json(key_path)

@celery_app.task(name="process_document_task")
def process_document_task(bucket_name: str, file_gcs_path: str, user_id: str, original_file_name: str,chat_id: str):
    """Celery task to download a file from GCS and process it into MongoDB."""
    print(f"Background task started for user {user_id}, file {original_file_name},chat_id: {chat_id}")
    temp_file_path = None
    try:
        bucket = storage_client.bucket(bucket_name)
        blob = bucket.blob(file_gcs_path)

        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(original_file_name)[1]) as temp_file:
            blob.download_to_filename(temp_file.name)
            temp_file_path = temp_file.name
        
        process_and_store_in_mongodb(
            file_path=temp_file_path,
            user_id=user_id,
            file_name=original_file_name,
            chat_id=chat_id  # Pass the chat ID to associate with the document
        )
    except Exception as e:
        print(f"ERROR in Celery task: {e}")
    finally:
        if temp_file_path and os.path.exists(temp_file_path):
            os.remove(temp_file_path)