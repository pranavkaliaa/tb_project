# services/ocr.py
import os
import fitz  # PyMuPDF
import pytesseract
from PIL import Image
from typing import Literal
from moviepy import VideoFileClip
import pptx
import asyncio
import tempfile
from groq import Groq
from dotenv import load_dotenv

# --- NEW: Google Cloud Vision Imports ---
from google.cloud import vision
from google.api_core import exceptions as gcp_exceptions

load_dotenv()

# Load GROQ_API_KEY from environment
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
groq_client = Groq(api_key=GROQ_API_KEY)

vision_client = None
gcp_creds_path = os.getenv("GCS_OCR_SERVICE")

if gcp_creds_path and os.path.exists(gcp_creds_path):
    try:
        # Pass credentials directly to the client constructor
        vision_client = vision.ImageAnnotatorClient.from_service_account_json(gcp_creds_path)
        print("✅ Google Cloud Vision client initialized explicitly from file.")
    except Exception as e:
        print(f"❌ Google Cloud Vision client failed to initialize from file: {e}")
        print("   Falling back to pytesseract for image OCR.")
else:
    print("⚠️ GCP_CREDENTIALS_PATH is not set or file not found.")
    print("   Falling back to pytesseract for image OCR.")


async def extract_text(path: str, file_type: Literal["pdf", "image", "video", "ppt"]) -> str:
    """
    Asynchronous dispatcher for text extraction.
    Runs all blocking operations in a separate thread to avoid freezing the server.
    """
    if file_type == "pdf":
        # Run the synchronous function in a thread and await the result
        return await asyncio.to_thread(
            extract_text_from_pdf_google if vision_client else extract_text_from_pdf_fitz,
            path
        )
    elif file_type == "image":
        return await asyncio.to_thread(
            extract_text_from_image_google if vision_client else extract_text_from_image_tesseract,
            path
        )
    elif file_type == "video":
        return await asyncio.to_thread(extract_text_from_video, path)
    elif file_type == "ppt":
        return await asyncio.to_thread(extract_text_from_ppt, path)
    else:
        raise ValueError("Unsupported file type")

def extract_text_from_ppt(path: str) -> str:
    """
    Extracts all text from a .pptx file.
    """
    print(f"Attempting to extract text from PPTX: {path}")
    try:
        prs = pptx.Presentation(path)
        full_text = []
        for slide in prs.slides:
            for shape in slide.shapes:
                if not shape.has_text_frame:
                    continue
                for paragraph in shape.text_frame.paragraphs:
                    for run in paragraph.runs:
                        full_text.append(run.text)
        
        extracted_text = "\\n".join(full_text)
        print(f"Extracted {len(extracted_text)} characters from PPTX.")
        return extracted_text
    except Exception as e:
        print(f"❌ Failed to extract text from PPTX file: {e}")
        return "" # Return empty string on failure


# --- NEW: Google Cloud Vision PDF Extraction ---
def extract_text_from_pdf_google(path: str) -> str:
    print(f"Attempting to extract text from PDF with Google Vision: {path}")
    try:
        with open(path, "rb") as f:
            content = f.read()

        mime_type = "application/pdf"
        feature = vision.Feature(type_=vision.Feature.Type.DOCUMENT_TEXT_DETECTION)
        
        input_config = vision.InputConfig(content=content, mime_type=mime_type)
        request = vision.AnnotateFileRequest(
            input_config=input_config,
            features=[feature]
        )

        # --- THIS IS THE FIX ---
        # Use the synchronous method `batch_annotate_files` directly.
        # It's a blocking call that returns the response when complete.
        response = vision_client.batch_annotate_files(requests=[request])

        full_text = ""
        # Process each page's response
        for image_response in response.responses[0].responses:
            full_text += image_response.full_text_annotation.text
        
        print(f"Extracted {len(full_text)} characters from PDF using Google Vision.")
        return full_text

    except gcp_exceptions.PermissionDenied as e:
        print(f"❌ GCP Permission Denied: {e}. Check your service account roles.")
        raise
    except Exception as e:
        print(f"❌ Google Vision PDF extraction failed: {e}")
        print("   Falling back to fitz (PyMuPDF) for PDF extraction.")
        return extract_text_from_pdf_fitz(path)

# --- NEW: Google Cloud Vision Image Extraction ---
def extract_text_from_image_google(path: str) -> str:
    print(f"Attempting to extract text from image with Google Vision: {path}")
    try:
        with open(path, "rb") as image_file:
            content = image_file.read()
        
        image = vision.Image(content=content)
        response = vision_client.document_text_detection(image=image)
        
        if response.error.message:
            raise Exception(f"{response.error.message}")

        text = response.full_text_annotation.text
        print(f"Extracted {len(text)} characters from image using Google Vision.")
        return text
    except gcp_exceptions.PermissionDenied as e:
        print(f"❌ GCP Permission Denied: {e}. Check your service account roles.")
        raise
    except Exception as e:
        print(f"❌ Google Vision image extraction failed: {e}")
        # Fallback to Tesseract if Google fails
        print("   Falling back to pytesseract for image extraction.")
        return extract_text_from_image_tesseract(path)

# Renamed original functions to indicate they are fallbacks
def extract_text_from_pdf_fitz(path: str) -> str:
    print(f"Attempting to extract text from PDF with fitz: {path}")
    doc = fitz.open(path)
    text = ""
    for page in doc:
        text += page.get_text()
    print(f"Extracted {len(text)} characters from PDF.")
    return text

def extract_text_from_image_tesseract(path: str) -> str:
    print(f"Attempting to extract text from image with Tesseract: {path}")
    try:
        text = pytesseract.image_to_string(Image.open(path))
        print(f"Extracted {len(text)} characters from image.")
        return text
    except Exception as e:
        print(f"Pytesseract failed: {e}")
        return ""

# Video transcription function remains unchanged
def extract_text_from_video(path: str) -> str:
    print(f"Attempting to transcribe video: {path}")
    """
    Transcribes video audio using Groq Whisper (whisper-large-v3).
    """
    audio_path = ""
    try:
        # Step 1: Extract audio
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as temp_audio:
            audio_path = temp_audio.name

        video = VideoFileClip(path)
        video.audio.write_audiofile(audio_path, codec='libmp3lame', bitrate="128k", logger=None)
        video.close()

        # Step 2: Transcribe using Groq SDK
        with open(audio_path, "rb") as f:
            transcription = groq_client.audio.transcriptions.create(
                model="whisper-large-v3",
                file=f,
                response_format="text"
            )
            print(f"Transcription successful. Length: {len(transcription)}")
        return transcription

    except Exception as e:
        print(f"Transcription failed: {str(e)}")
        return ValueError(f"Transcription failed: {e}")
    finally:
        if audio_path and os.path.exists(audio_path):
            os.unlink(audio_path)