from fastapi import FastAPI, HTTPException, Depends, Request, status,UploadFile,File,Form,WebSocketDisconnect,WebSocket,Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse,FileResponse
from datetime import datetime, timedelta
import bcrypt
import jwt
import os
import uuid
import io
import uvicorn
import tempfile   
import mimetypes  
import shutil     
from typing import List 
import asyncio
from bson import ObjectId
from bson.errors import InvalidId
from contextlib import asynccontextmanager
import db
import json
from openai import AsyncOpenAI
from dotenv import load_dotenv
from email.mime.text import MIMEText
import smtplib
#google imports
from google.cloud import storage
from google.api_core import exceptions as gcp_exceptions
from models import UserInDB, UserCreate, TokenData,ChatCreate,MessageRequest,TableData,FileUploadResponse,IngestTextRequest,UserSelectionResponse,UserListResponse,PasswordChangeRequest,ForgotPasswordRequest,ResetPasswordRequest,UserUpdate,UserAdminUpdate,AdminResetPasswordRequest

from services.vector_store_handler import ingest_content_to_mongo,delete_content_by_request_id
from langchain_handler import  generate_title, stream_llm_response,run_translation_workflow_streaming,run_realtime_text_translation
from tasks import process_document_task
from services.exporter import generate_excel_from_json
from dateutil.relativedelta import relativedelta

#QUIZ IMPORTS
from services.certificate_generator import generate_certificate_with_weasyprint
import httpx
import qrcode
from services.exporter import generate_excel,generate_pdf
from typing import Literal,Optional
from models import QuizSubmissionPayload,QuizPayload,QuizMetadataPayload,QuizEditRequest,QuestionItem
from services.quiz_generator import generate_quiz_with_rag
from services.vector_store_handler import delete_content_by_request_id
from urllib.parse import quote
from fastapi.responses import JSONResponse
from services.ocr import extract_text

#Grammar Imports
from services.grammar_service import analyze_grammar_stream
import nltk
from models import DocumentResponse,DocumentCreate,DocumentUpdate

#Plagiarism imports
from models import PlagiarismRequest, PlagiarismResponse
from services.plagiarism_service import run_plagiarism_scan

#AI Detection imports
from models import AIDetectionRequest, AIDetectionResponse
from services.ai_service import run_ai_sentence_detection


#audiobook imports 
from fastapi import BackgroundTasks
from models import BlogAudiobookCreate, BlogAudiobookResponse
from services.audiobook import process_blog_to_audiobooks

load_dotenv()

# Load environment variables
ALLOWED_ORIGINS = os.getenv('ALLOWED_ORIGINS', "").split(',')
JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24
PASSWORD_RESET_TOKEN_EXPIRE_MINUTES = 15
QUIZ_NEW_THRESHOLD_HOURS = 48

# --- Global Variables for FastAPI Lifespan ---
llm_chain = None
gcs_storage_client = None
gcs_pics_bucket_path = None
gcs_pics_bucket_name = None
gcs_rag_docs_bucket_path = None
gcs_rag_docs_bucket_name = None
gcs_voice_assistant_bucket_path = None
gcs_img_gen_bucket_path = None
gcs_img_gen_bucket_name = None
gcs_translation_bucket_name = None
gcs_docs_bucket_path = None
gcs_pics_storage_client = None
gcs_storage_img_gen_client = None
gcs_storage_rag_client = None
gcs_voice_assistant_speech_client = None
gcs_voice_assistant_text_client = None
gcs_translation_client = None

#quiz clients
gcs_quiz_source_docs_client = None
gcs_quiz_source_docs_bucket_name = None

# --- Email Configuration ---
SMTP_SERVER = os.getenv("SMTP_SERVER")
SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
SMTP_USERNAME = os.getenv("SMTP_USERNAME")
SENDER_EMAIL = os.getenv("SMTP_USERNAME")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")


custom_api_key = os.getenv("INTERNAL_API_KEY")
custom_api_base = os.getenv("CUSTOM_API_BASE_URL")

custom_headers = {
    "X-Internal-API-Key": custom_api_key,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handles startup and shutdown events for the application."""
    global gcs_storage_client, gcs_pics_storage_client, gcs_storage_rag_client, gcs_voice_assistant_speech_client, gcs_voice_assistant_text_client, gcs_storage_img_gen_client,aclient,gcs_translation_bucket_name
    global gcs_pics_bucket_path, gcs_pics_bucket_name, gcs_rag_docs_bucket_path, gcs_rag_docs_bucket_name, gcs_voice_assistant_bucket_path, gcs_img_gen_bucket_path, gcs_img_gen_bucket_name,gcs_translation_client
    #quiz clients global
    global gcs_quiz_source_docs_client,gcs_quiz_source_docs_bucket_name

    print("🔄 Starting FastAPI application...")
    try:
        print("🔄 Checking NLTK 'punkt_tab' tokenizer...")
        await asyncio.to_thread(nltk.data.find, 'tokenizers/punkt_tab')
        print("✅ NLTK 'punkt_tab' tokenizer found.")
    except LookupError:
        print("🔄 Downloading NLTK 'punkt_tab' tokenizer...")
        await asyncio.to_thread(nltk.download, 'punkt_tab')
        print("✅ NLTK 'punkt_tab' tokenizer downloaded successfully.")
   
   
   
    #initalizing database
    try:
        await db.init_db()
        if not db.db_connected:
            print("⚠️ MongoDB connection not established...")
    except Exception as e:
        print(f"❌ Critical error during MongoDB initialization: {e}")
        raise RuntimeError("Fatal: MongoDB initialization failed.")
    try:
        gcs_pics_bucket_path=os.getenv("GCS_PROFILE_PICS_BUCKET")
        gcs_pics_bucket_name = os.getenv("GCS_BUCKET_NAME")
        gcs_rag_docs_bucket_path= os.getenv("GCS_PROFILE_RAG_BUCKET")
        gcs_translation_bucket_name=os.getenv("GCS_TRANSLATIONS_BUCKET")
        gcs_rag_docs_bucket_name = os.getenv("GCS_DOCUMENTS_BUCKET")
        gcs_voice_assistant_bucket_path=os.getenv("GCS_VOICE_ASSISTANT")
        gcs_quiz_source_docs_bucket_name = os.getenv("GCS_QUIZ_SOURCE_DOCS_BUCKET_NAME")
        gcs_img_gen_bucket_path=os.getenv("GCS_IMG_GEN")
        gcs_img_gen_bucket_name=os.getenv("GCS_IMAGES_GEN_BUCKET")
        aclient = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

        if gcs_pics_bucket_name and os.path.exists(gcs_pics_bucket_path):
            gcs_pics_storage_client = storage.Client.from_service_account_json(gcs_pics_bucket_path)
            print("✅ Google Cloud Storage pics client initialized.")
        else:
            print("⚠️ GCS pics bucket path is not set or file does not exist. Profile picture uploads will be disabled.")

        if gcs_rag_docs_bucket_name and os.path.exists(gcs_rag_docs_bucket_path):
            gcs_storage_rag_client = storage.Client.from_service_account_json(gcs_rag_docs_bucket_path)
            print("✅ Google Cloud Storage RAG documents client initialized.")
        else:
            print("⚠️ GCS RAG documents bucket path is not set or file does not exist. Document upload features will be disabled.")

        if gcs_img_gen_bucket_name and os.path.exists(gcs_img_gen_bucket_path):
            gcs_storage_img_gen_client = storage.Client.from_service_account_json(gcs_img_gen_bucket_path)
            print("✅ Google Cloud Storage translation temp client initialized.")
        else:
            print("⚠️ GCS image generation bucket path is not set or file does not exist. Image generation features will be disabled.")
        
        if gcs_translation_bucket_name and os.path.exists(gcs_img_gen_bucket_path):
            gcs_translation_client = storage.Client.from_service_account_json(gcs_img_gen_bucket_path)
            print("✅ Google Cloud Storage temp translation storage client initialized.")
        else:
            print("⚠️ GCS temp translation storage bucket path is not set or file does not exist. temp translation storage features will be disabled.")

        #quiz clients initialization
        if gcs_quiz_source_docs_bucket_name and os.path.exists(gcs_rag_docs_bucket_path):
            gcs_quiz_source_docs_client = storage.Client.from_service_account_json(gcs_rag_docs_bucket_path)
            print("✅ Google Cloud Storage quiz source documents client initialized.")
        else:
            print("⚠️ GCS_QUIZ_SOURCE_DOCS_BUCKET_NAME is not set or the service account file is missing. Quiz source file features will be disabled.")
        
        
        # if aclient :
            
        #     print("✅ OpenAI Async  client initialized.")    
        # else:
        #     print("⚠️ OpenAI API key is not set. LLM features will be disabled.")
        
    
    except Exception as e:
        print(f"❌ Error initializing Google Cloud clients: {e}")


    if custom_api_key and custom_api_base:
        aclient = AsyncOpenAI(
            api_key=custom_api_key,
            base_url=custom_api_base,
            # Uncomment the line below ONLY if your wrapper requires a specific custom header name for auth
            default_headers=custom_headers
        )
        print("✅ OpenAI Async client initialized (Routed to Local GPU).")    
    else:
        print("⚠️ Custom API key or Base URL is not set. LLM features will be disabled.")
    
    print("🔄 Initializing Plagiarism & AI Engine...")
    app.state.http_client = httpx.AsyncClient(limits=httpx.Limits(max_connections=100))
    print("✅ Plagiarism & AI Engine initialized.") 
    yield

    print("🛑 Shutting down FastAPI application...")
    await db.close_db_connection()
    print("🧹 Shutting down Plagiarism Engine...")
    await app.state.http_client.aclose()

# Initialize the FastAPI app with the lifespan
app = FastAPI(
    title='Generic AI Translator',
    description='A general-purpose AI Translator with user authentication',
    version='1.0.0',
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[*ALLOWED_ORIGINS, "https://allbot.tech"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

# --- Helper functions ---
def serialize_chat(chat):
    """Convert MongoDB document to Chat response format"""
    return {
        "id": str(chat["_id"]),
        "title": chat["title"],
        "created_at": chat["created_at"].isoformat(),
        "updated_at": chat["updated_at"].isoformat()
    }

def serialize_message(message):
    """Convert MongoDB document to Message response format"""
    return {
        "id": str(message["_id"]),
        "chat_id": str(message["chat_id"]),
        "role": message["role"],
        "content": message["content"],
        "timestamp": message["timestamp"].isoformat()
    }


#reset password token creation and email sending

def create_password_reset_token(email: str):
    """Creates a short-lived JWT for password reset."""
    expires = datetime.utcnow() + timedelta(minutes=PASSWORD_RESET_TOKEN_EXPIRE_MINUTES)
    to_encode = {"exp": expires, "email_for_reset": email}
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt
# --- JWT Token Verification Dependency ---
async def get_current_user(request: Request) -> UserInDB:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    session_invalid_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Session is invalid. You may have logged in on another device.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    token = request.headers.get("Authorization")
    if not token or not token.startswith("Bearer "):
        raise credentials_exception
    token = token.split(" ")[1]
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("user_id")
        session_key_from_token: str = payload.get("session_key")
        if user_id is None or session_key_from_token is None:
            raise credentials_exception
        token_data = TokenData(user_id=user_id,session_key=session_key_from_token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.PyJWTError:
        raise credentials_exception

    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Authentication not available.")
    user_data = await db.user_collection.find_one({"_id": ObjectId(token_data.user_id)})
    if user_data is None:
        raise credentials_exception

    if user_data.get("active_session_key") != token_data.session_key:
        raise session_invalid_exception
    return UserInDB(
        id=str(user_data["_id"]),
        fullName=user_data["fullName"],
        email=user_data.get("email"),
        role=user_data.get("role"),
        profile_picture_url=user_data.get("profile_picture_url"),
        phoneNo=user_data.get("phoneNo"),
        country=user_data.get("country"),
        status=user_data.get("status")
        )

def send_password_reset_email(email: str, token: str):
    """Sends a password reset email to the user."""
    frontend_url_link = os.getenv("FRONTEND_URL_LINK", "http://localhost:3000")
    reset_url = f"{frontend_url_link}/reset-password?token={token}"

    email_body = f"""
    <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    <html xmlns="http://www.w3.org/1999/xhtml">
    <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <title></title>
    <style type="text/css" rel="stylesheet" media="all">
    /* Base ------------------------------ */
    
    @import url("https://fonts.googleapis.com/css?family=Nunito+Sans:400,700&display=swap");
    body {{
      width: 100% !important;
      height: 100%;
      margin: 0;
      -webkit-text-size-adjust: none;
    }}
    
    a {{
      color: #3869D4;
    }}
    
    a img {{
      border: none;
    }}
    
    td {{
      word-break: break-word;
    }}
    
    .preheader {{
      display: none !important;
      visibility: hidden;
      mso-hide: all;
      font-size: 1px;
      line-height: 1px;
      max-height: 0;
      max-width: 0;
      opacity: 0;
      overflow: hidden;
    }}
    /* Type ------------------------------ */
    
    body,
    td,
    th {{
      font-family: "Nunito Sans", Helvetica, Arial, sans-serif;
    }}
    
    h1 {{
      margin-top: 0;
      color: #333333;
      font-size: 22px;
      font-weight: bold;
      text-align: left;
    }}
    
    h2 {{
      margin-top: 0;
      color: #333333;
      font-size: 16px;
      font-weight: bold;
      text-align: left;
    }}
    
    h3 {{
      margin-top: 0;
      color: #333333;
      font-size: 14px;
      font-weight: bold;
      text-align: left;
    }}
    
    td,
    th {{
      font-size: 16px;
    }}
    
    p,
    ul,
    ol,
    blockquote {{
      margin: .4em 0 1.1875em;
      font-size: 16px;
      line-height: 1.625;
    }}
    
    p.sub {{
      font-size: 13px;
    }}
    /* Utilities ------------------------------ */
    
    .align-right {{
      text-align: right;
    }}
    
    .align-left {{
      text-align: left;
    }}
    
    .align-center {{
      text-align: center;
    }}
    
    .u-margin-bottom-none {{
      margin-bottom: 0;
    }}
    /* Buttons ------------------------------ */
    
    .button {{
      background-color: #3869D4;
      border-top: 10px solid #3869D4;
      border-right: 18px solid #3869D4;
      border-bottom: 10px solid #3869D4;
      border-left: 18px solid #3869D4;
      display: inline-block;
      color: #FFF;
      text-decoration: none;
      border-radius: 3px;
      box-shadow: 0 2px 3px rgba(0, 0, 0, 0.16);
      -webkit-text-size-adjust: none;
      box-sizing: border-box;
    }}
    
    .button--green {{
      background-color: #22BC66;
      border-top: 10px solid #22BC66;
      border-right: 18px solid #22BC66;
      border-bottom: 10px solid #22BC66;
      border-left: 18px solid #22BC66;
    }}
    
    .button--red {{
      background-color: #FF6136;
      border-top: 10px solid #FF6136;
      border-right: 18px solid #FF6136;
      border-bottom: 10px solid #FF6136;
      border-left: 18px solid #FF6136;
    }}
    
    @media only screen and (max-width: 500px) {{
      .button {{
        width: 100% !important;
        text-align: center !important;
      }}
    }}
    /* Attribute list ------------------------------ */
    
    .attributes {{
      margin: 0 0 21px;
    }}
    
    .attributes_content {{
      background-color: #F4F4F7;
      padding: 16px;
    }}
    
    .attributes_item {{
      padding: 0;
    }}
    /* Related Items ------------------------------ */
    
    .related {{
      width: 100%;
      margin: 0;
      padding: 25px 0 0 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
    }}
    
    .related_item {{
      padding: 10px 0;
      color: #CBCCCF;
      font-size: 15px;
      line-height: 18px;
    }}
    
    .related_item-title {{
      display: block;
      margin: .5em 0 0;
    }}
    
    .related_item-thumb {{
      display: block;
      padding-bottom: 10px;
    }}
    
    .related_heading {{
      border-top: 1px solid #CBCCCF;
      text-align: center;
      padding: 25px 0 10px;
    }}
    /* Discount Code ------------------------------ */
    
    .discount {{
      width: 100%;
      margin: 0;
      padding: 24px;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
      background-color: #F4F4F7;
      border: 2px dashed #CBCCCF;
    }}
    
    .discount_heading {{
      text-align: center;
    }}
    
    .discount_body {{
      text-align: center;
      font-size: 15px;
    }}
    /* Social Icons ------------------------------ */
    
    .social {{
      width: auto;
    }}
    
    .social td {{
      padding: 0;
      width: auto;
    }}
    
    .social_icon {{
      height: 20px;
      margin: 0 8px 10px 8px;
      padding: 0;
    }}
    /* Data table ------------------------------ */
    
    .purchase {{
      width: 100%;
      margin: 0;
      padding: 35px 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
    }}
    
    .purchase_content {{
      width: 100%;
      margin: 0;
      padding: 25px 0 0 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
    }}
    
    .purchase_item {{
      padding: 10px 0;
      color: #51545E;
      font-size: 15px;
      line-height: 18px;
    }}
    
    .purchase_heading {{
      padding-bottom: 8px;
      border-bottom: 1px solid #EAEAEC;
    }}
    
    .purchase_heading p {{
      margin: 0;
      color: #85878E;
      font-size: 12px;
    }}
    
    .purchase_footer {{
      padding-top: 15px;
      border-top: 1px solid #EAEAEC;
    }}
    
    .purchase_total {{
      margin: 0;
      text-align: right;
      font-weight: bold;
      color: #333333;
    }}
    
    .purchase_total--label {{
      padding: 0 15px 0 0;
    }}
    
    body {{
      background-color: #F2F4F6;
      color: #51545E;
    }}
    
    p {{
      color: #51545E;
    }}
    
    .email-wrapper {{
      width: 100%;
      margin: 0;
      padding: 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
      background-color: #F2F4F6;
    }}
    
    .email-content {{
      width: 100%;
      margin: 0;
      padding: 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
    }}
    /* Masthead ----------------------- */
    
    .email-masthead {{
      padding: 25px 0;
      text-align: center;
    }}
    
    .email-masthead_logo {{
      width: 94px;
    }}
    
    .email-masthead_name {{
      font-size: 16px;
      font-weight: bold;
      color: #A8AAAF;
      text-decoration: none;
      text-shadow: 0 1px 0 white;
    }}
    /* Body ------------------------------ */
    
    .email-body {{
      width: 100%;
      margin: 0;
      padding: 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
    }}
    
    .email-body_inner {{
      width: 570px;
      margin: 0 auto;
      padding: 0;
      -premailer-width: 570px;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
      background-color: #FFFFFF;
    }}
    
    .email-footer {{
      width: 570px;
      margin: 0 auto;
      padding: 0;
      -premailer-width: 570px;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
      text-align: center;
    }}
    
    .email-footer p {{
      color: #A8AAAF;
    }}
    
    .body-action {{
      width: 100%;
      margin: 30px auto;
      padding: 0;
      -premailer-width: 100%;
      -premailer-cellpadding: 0;
      -premailer-cellspacing: 0;
      text-align: center;
    }}
    
    .body-sub {{
      margin-top: 25px;
      padding-top: 25px;
      border-top: 1px solid #EAEAEC;
    }}
    
    .content-cell {{
      padding: 45px;
    }}
    /*Media Queries ------------------------------ */
    
    @media only screen and (max-width: 600px) {{
      .email-body_inner,
      .email-footer {{
        width: 100% !important;
      }}
    }}
    
    @media (prefers-color-scheme: dark) {{
      body,
      .email-body,
      .email-body_inner,
      .email-content,
      .email-wrapper,
      .email-masthead
      ,
      .logo{{
        background-color: #000000 !important;
      }},
      .email-footer {{
        background-color: #333333 !important;
        color: #FFF !important;
      }}
      p,
      ul,
      ol,
      blockquote,
      h1,
      h2,
      h3,
      span,
      .purchase_item {{
        color: #FFF !important;
      }}
      .attributes_content,
      .discount {{
        background-color: #222 !important;
      }}
      .email-masthead_name {{
        text-shadow: none !important;
      }}
    }}
    
    :root {{
      color-scheme: light dark;
      supported-color-schemes: light dark;
    }}
    </style>
    <!--[if mso]>
    <style type="text/css">
      .f-fallback  {{
        font-family: Arial, sans-serif;
      }}
    </style>
  <![endif]-->
  </head>
  <body>
    <span class="preheader">Use this link to reset your password. The link is only valid for 24 hours.</span>
    <table class="email-wrapper" width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td align="center">
          <table class="email-content" width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td class="email-masthead"><div class = logo style=width="100%>
                <a href="https://all-bot.tech" class="f-fallback email-masthead_name">
                <img src="https://www.allbot.tech/Logo_dark2.png"></img>
              </a></div>
              </td>
            </tr>
            <!-- Email Body -->
            <tr>
              <td class="email-body" width="570" cellpadding="0" cellspacing="0">
                <table class="email-body_inner" align="center" width="570" cellpadding="0" cellspacing="0" role="presentation">
                  <!-- Body content -->
                  <tr>
                    <td class="content-cell">
                      <div class="f-fallback">
                        <h1>Hi User,</h1>
                        <p>You recently requested to reset your password for your All-Bot account. Use the button below to reset it. <strong>This password reset is only valid for the next {PASSWORD_RESET_TOKEN_EXPIRE_MINUTES} minutes.</strong></p>
                        <!-- Action -->
                        <table class="body-action" align="center" width="100%" cellpadding="0" cellspacing="0" role="presentation">
                          <tr>
                            <td align="center">
                              <!-- Border based button
           https://litmus.com/blog/a-guide-to-bulletproof-buttons-in-email-design -->
                              <table width="100%" border="0" cellspacing="0" cellpadding="0" role="presentation">
                                <tr>
                                  <td align="center">
                                    <a href="{reset_url}" class="f-fallback button button--green" target="_blank">Reset your password</a>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                        </table>
                        <p> If you did not request a password reset, please ignore this email.</p>
                        <p>Thanks,
                          <br>The All-Bot team</p>
                        <!-- Sub copy -->
                        <table class="body-sub" role="presentation">
                          <tr>
                            <td>
                              <p class="f-fallback sub">If you’re having trouble with the button above, copy and paste the URL below into your web browser.</p>
                              <p class="f-fallback sub"><a>{reset_url}</a></p>
                            </td>
                          </tr>
                        </table>
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td>
                
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
    """
    message = MIMEText(email_body, 'html')
    message['Subject'] = 'Password Reset Request'
    message['From'] = f"AI-BOT <{SENDER_EMAIL}>"
    message['To'] = email

    if not all([SMTP_SERVER, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD]):
        print("🔴 SMTP settings are not fully configured. Cannot send email.")
        return

    try:
        print(f"✉️ Attempting to send password reset email to {email}...")
        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(SMTP_USERNAME, SMTP_PASSWORD)
        server.sendmail(SENDER_EMAIL, email, message.as_string())
        server.quit()
        print(f"✅ Password reset email sent successfully to {email}")
    except Exception as e:
        print(f"❌ Failed to send password reset email: {e}")


#superadmin 
async def get_current_superadmin_user(current_user: UserInDB = Depends(get_current_user)):
    """
    Dependency to ensure the current user is an admin.
    Raises a 403 Forbidden error if the user is not an admin.
    """
    # NOTE: You can change "admin" to "superadmin" or whatever role you use.
    if current_user.role != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: This resource is for administrators only."
        )
    return current_user


def serialize_user_for_admin_list(user_doc):
    """Formats user data from MongoDB for the admin frontend."""
    
    return {
        "id": str(user_doc["_id"]),
        "name": user_doc.get("fullName", "N/A"),
        "email": user_doc.get("email"),
        "phoneNo": user_doc.get("phoneNo"),
        "country": user_doc.get("country"),
        "role": user_doc["role"],
        "joined": user_doc.get("created_at"),
        "avatar": user_doc.get("profile_picture_url") or "https://storage.googleapis.com/tb-profile-pics/default_pic/default_pic.jpg",
        "status": user_doc.get("status", "active") # Assuming all registered users are active
    }



#Plagiarism 

async def cancel_on_disconnect(request: Request, task: asyncio.Task):
    """Monitors the connection and cancels the task if the client disconnects."""
    while True:
        if await request.is_disconnected():
            print("🔌 Client disconnected! Aborting plagiarism scan...")
            task.cancel() # Instantly kills the scan and all its child API requests
            break
        await asyncio.sleep(0.5) # Check every half second

#superadmin api endpoints
@app.get("/api/superadmin/dashboard-stats")
async def get_superadmin_dashboard_stats(
    current_admin: UserInDB = Depends(get_current_superadmin_user)
):
    """
    Provides statistics and recent user data for the superadmin dashboard.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")

    now = datetime.utcnow()
    
    # Calculate date ranges for stats
    start_of_this_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    start_of_next_month = start_of_this_month + relativedelta(months=1)
    start_of_last_month = start_of_this_month - relativedelta(months=1)
    start_of_this_year = now.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)

    # Base query to exclude other admins
    base_query = {"role": {"$ne": "superadmin"}}

    try:
        # Count new users for this month, last month, and this year
        this_month_count = await db.user_collection.count_documents({
            **base_query, "created_at": {"$gte": start_of_this_month, "$lt": start_of_next_month}
        })
        last_month_count = await db.user_collection.count_documents({
            **base_query, "created_at": {"$gte": start_of_last_month, "$lt": start_of_this_month}
        })
        this_year_count = await db.user_collection.count_documents({
            **base_query, "created_at": {"$gte": start_of_this_year}
        })

        # Get the 5 most recent users for the dashboard table
        recent_users_cursor = db.user_collection.find(base_query).sort("created_at", -1).limit(5)
        recent_users_list = [
            serialize_user_for_admin_list(user) async for user in recent_users_cursor
        ]

        return {
            "user_stats": {
                "thisMonth": this_month_count,
                "lastMonth": last_month_count,
                "thisYear": this_year_count,
            },
            "recent_users": recent_users_list
        }
    except Exception as e:
        print(f"❌ Error fetching superadmin dashboard stats: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve dashboard statistics.")


@app.get("/api/superadmin/users", response_model=List[UserListResponse])
async def get_all_users_for_admin(
    current_admin: UserInDB = Depends(get_current_superadmin_user)
):
    """
    Provides a list of all non-superadmin users, sorted by most recently joined.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
    
    try:
        users_cursor = db.user_collection.find({"role": {"$ne": "superadmin"}}).sort("created_at", -1)
        # Use the same serializer to ensure consistent data format
        users_list = [serialize_user_for_admin_list(user) async for user in users_cursor]

            
        return users_list
    except Exception as e:
        print(f"❌ Error fetching all users for admin: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve user list.")

@app.get("/api/superadmin/users/all", response_model=List[UserSelectionResponse])
async def get_all_users_selection(
    current_admin: UserInDB = Depends(get_current_superadmin_user)
):
    """
    Provides a list of all users (excluding superadmins) for notification selection.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
    
    try:
        users_cursor = db.user_collection.find(
            {"role": {"$ne": "superadmin"}},
            {"_id": 1, "fullName": 1, "email": 1, "role": 1,"organization_name":1,"status":1} # Projection
        )
        users_list = [
            {
                "id": str(user["_id"]),
                "fullName": user.get("fullName"),
                "email": user.get("email"),
                "role": user.get("role"),
                "organization_name": user.get("organization_name"),
                "status": user.get("status")
            }
            async for user in users_cursor
        ]
        return users_list
    except Exception as e:
        print(f"❌ Error fetching all users for selection: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve user list for notifications.")

@app.patch("/api/superadmin/users/{user_id}")
async def update_user_details_by_admin(
    user_id: str,
    user_data: UserAdminUpdate,
    current_admin: UserInDB = Depends(get_current_superadmin_user)
):
    """
    Superadmin endpoint to update any user details including status.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")

    try:
        user_oid = ObjectId(user_id)
        
        # 1. Check if user exists
        existing_user = await db.user_collection.find_one({"_id": user_oid})
        if not existing_user:
            raise HTTPException(status_code=404, detail="User not found")

        # 2. Filter out None values from the request
        update_fields = {k: v for k, v in user_data.model_dump().items() if v is not None}

        if not update_fields:
            raise HTTPException(status_code=400, detail="No fields provided for update")

        # 3. Special Check: If email is being changed, ensure it's not taken by another user
        if "email" in update_fields:
            email_check = await db.user_collection.find_one({
                "email": update_fields["email"],
                "_id": {"$ne": user_oid} # Exclude the current user from check
            })
            if email_check:
                raise HTTPException(status_code=409, detail="Email is already in use by another user.")

        # 4. Special Check: Validate status if present
        if "status" in update_fields:
            if update_fields["status"].lower() not in ["active", "banned"]:
                raise HTTPException(status_code=400, detail="Status must be 'active' or 'banned'")
            update_fields["status"] = update_fields["status"].lower()

        # 5. Perform the update
        await db.user_collection.update_one(
            {"_id": user_oid},
            {"$set": update_fields}
        )

        return {"message": "User details updated successfully"}

    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid User ID format")
    except Exception as e:
        print(f"❌ Error updating user: {e}")
        # Re-raise HTTP exceptions so they return the correct code
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail="Failed to update user details")

@app.patch("/api/superadmin/users/{user_id}/reset-password")
async def admin_reset_password(
    user_id: str,
    password_data: AdminResetPasswordRequest,
    current_admin: UserInDB = Depends(get_current_superadmin_user)
):
    """
    Superadmin endpoint to force reset a user's password.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")

    try:
        user_oid = ObjectId(user_id)
        
        # 1. Check if user exists
        user = await db.user_collection.find_one({"_id": user_oid})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # 2. Hash the new password
        hashed_password_bytes = await asyncio.to_thread(
            bcrypt.hashpw, 
            password_data.new_password.encode('utf-8'), 
            bcrypt.gensalt()
        )
        hashed_password = hashed_password_bytes.decode('utf-8')

        # 3. Update the password in DB
        await db.user_collection.update_one(
            {"_id": user_oid},
            {"$set": {"password": hashed_password}}
        )

        return {"message": "User password has been reset successfully."}

    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid User ID format")
    except Exception as e:
        print(f"❌ Error resetting password: {e}")
        raise HTTPException(status_code=500, detail="Failed to reset password")

@app.post('/api/register')
async def register(user_data: UserCreate):
    if await db.user_collection.find_one({'email': user_data.email}):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")


    # Use asyncio.to_thread for CPU-bound bcrypt operation
    hashed_password_bytes = await asyncio.to_thread(bcrypt.hashpw, user_data.password.encode('utf-8'), bcrypt.gensalt())
    hashed_password = hashed_password_bytes.decode('utf-8')

    user_document = {
        'fullName': user_data.fullName,
        'email': user_data.email,
        'role': "user",
        'password': hashed_password,
        'created_at': datetime.utcnow(),
        'profile_picture_url': user_data.profile_picture_url,
        'phoneNo': user_data.phoneNo,
        'country': user_data.country,
        'status':'active'
    }

    await db.user_collection.insert_one(user_document)

    return {'message': 'User registered successfully!'}


@app.post('/api/login')
async def login(request: Request):
    data = await request.json()
    email = data.get('email')
    password = data.get('password')
    
    if not email or not password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username and password are required!")
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Login not available.")

    user = await db.user_collection.find_one({'email': email})
    if user:
        # --- NEW CODE START: Check if user is banned ---
        # Default to 'active' if status field doesn't exist yet
        user_status = user.get("status", "active") 
        if user_status == "banned":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Your account has been banned. Please contact the administrator."
            )
        # --- NEW CODE END ---

        # Use asyncio.to_thread for CPU-bound bcrypt operation
        is_password_correct = await asyncio.to_thread(
            bcrypt.checkpw, password.encode('utf-8'), user['password'].encode('utf-8')
        )
        if is_password_correct:
            new_session_key = str(uuid.uuid4())
            await db.user_collection.update_one(
                {'_id': user['_id']},
                {'$set': {'active_session_key': new_session_key}}
            )

            token_payload = {
                'user_id': str(user['_id']),
                'session_key': new_session_key,
                'exp': datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
            }
            token = jwt.encode(token_payload, JWT_SECRET_KEY, algorithm=ALGORITHM)

            return {'message': 'Login successful!', 'token': token,'role': user.get('role', 'user')}

    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid username or password!")

@app.post("/api/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    """
    Handles the request to reset a password.
    Finds the user by email, generates a reset token, and sends a reset email.
    """
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected.")

    user = await db.user_collection.find_one({"email": request.email})
    if not user:
        # NOTE: We don't want to reveal if an email exists or not for security reasons.
        # We'll return a success message regardless, but only send an email if the user is found.
        print(f"Password reset requested for non-existent email: {request.email}")
    else:
        password_reset_token = create_password_reset_token(email=request.email)
        send_password_reset_email(email=request.email, token=password_reset_token)

    return {"message": "If an account with that email exists, a password reset link has been sent."}

@app.post("/api/reset-password")
async def reset_password(request: ResetPasswordRequest):
    """
    Resets the user's password using a valid token.
    """
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected.")

    try:
        payload = jwt.decode(request.token, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("email_for_reset")
        if not email:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid token: no email present.")

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The password reset link has expired. Please request a new one."
        )
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid password reset token.")

    user = await db.user_collection.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    # Hash the new password
    hashed_password_bytes = await asyncio.to_thread(
        bcrypt.hashpw, request.new_password.encode('utf-8'), bcrypt.gensalt()
    )
    hashed_password = hashed_password_bytes.decode('utf-8')

    # Update the user's password in the database
    await db.user_collection.update_one(
        {"_id": user["_id"]},
        {"$set": {"password": hashed_password}}
    )

    return {"message": "Your password has been reset successfully."}

@app.post("/api/logout")
async def logout(current_user: UserInDB = Depends(get_current_user)):
    return {"message": "Logged out successfully"}


@app.get("/api/user/profile", response_model=UserInDB)
async def get_user_profile(current_user: UserInDB = Depends(get_current_user)):
    """Retrieve the logged-in user's profile details."""
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Profile access not available.")

    if current_user.profile_picture_url is None:
        current_user.profile_picture_url = "https://storage.googleapis.com/tb-profile-pics/default_pic/default_pic.jpg"

    return current_user

@app.get("/api/user/generated-images/count")
async def get_user_image_count(current_user: UserInDB = Depends(get_current_user)):
    """
    Counts the total number of AI-generated images for the logged-in user across all their chats.
    """
    if not db.db_connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database not connected."
        )

    if not gcs_storage_img_gen_client:
        raise HTTPException(status_code=503, detail="Image generation storage client not initialized.")


    try:
        bucket = gcs_storage_img_gen_client.bucket(gcs_img_gen_bucket_name)
    except Exception as e:
        print(f"Error getting GCS bucket: {e}")
        raise HTTPException(status_code=500, detail="Could not connect to image storage service.")

    try:
        user_chats_cursor = db.user_chats_collection.find({"user_id": ObjectId(current_user.id)})
        chat_ids = [str(doc["chat_id"]) async for doc in user_chats_cursor]

        if not chat_ids:
            return {"image_count": 0}

        # N+1 FIX: This is now a single, fast database query.
        total_images = await db.generated_images_collection.count_documents({
            "user_id": ObjectId(current_user.id)
        })

        return {"image_count": total_images}
    except Exception as e:
        print(f"❌ Error counting user images: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while counting your generated images.")

@app.patch("/api/user/profile", response_model=UserInDB)
async def update_user_profile(update_data: UserUpdate, current_user: UserInDB = Depends(get_current_user)):
    """
    Update the logged-in user's profile details.
    """
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected.")

    update_fields = update_data.model_dump(exclude_unset=True)

    if not update_fields:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No update data provided.")

    if "email" in update_fields:
        existing_user = await db.user_collection.find_one({'email': update_fields['email']})
        if existing_user and str(existing_user['_id']) != current_user.id:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This email is already registered to another account.")

    await db.user_collection.update_one(
        {'_id': ObjectId(current_user.id)},
        {'$set': update_fields}
    )

    updated_user_doc = await db.user_collection.find_one({'_id': ObjectId(current_user.id)})

    if not updated_user_doc:
         raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found after update.")

    return UserInDB(
        id=str(updated_user_doc["_id"]),
        fullName=updated_user_doc.get("fullName"),
        email=updated_user_doc.get("email"),
        role=updated_user_doc.get("role"),
        phoneNo=updated_user_doc.get("phoneNo"),
        country=updated_user_doc.get("country"),
        profile_picture_url=updated_user_doc.get("profile_picture_url"),
    )

@app.get("/api/user/translations/count")
async def count_user_translations(current_user: UserInDB = Depends(get_current_user)):
    """
    Returns the total number of translations performed by the user.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
    
    try:
        count = await db.translations_collection.count_documents({"user_id": ObjectId(current_user.id)})
        return {"translation_count": count}
    except Exception as e:
        print(f"❌ Error counting translations: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve translation count.")

@app.post("/api/user/change-password")
async def change_password(
    password_data: PasswordChangeRequest,
    current_user: UserInDB = Depends(get_current_user)
):
    """
    Allows an authenticated user to change their password.
    """
    if not db.db_connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database not connected. Cannot change password."
        )

    user_doc = await db.user_collection.find_one({'_id': ObjectId(current_user.id)})
    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found."
        )

    stored_password_hash = user_doc['password'].encode('utf-8')
    provided_old_password = password_data.old_password.encode('utf-8')

    # Use asyncio.to_thread for CPU-bound bcrypt operation
    is_password_correct = await asyncio.to_thread(bcrypt.checkpw, provided_old_password, stored_password_hash)

    if not is_password_correct:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect old password."
        )

    # Use asyncio.to_thread for CPU-bound bcrypt operation
    hashed_new_password_bytes = await asyncio.to_thread(
        bcrypt.hashpw, password_data.new_password.encode('utf-8'), bcrypt.gensalt()
    )
    hashed_new_password = hashed_new_password_bytes.decode('utf-8')

    await db.user_collection.update_one(
        {'_id': ObjectId(current_user.id)},
        {'$set': {'password': hashed_new_password}}
    )

    return {'message': 'Password updated successfully'}

@app.post("/api/user/profile/picture")
async def upload_profile_picture(
    current_user: UserInDB = Depends(get_current_user),
    file: UploadFile = File(...)
):
    """
    Uploads a new profile picture to Google Cloud Storage.
    """
    if not gcs_pics_storage_client:
        raise HTTPException(status_code=503, detail="Profile picture storage client not initialized.")


    try:
        bucket = gcs_pics_storage_client.bucket(gcs_pics_bucket_name)

        if current_user.profile_picture_url and gcs_pics_bucket_name in current_user.profile_picture_url:
            try:
                old_object_name = current_user.profile_picture_url.split(f"{gcs_pics_bucket_name}/")[1]
                old_blob = bucket.blob(old_object_name)
                if old_blob.exists():
                    old_blob.delete()
                    print(f"Successfully deleted old picture: {old_object_name}")
            except Exception as e:
                print(f"⚠️ Could not delete old profile picture. Error: {e}")

        blob_name = f"profile_pics/{current_user.id}/{uuid.uuid4()}_{file.filename}"
        blob = bucket.blob(blob_name)

        # Asynchronously read the file content
        content = await file.read()
        # upload_from_string is generally better for in-memory content
        blob.upload_from_string(content, content_type=file.content_type)
        # blob.make_public()
        file_url = blob.public_url

        await db.user_collection.update_one(
            {'_id': ObjectId(current_user.id)},
            {'$set': {'profile_picture_url': file_url}}
        )
        return {"message": "Profile picture updated successfully", "url": file_url}

    except gcp_exceptions.NotFound:
        raise HTTPException(status_code=404, detail=f"Bucket '{gcs_pics_bucket_name}' not found.")
    except gcp_exceptions.Forbidden:
        raise HTTPException(status_code=403, detail="Permission denied. Check service account role.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload to GCS: {e}")

# --- Chat API Routes ---


@app.get("/api/chats")
async def get_chats(current_user: UserInDB = Depends(get_current_user)):
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected.")
    try:
        user_chats_docs = await db.user_chats_collection.find({"user_id": ObjectId(current_user.id)}).to_list(length=None)
        chat_ids = [doc["chat_id"] for doc in user_chats_docs]
        chats = await db.chats_collection.find({"_id": {"$in": chat_ids}}).sort("updated_at", -1).to_list(length=None)
        return [serialize_chat(chat) for chat in chats]
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@app.get("/api/chats/search")
async def search_chats(q: str, current_user: UserInDB = Depends(get_current_user)):
    """Search chats by title for the logged-in user."""
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Chat search not available.")
    try:
        user_chats_docs = await db.user_chats_collection.find({"user_id": ObjectId(current_user.id)}).to_list(length=None)
        chat_ids = [doc["chat_id"] for doc in user_chats_docs]
        chats = await db.chats_collection.find(
            {"_id": {"$in": chat_ids}, "title": {"$regex": q, "$options": "i"}}
        ).sort("updated_at", -1).to_list(length=None)
        return [serialize_chat(chat) for chat in chats]
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@app.post("/api/chats")
async def create_chat(chat_data: ChatCreate, current_user: UserInDB = Depends(get_current_user)):
    """Create a new chat and link it to the logged-in user."""
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Chat creation not available.")
    try:
        chat = {
            "title": chat_data.title,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
        result = await db.chats_collection.insert_one(chat)
        chat_id = result.inserted_id
        await db.user_chats_collection.insert_one({
            "user_id": ObjectId(current_user.id),
            "chat_id": chat_id,
            "linked_at": datetime.utcnow()
        })
        chat["_id"] = chat_id
        return serialize_chat(chat)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@app.post("/api/chats/{chat_id}/upload")
async def upload_document_to_chat(
    chat_id: str,
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(get_current_user)
):
    print(f"chatid:{chat_id}")
    """
    Accepts a file, uploads it to GCS, and triggers a background processing task.
    """
    if not gcs_storage_rag_client:
        raise HTTPException(status_code=503, detail="RAG storage client not initialized.")


    try:
        bucket = gcs_storage_rag_client.bucket(gcs_rag_docs_bucket_name)

        file_extension = os.path.splitext(file.filename)[1]
        gcs_path = f"uploads/{current_user.id}/{uuid.uuid4()}{file_extension}"

        blob = bucket.blob(gcs_path)
        content = await file.read()
        blob.upload_from_string(content, content_type=file.content_type)

        process_document_task.delay(
            bucket_name=gcs_rag_docs_bucket_name,
            file_gcs_path=gcs_path,
            user_id=current_user.id,
            original_file_name=file.filename,
            chat_id=chat_id
        )
        return {"message": "File is being processed and associated with this chat."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload file: {e}")

@app.get("/api/chats/{chat_id}")
async def get_chat(chat_id: str, current_user: UserInDB = Depends(get_current_user)):
    """Get a specific chat for the logged-in user."""
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Chat access not available.")
    try:
        try:
            chat_object_id = ObjectId(chat_id)
        except InvalidId:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found")
        user_chat_link = await db.user_chats_collection.find_one(
            {"user_id": ObjectId(current_user.id), "chat_id": chat_object_id}
        )
        if not user_chat_link:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found or not accessible by this user.")
        chat = await db.chats_collection.find_one({"_id": chat_object_id})
        if not chat:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found")
        return serialize_chat(chat)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@app.delete("/api/chats/{chat_id}")
async def delete_chat(chat_id: str, current_user: UserInDB = Depends(get_current_user)):
    """Delete a chat and all its messages, ensuring it belongs to the logged-in user."""
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Chat deletion not available.")
    try:
        chat_object_id = ObjectId(chat_id)
        user_chat_link = await db.user_chats_collection.find_one(
            {"user_id": ObjectId(current_user.id), "chat_id": chat_object_id}
        )
        if not user_chat_link:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found or not authorized for deletion.")

        if gcs_storage_img_gen_client:
            bucket = gcs_storage_img_gen_client.bucket(gcs_img_gen_bucket_name)
            prefix_to_delete = f"dalle-images/{chat_id}/"

            blobs_to_delete = bucket.list_blobs(prefix=prefix_to_delete)

            print(f"Searching for images in bucket '{gcs_img_gen_bucket_name}' with prefix '{prefix_to_delete}'...")
            for blob in blobs_to_delete:
                print(f"Deleting image from GCS: {blob.name}")
                blob.delete()

        docs_collection = db.mongo_db[os.getenv("MONGO_COLLECTION_NAME", "documents")]
        await docs_collection.delete_many({"chat_id": chat_id})
        print(f"Deleted document embeddings for chat_id: {chat_id}")


        # <<< ADDED LINE: Delete records from the new generated_images collection
        await db.generated_images_collection.delete_many({"chat_id": chat_object_id})

        # Delete all messages in the chat
        await db.messages_collection.delete_many({"chat_id": chat_object_id})
        
        # Delete the link between the user and the chat
        await db.user_chats_collection.delete_one({"_id": user_chat_link["_id"]})
        
        # If no other users are linked to this chat, delete the chat itself
        remaining_links = await db.user_chats_collection.count_documents({"chat_id": chat_object_id})
        if remaining_links == 0:
            result = await db.chats_collection.delete_one({"_id": chat_object_id})
            if result.deleted_count == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat document not found during final deletion.")
                
        return {"success": True, "message": "Chat and all associated data deleted successfully."}
        
    except Exception as e:
        print(f"❌ Error during chat deletion: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@app.get("/api/chats/{chat_id}/messages/stream")
async def get_messages(chat_id: str, current_user: UserInDB = Depends(get_current_user)):
    """Get all messages for a chat, ensuring it belongs to the logged-in user."""
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected. Message access not available.")
    try:
        try:
            chat_object_id = ObjectId(chat_id)
        except InvalidId:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Chat ID format")
        user_chat_link = await db.user_chats_collection.find_one(
            {"user_id": ObjectId(current_user.id), "chat_id": chat_object_id}
        )
        if not user_chat_link:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found or not accessible by this user.")
        messages = await db.messages_collection.find({"chat_id": chat_object_id}).sort("timestamp", 1).to_list(length=None)
        return [serialize_message(message) for message in messages]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {e}")

@app.post("/api/chats/{chat_id}/messages/stream")
async def stream_message(chat_id: str, message_data: MessageRequest, current_user: UserInDB = Depends(get_current_user)):
    """
    Stream LLM response for a user message and save the full response to the database.
    """
    if not db.db_connected:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database not connected.")

    try:
        chat_object_id = ObjectId(chat_id)
        user_chat_link = await db.user_chats_collection.find_one(
            {"user_id": ObjectId(current_user.id), "chat_id": chat_object_id}
        )
        if not user_chat_link:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found.")

        user_message_doc = {
            "chat_id": chat_object_id,
            "role": "user",
            "content": message_data.content,
            "timestamp": datetime.utcnow()
        }
        await db.messages_collection.insert_one(user_message_doc)

        previous_messages = await db.messages_collection.find(
            {"chat_id": chat_object_id, "_id": {"$ne": user_message_doc.get("_id")}}
        ).sort("timestamp", 1).to_list(length=None)

        if len(previous_messages) == 0: # This is the first user message
            full_history_for_title = [user_message_doc]
            new_title = await generate_title(full_history_for_title)
            await db.chats_collection.update_one(
                {"_id": chat_object_id},
                {"$set": {"title": new_title}}
            )

        async def stream_and_save():
            full_response_for_db = ""
            
            # The handler now yields dictionaries
            async for message_part in stream_llm_response(
                input_text=message_data.content, chat_history=previous_messages, user_id=current_user.id, chat_id=chat_id
            ):
                # Always send the structured message to the frontend using SSE format
                yield f"data: {json.dumps(message_part)}\n\n"
                
                # Build the string representation for database storage
                if message_part["type"] == "text":
                    full_response_for_db += message_part["data"]
                elif message_part["type"] == "table":
                    # Convert table JSON to Markdown for a readable DB entry
                    headers = message_part["data"].get("headers", [])
                    rows = message_part["data"].get("rows", [])
                    header_md = "| " + " | ".join(headers) + " |"
                    separator_md = "| " + " | ".join(["---"] * len(headers)) + " |"
                    rows_md = "\n".join(["| " + " | ".join(str(cell) for cell in row) + " |" for row in rows])
                    full_response_for_db = f"{header_md}\n{separator_md}\n{rows_md}"

            # Save the complete response to the database after the stream ends
            if full_response_for_db:
                assistant_message_doc = {
                    "chat_id": chat_object_id, "role": "assistant", "content": full_response_for_db, "timestamp": datetime.utcnow()
                }
                await db.messages_collection.insert_one(assistant_message_doc)
                await db.chats_collection.update_one({"_id": chat_object_id}, {"$set": {"updated_at": datetime.utcnow()}})

        return StreamingResponse(stream_and_save(), media_type="text/event-stream")

    except InvalidId:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Chat ID.")
    except Exception as e:
        print(f"❌ Streaming error: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Streaming error: {e}")


@app.post("/api/export/chat-table")
async def export_chat_table_to_excel(table_data: TableData):
    """
    Accepts table data in JSON format and returns it as an Excel file download.
    """
    try:
        # The Pydantic model automatically converts the JSON to a dictionary
        table_dict = table_data.model_dump()
        
        # Generate the Excel file in memory
        excel_bytes = generate_excel_from_json(table_dict)
        
        return StreamingResponse(
            io.BytesIO(excel_bytes),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=exported_data.xlsx"}
        )
    except Exception as e:
        print(f"❌ Error generating Excel from chat table: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate Excel file.")

@app.post("/api/ingest-text", response_model=FileUploadResponse)
async def ingest_text_content(
    request: IngestTextRequest,
    current_user: UserInDB = Depends(get_current_user),
):
    """Accepts a text string, processes it, and stores vectors in MongoDB."""
    try:
        content = request.text_content
        if not content or not content.strip():
            raise HTTPException(status_code=400, detail="Text content cannot be empty.")

        # Ingest content into MongoDB and get a unique ID
        content_id = await ingest_content_to_mongo(content)

        return {"message": "Text processed and ingested successfully.", "content_id": content_id}

    except Exception as e:
        print(f"❌ Text ingestion failed: {e}")
        raise HTTPException(status_code=500, detail=f"Text ingestion failed: {e}")


@app.post("/api/translate/upload")
async def upload_translation_file(
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(get_current_user)
):
    """
    Uploads a file to GCS for translation and returns its GCS path.
    """
    if not gcs_translation_client:
        raise HTTPException(status_code=503, detail="Storage client not initialized.")
    
    try:
        bucket = gcs_translation_client.bucket(gcs_translation_bucket_name)
        
        # Save to a "staging" folder
        file_extension = os.path.splitext(file.filename)[1]
        gcs_path = f"translation_staging/{current_user.id}/{uuid.uuid4()}{file_extension}"
        
        blob = bucket.blob(gcs_path)
        content = await file.read()
        blob.upload_from_string(content, content_type=file.content_type)
        
        return {
            "message": "File staged successfully",
            "gcs_path": gcs_path,
            "content_type": file.content_type
        }
    except Exception as e:
        print(f"❌ File staging failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to upload file: {e}")

async def get_current_user_from_token(token: str = Query(...)) -> UserInDB:
    """Dependency to authenticate WebSocket connections via a query parameter."""
    credentials_exception = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("user_id")
        if user_id is None:
            raise credentials_exception
        
        user_data = await db.user_collection.find_one({"_id": ObjectId(user_id)})
        if user_data is None:
            raise credentials_exception
            
        # Note: We are skipping session_key check for simplicity in WebSockets
        # You can add it back if needed by passing session_key in the query too
        
        return UserInDB(
            id=str(user_data["_id"]),
            fullName=user_data["fullName"],
            email=user_data.get("email"),
            role=user_data.get("role"),
            profile_picture_url=user_data.get("profile_picture_url")
        )
    except (jwt.PyJWTError, InvalidId):
        raise credentials_exception

@app.websocket("/ws/translate")
async def websocket_translate(
    websocket: WebSocket,
    user: UserInDB = Depends(get_current_user_from_token) # Authenticate via token
):
    """
    Handles the streaming translation workflow over a WebSocket.
    """
    await websocket.accept()
    
    if not gcs_storage_rag_client:
        await websocket.send_json({"type": "error", "message": "Storage service not available."})
        await websocket.close()
        return

    try:
        # 1. Wait for the job request from the client
        job_data = await websocket.receive_json()
        job_type = job_data.get("type")
        if job_type == "realtime_text":
            text_content = job_data.get("content")
            target_languages = job_data.get("target_languages", [])
            source_language = job_data.get("source_language", "auto")

            if not text_content or not target_languages:
                await websocket.send_json({"type": "error", "message": "Missing content or target languages"})
                return

            async for update in run_realtime_text_translation(
                text_content=text_content, 
                source_language=source_language, 
                target_languages=target_languages
            ):
                await websocket.send_json(update)
                if update.get("type") == "error": 
                    break
        else:

            # 2. Prepare arguments for the workflow
            target_languages = job_data.get("target_languages", [])
            output_format = job_data.get("output_format", "pdf")
            source_language = job_data.get("source_language", "auto")
            
            if not target_languages or not output_format:
                raise ValueError("Missing target_languages or output_format.")

            workflow_args = {
                "target_languages": target_languages,
                "output_format": output_format,
                "user_id": user.id,
                "storage_client": gcs_translation_client,
                "bucket_name": gcs_translation_bucket_name,
                "source_language_name": source_language
            }

            if job_type == "start_text_translation":
                workflow_args["text_content"] = job_data.get("content")
            elif job_type == "start_file_translation":
                workflow_args["file_gcs_path"] = job_data.get("gcs_path")
                workflow_args["file_content_type"] = job_data.get("content_type")
            else:
                raise ValueError("Invalid job type specified.")

            # 3. Run the streaming workflow and send updates to the client
            async for update in run_translation_workflow_streaming(**workflow_args):
                await websocket.send_json(update)
                
                # If the job is done (download or error), close the connection
                if update["type"] == "download_ready" or update["type"] == "error":
                    break
                
    except WebSocketDisconnect:
        print(f"Client {user.id} disconnected.")
    except Exception as e:
        print(f"❌ WebSocket Error: {e}")
        await websocket.send_json({"type": "error", "message": f"An error occurred: {e}"})
    finally:
        await websocket.close()


#Quiz Generator API Routes

@app.post("/api/quizzes/{quiz_id}/upload-source", response_model=FileUploadResponse)
async def upload_quiz_source_file(
    quiz_id: str,
    file: UploadFile = File(...),
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Accepts a source file for a quiz, uploads it to GCS, stores the path,
    extracts its content, and ingests it for RAG.
    """
    if not gcs_quiz_source_docs_client:
        raise HTTPException(status_code=503, detail="Quiz source file storage client not initialized.")

    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # Security Check: Verify the quiz belongs to the current user and is a draft
    draft_quiz = await db.quizzes_collection.find_one({
        "_id": quiz_obj_id,
        "user_id": ObjectId(current_user.id),
        "status": "draft"
    })
    if not draft_quiz:
        raise HTTPException(status_code=404, detail="Draft quiz not found or access denied.")

    try:
        # 1. Upload file to GCS
        bucket = gcs_quiz_source_docs_client.bucket(gcs_quiz_source_docs_bucket_name)
        blob_name = f"quiz_source_docs/{current_user.id}/{quiz_id}/{uuid.uuid4()}_{file.filename}"
        blob = bucket.blob(blob_name)

        content_bytes = await file.read()
        blob.upload_from_string(content_bytes, content_type=file.content_type)
        print(f"✅ File uploaded to GCS at path: {blob_name}")

        # blob.make_public()
        print(f"✅ File made public at URL: {blob.public_url}")
        # 2. Update quiz document with GCS path
        await db.quizzes_collection.update_one(
            {"_id": quiz_obj_id},
            {"$set": {"source_file_gcs_path": blob.public_url}}
        )

        # 3. Extract text content for RAG (same logic as old endpoint)
        content = ""
        file_extension = os.path.splitext(file.filename)[1].lower()
        
        with tempfile.NamedTemporaryFile(delete=False, suffix=file_extension) as temp_file:
            temp_file.write(content_bytes) # Use the bytes we already read
            temp_file_path = temp_file.name

        try:
            if file_extension in [".pdf"]:
                content = await extract_text(temp_file_path, "pdf")
            elif file_extension in [".png", ".jpg", ".jpeg", ".webp"]:
                content = await extract_text(temp_file_path, "image")
            elif file_extension in [".mp4", ".mov", ".avi", ".mkv", ".webm"]:
                content = await extract_text(temp_file_path, "video")
            elif file_extension in [".pptx"]:
                content = await extract_text(temp_file_path, "ppt")
            else:
                raise HTTPException(status_code=400, detail=f"Unsupported file type: {file_extension}")
        finally:
            os.unlink(temp_file_path)

        if not content or not content.strip():
            raise HTTPException(status_code=400, detail="No content could be extracted from the file.")

        # 4. Ingest content into vector store
        content_id = await ingest_content_to_mongo(content)

        return {"message": "File processed and ingested successfully.", "content_id": content_id}
        
    except Exception as e:
        print(f"❌ Quiz source file processing failed: {e}")
        raise HTTPException(status_code=500, detail=f"File processing failed: {str(e)}")


@app.get("/api/quiz/{quiz_id}/source-document")
async def get_quiz_source_document_url(
    quiz_id: str,
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Provides a temporary, secure URL to download the source document for a quiz.
    Protected endpoint: Only the quiz creator can access this.
    """
    if not gcs_quiz_source_docs_client:
        raise HTTPException(status_code=503, detail="Quiz source file storage client not initialized.")

    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # Fetch the quiz and perform a security check
    quiz_doc = await db.quizzes_collection.find_one({"_id": quiz_obj_id})
    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    

    public_url = quiz_doc.get("source_file_gcs_path")
    if not public_url:
        return JSONResponse(content={"viewType": "none", "fileName": "Text Input"})

    # --- NEW LOGIC TO DETERMINE VIEW TYPE ---
    file_extension = os.path.splitext(public_url)[1].lower()
    file_name = os.path.basename(public_url)

    # 1. Handle PowerPoint Files
    try:
        if file_extension in ['.pptx', '.ppt']:
            encoded_url = quote(public_url, safe='')
            view_url = f"https://view.officeapps.live.com/op/embed.aspx?src={encoded_url}"
            return {
                "viewUrl": view_url,
                "viewType": "microsoft",
                "fileName": file_name
            }

        # 2. Handle PDF Files
        if file_extension == '.pdf':
            return {
                "viewUrl": public_url,
                "viewType": "pdf",
                "fileName": file_name
            }

        # 3. Handle Image Files
        if file_extension in ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg']:
            return {
                "viewUrl": public_url,
                "viewType": "image",
                "fileName": file_name
            }

        # 4. Handle Video Files
        if file_extension in ['.mp4', '.webm', '.ogg']:
            return {
                "viewUrl": public_url,
                "viewType": "video",
                "fileName": file_name
            }

        # 5. Fallback for other file types (e.g., .docx)
        # You can also add a "google" viewer type for other docs if you want
        return {
            "viewUrl": public_url,
            "viewType": "download", # A fallback type
            "fileName": file_name
        }

    except Exception as e:
        print(f"❌ Error generating signed URL: {e}")
        raise HTTPException(status_code=500, detail="Could not generate download link for the document.")


@app.get("/api/quiz/{quiz_id}")
async def get_quiz_by_id(quiz_id: str,  current_user: UserInDB = Depends(get_current_user)):
    """
    Fetches a specific quiz from the database by its ID.
    This endpoint is public to allow for quiz sharing.
    """ 
    try:
        obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    quiz_doc = await db.quizzes_collection.find_one({"_id": obj_id})

    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    # Prepare the response in the format the frontend expects
    response_data = {
        "quizId": str(quiz_doc["_id"]),
        "quizName": quiz_doc.get("quizName", "Quiz"),
        "questions": quiz_doc["quiz_data"].get("questions", []),
        "questionTimer": quiz_doc.get("questionTimer", 10)
    }
    
    return response_data


@app.post("/api/quizzes/draft")
async def create_draft_quiz(
    quizName: QuizMetadataPayload,
    current_user: UserInDB = Depends(get_current_user),
):
    
    
    quiz_document = {
        "user_id": ObjectId(current_user.id),
        "created_at": datetime.utcnow(),
        "quizName": quizName.quizName,
        "status": "draft",
        "quiz_data": None,
        "source_file_gcs_path": None
    }
    result = await db.quizzes_collection.insert_one(quiz_document)
    return {"quizId": str(result.inserted_id)}


@app.post("/api/quizzes/{quiz_id}/generate")
async def generate_quiz_content(
    quiz_id: str,
    payload_str: str = Form(..., description="The JSON payload for the quiz as a string."),
    current_user: UserInDB = Depends(get_current_user),
    signature_file: Optional[UploadFile] = File(None), # 👈 Accept signature
    logo_file: Optional[UploadFile] = File(None)
):  
    """
    Generates quiz content and updates the existing draft quiz document.
    """
    # highlight-start
    # --- ADD THIS DEBUGGING BLOCK ---
    print("--- RAW PAYLOAD RECEIVED ---")
    print(payload_str)
    print("--------------------------")
    # --- END DEBUGGING BLOCK ---
    payload = None
    try:
        obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")
    
    payload = QuizPayload(**json.loads(payload_str))
    print(payload)

    # Find the draft quiz to ensure it exists and belongs to the user
    draft_quiz = await db.quizzes_collection.find_one({
        "_id": obj_id,
        "user_id": ObjectId(current_user.id),
        "status": "draft"
    })
    if not draft_quiz:
        raise HTTPException(status_code=404, detail="Draft quiz not found or has already been generated.")
    signature_gcs_url = None
    logo_gcs_url = None
    if signature_file and gcs_quiz_source_docs_client:
        try:
            bucket = gcs_quiz_source_docs_client.bucket(gcs_quiz_source_docs_bucket_name)
            blob_name = f"quiz_assets/{quiz_id}/signature_{uuid.uuid4()}.png"
            blob = bucket.blob(blob_name)
            content = await signature_file.read()
            blob.upload_from_string(content, content_type=signature_file.content_type)
            
            signature_gcs_url = blob.public_url
            print(f"✅ Signature uploaded to {signature_gcs_url}")
        except Exception as e:
            print(f"⚠️ Failed to upload signature: {e}")

    if logo_file and gcs_quiz_source_docs_client:
        try:
            bucket = gcs_quiz_source_docs_client.bucket(gcs_quiz_source_docs_bucket_name)
            blob_name = f"quiz_assets/{quiz_id}/logo_{uuid.uuid4()}_{logo_file.filename}"
            blob = bucket.blob(blob_name)
            content = await logo_file.read()
            blob.upload_from_string(content, content_type=logo_file.content_type)
           
            logo_gcs_url = blob.public_url
            print(f"✅ Logo uploaded to {logo_gcs_url}")
        except Exception as e:
            print(f"⚠️ Failed to upload logo: {e}")
    try:
        # Generate the quiz questions using the AI service
        final_quiz = await generate_quiz_with_rag(
            content_id=payload.content_id,
            question_count=payload.questions,
            question_types=payload.question_types,
            language=payload.language,
            tone=payload.tone,
            difficulty=payload.difficulty,
            
        )

        if not final_quiz or not final_quiz.get("questions"):
            raise HTTPException(status_code=500, detail="Failed to generate valid quiz content.")

        # Update the draft document with the generated content
        await db.quizzes_collection.update_one(
            {"_id": obj_id},
            {
                "$set": {
                    "quiz_data": final_quiz,
                    "status": "complete",
                    "questionTimer": payload.questionTimer,
                    "certificateOptions":payload.certificateOptions,
                    "passingPercentage": payload.passingPercentage,
                    "certificateName": payload.certificateName,
                    "designation": payload.designation,
                    "signature_gcs_url": signature_gcs_url, # 👈 Save URL to DB
                    "logo_gcs_url": logo_gcs_url, # Update the status
                    "updated_at": datetime.utcnow()
                }
            }
        )
        return {"message": "Quiz generated successfully and data stored."}

    except Exception as e:
        # If something fails, you might want to clean up or mark the quiz as failed
        print(f"❌ Quiz generation failed for ID {quiz_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Quiz generation failed: {e}")
    finally:
        # Clean up the temporary ingested content
        await delete_content_by_request_id(payload.content_id)

@app.patch("/api/quiz/{quiz_id}/edit")
async def edit_quiz_questions(
    quiz_id: str,
    edit_payload: QuizEditRequest,
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Allows the creator to add, remove, or edit questions and answers in a quiz.
    This endpoint replaces the existing list of questions with the new list provided.
    """
    try:
        obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # 1. Fetch the quiz and ensure ownership
    quiz_doc = await db.quizzes_collection.find_one({
        "_id": obj_id,
        "user_id": ObjectId(current_user.id)
    })

    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Quiz not found or you do not have permission to edit it.")

    # Optional: Prevent editing if the quiz has already been taken by others
    # Remove this check if you want to allow editing even after attempts exist
    existing_attempts = await db.quiz_attempts_collection.count_documents({"quiz_id": obj_id})
    if existing_attempts > 0:
         # You might want to return a warning instead of an error, or strictly forbid it.
         # For now, we print a warning but allow it, or you can raise HTTPException.
         print(f"⚠️ Warning: User {current_user.id} is editing quiz {quiz_id} which has {existing_attempts} attempts.")

    # 2. Prepare the update data
    # We need to convert Pydantic models to a list of dicts
    new_questions=[]
    for q in edit_payload.questions:
        q_data = q.model_dump()
        if q_data['id'] in ["new", "temp", ""] or q_data['id'].startswith("new_"):
            q_data['id'] = str(uuid.uuid4())
        new_questions.append(q_data)
    
    # Calculate new total questions for metadata
    new_total_questions = len(new_questions)

    update_fields = {
        "quiz_data.questions": new_questions,
        "quiz_data.metadata.totalQuestions": new_total_questions,
        "updated_at": datetime.utcnow()
    }

    # If the user updated the timer, update it in the root document
    if edit_payload.questionTimer is not None:
        update_fields["questionTimer"] = edit_payload.questionTimer

    # 3. Perform the update in MongoDB
    result = await db.quizzes_collection.update_one(
        {"_id": obj_id},
        {"$set": update_fields}
    )

    if result.modified_count == 0 and result.matched_count == 0:
        raise HTTPException(status_code=500, detail="Failed to update quiz.")

    return {
        "message": "Quiz updated successfully.",
        "totalQuestions": new_total_questions
    }


@app.get("/api/user/quizzes")
async def get_user_quizzes(current_user: UserInDB = Depends(get_current_user)):
    """
    Fetches a list of all quizzes created by the logged-in user for the dashboard.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
    
    try:
        # Find all quizzes for the current user where the status is 'complete'
        now = datetime.utcnow()
        new_threshold = timedelta(hours=QUIZ_NEW_THRESHOLD_HOURS)

        quizzes_cursor = db.quizzes_collection.find(
            {
                "user_id": ObjectId(current_user.id),
                "status": "complete" # Only show completed quizzes
            },
            # Projection: only return the fields we need for the dashboard
            {"_id": 1,"created_at": 1,"quizName" : 1} 
        ).sort("created_at", -1) # Sort by most recent

        quizzes_list = []
        async for quiz in quizzes_cursor:
            is_new = (now - quiz["created_at"]) < new_threshold

            quizzes_list.append({
                "id": str(quiz["_id"]),
                "quizName" : quiz.get("quizName"),
                "created_at": quiz["created_at"],
                "isNew": is_new
            })
            
        return quizzes_list
    except Exception as e:
        print(f"❌ Error fetching user quizzes: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve quizzes.")

@app.post("/api/quiz/{quiz_id}/submit")
async def submit_quiz(
    quiz_id: str,
    payload: QuizSubmissionPayload,
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Endpoint for a user to submit their quiz attempt.
    The backend calculates the score to ensure data integrity.
    """
    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # Fetch the quiz to get the correct answers
    quiz_doc = await db.quizzes_collection.find_one({"_id": quiz_obj_id})
    if not quiz_doc or not quiz_doc.get("quiz_data"):
        raise HTTPException(status_code=404, detail="Quiz not found or has no questions.")

    # --- Score Calculation Logic ---
    score = 0
    attempted_count = 0
    questions_map = {q['id']+'-'+str(i): q for i, q in enumerate(quiz_doc["quiz_data"]["questions"])}
    
    detailed_answers = []

    for attempt in payload.answers:
        # question_id_part = attempt.uniqueId.split('-')[0]
        if attempt.userAnswer is not None and (isinstance(attempt.userAnswer, list) and len(attempt.userAnswer) > 0 or isinstance(attempt.userAnswer, str) and attempt.userAnswer):
            attempted_count += 1
        
        question = questions_map.get(attempt.uniqueId)
        if question:
            is_correct = False
            correct_answer = question.get("correctAnswer")
            user_answer = attempt.userAnswer

            if question['type'] == 'checkboxes':
                # Sort both lists to ensure comparison is accurate regardless of order
                is_correct = sorted(user_answer or []) == sorted(correct_answer or [])
            else:
                is_correct = user_answer == correct_answer
            
            if is_correct:
                score += 1
            
            detailed_answers.append({
                "question": question.get("question"),
                "options": question.get("options"),
                "userAnswer": user_answer,
                "correctAnswer": correct_answer,
                "isCorrect": is_correct
            })


    total_questions = len(quiz_doc["quiz_data"]["questions"])
    unattempted_count = total_questions - attempted_count

    # --- Store the attempt in the database ---
    attempt_document = {
        "quiz_id": quiz_obj_id,
        "taker_id": ObjectId(current_user.id),
        "taker_fullName": current_user.fullName,
        "taker_profile_picture": current_user.profile_picture_url,
        "taker_email": current_user.email,
        "certificateOptions": quiz_doc.get("certificateOptions"),
        "submitted_at": datetime.utcnow(),
        "score": score,
        "total_questions": total_questions,
        "attempted_questions": attempted_count,
        "unattempted_questions": unattempted_count,
        "answers": detailed_answers
    }
    
    result = await db.quiz_attempts_collection.insert_one(attempt_document)
    
    return {
        "message": "Quiz submitted successfully!",
        "score": score,
        "totalQuestions": total_questions,
        "attemptId": str(result.inserted_id)
    }


@app.get("/api/quiz/{quiz_id}/analytics")
async def get_quiz_analytics(quiz_id: str, current_user: UserInDB = Depends(get_current_user)):
    """
    Fetches all attempts for a specific quiz.
    Protected endpoint: Only the quiz creator can view analytics.
    """
    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # Security Check: Ensure the current user is the creator of the quiz
    quiz_doc = await db.quizzes_collection.find_one({"_id": quiz_obj_id})
    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Quiz not found.")
    if str(quiz_doc.get("user_id")) != current_user.id:
        raise HTTPException(status_code=403, detail="You are not authorized to view analytics for this quiz.")

    # Fetch all attempts for this quiz
    attempts_cursor = db.quiz_attempts_collection.find(
        {"quiz_id": quiz_obj_id},
        {"answers": 0} # Exclude the detailed answers array for a summary view
    ).sort("submitted_at", -1)
    
    analytics_data = []
    async for attempt in attempts_cursor:
        analytics_data.append({
            "attemptId": str(attempt["_id"]),
            "takerName": attempt.get("taker_fullName", "Unknown"),
            "takerEmail": attempt.get("taker_email", "Unknown"),
            "takerProfilePicture": attempt.get("taker_profile_picture"),
            "score": attempt.get("score"),
            "totalQuestions": attempt.get("total_questions"),
            "attempted": attempt.get("attempted_questions"),
            "notAttempted": attempt.get("unattempted_questions"),
            "submittedAt": attempt.get("submitted_at")
        })
        
    return analytics_data

@app.get("/api/quiz/{quiz_id}/my-attempt")
async def check_user_quiz_attempt(quiz_id: str, current_user: UserInDB = Depends(get_current_user)):
    """
    Checks if the current authenticated user has already submitted an attempt for a specific quiz.
    If an attempt exists, it returns the ID of their most recent one.
    """
    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # Find the most recent attempt by this user for this quiz by sorting by the submission date
    most_recent_attempt = await db.quiz_attempts_collection.find_one(
        {"quiz_id": quiz_obj_id, "taker_id": ObjectId(current_user.id)},
        sort=[("submitted_at", -1)]
    )

    if most_recent_attempt:
        # If an attempt is found, return its ID
        return {"attemptId": str(most_recent_attempt["_id"])}
    else:
        # If no attempt is found, return null
        return {"attemptId": None}


@app.get("/api/quiz/attempt/{attempt_id}")
async def get_quiz_attempt_report(attempt_id: str, current_user: UserInDB = Depends(get_current_user)):
    """
    Fetches the detailed report for a single quiz attempt.
    Access is granted to the user who took the quiz OR the user who created the quiz.
    """
    try:
        attempt_obj_id = ObjectId(attempt_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid attempt ID format.")

    attempt_doc = await db.quiz_attempts_collection.find_one({"_id": attempt_obj_id})
    if not attempt_doc:
        raise HTTPException(status_code=404, detail="Quiz attempt not found.")

    # --- UPDATED Security Check ---
    is_taker = str(attempt_doc.get("taker_id")) == current_user.id
    is_creator = False

    # If the current user is not the one who took the quiz, check if they are the creator.
    quiz_doc = await db.quizzes_collection.find_one({"_id": attempt_doc["quiz_id"]})
    if not is_taker:
        
        if quiz_doc and str(quiz_doc.get("user_id")) == current_user.id:
            is_creator = True

    # If the user is neither the taker nor the creator, deny access.
    if not is_taker and not is_creator:
        raise HTTPException(status_code=403, detail="You are not authorized to view this report.")

    # If authorized, serialize and return the document
    report = {
        "attemptId": str(attempt_doc["_id"]),
        "quizId": str(attempt_doc["quiz_id"]),
        "score": attempt_doc.get("score"),
        "certificateOptions": quiz_doc.get("certificateOptions"),
        "totalQuestions": attempt_doc.get("total_questions"),
        "submittedAt": attempt_doc.get("submitted_at"),
        "answers": attempt_doc.get("answers", []),
        "takerName": attempt_doc.get("taker_fullName")
    }
    return report


@app.delete("/api/quiz/{quiz_id}")
async def delete_quiz(quiz_id: str, current_user: UserInDB = Depends(get_current_user)):
    """
    Deletes a quiz, all of its associated attempts, AND its source file from GCS.
    Protected endpoint: Only the quiz creator can perform this action.
    """
    # ... (no changes to the initial ID validation and quiz fetching)
    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    quiz_doc = await db.quizzes_collection.find_one({"_id": quiz_obj_id})
    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    if str(quiz_doc.get("user_id")) != current_user.id:
        raise HTTPException(status_code=403, detail="You are not authorized to delete this quiz.")

    try:
        # --- NEW: Delete source file from GCS if it exists ---
        gcs_path = quiz_doc.get("source_file_gcs_path")
        if gcs_path and gcs_quiz_source_docs_client:
            try:
                print(f"Attempting to delete GCS source file: {gcs_path}")
                bucket = gcs_quiz_source_docs_client.bucket(gcs_quiz_source_docs_bucket_name)
                blob = bucket.blob(gcs_path)
                if blob.exists():
                    blob.delete()
                    print(f"✅ Successfully deleted GCS source file.")
                else:
                    print(f"⚠️ Source file not found in GCS at path {gcs_path}, skipping deletion.")
            except Exception as e:
                # Log the error but don't stop the rest of the deletion process
                print(f"❌ Error deleting source file from GCS, but continuing deletion process. Error: {e}")
        # --- END NEW ---

        # 1. Delete all associated attempts for this quiz
        await db.quiz_attempts_collection.delete_many({"quiz_id": quiz_obj_id})

        # 2. Delete the main quiz document itself
        await db.quizzes_collection.delete_one({"_id": quiz_obj_id})

        return {"message": "Quiz and all associated data have been deleted successfully."}

    except Exception as e:
        print(f"❌ Error during quiz deletion: {e}")
        raise HTTPException(status_code=500, detail="An error occurred while deleting the quiz.")

@app.get("/api/dashboard/quiz-stats")
async def get_dashboard_quiz_stats(current_user: UserInDB = Depends(get_current_user)):
    """
    Calculates and returns statistics (average score, participant count) 
    for all quizzes created by the current user.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")

    try:
        # Step 1: Find all quizzes created by the current user
        user_quizzes_cursor = db.quizzes_collection.find(
            {"user_id": ObjectId(current_user.id)},
            {"_id": 1}  # We only need the IDs for the next stage
        )
        user_quiz_ids = [doc["_id"] async for doc in user_quizzes_cursor]

        if not user_quiz_ids:
            return []  # Return an empty list if the user has no quizzes

        # Step 2: Build the aggregation pipeline to calculate stats from attempts
        pipeline = [
            {
                # Filter attempts to only include those for the user's quizzes
                "$match": {
                    "quiz_id": {"$in": user_quiz_ids}
                }
            },
            {
                # Group by quiz to calculate stats
                "$group": {
                    "_id": "$quiz_id",
                    "averageScore": {"$avg": "$score"},
                    "participantCount": {"$sum": 1}
                }
            },
            {
                # Join with the quizzes collection to get quiz names
                "$lookup": {
                    "from": "quizzes",
                    "localField": "_id",
                    "foreignField": "_id",
                    "as": "quizDetails"
                }
            },
            {
                # Deconstruct the quizDetails array
                "$unwind": "$quizDetails"
            },
            {
                # Format the final output
                "$project": {
                    "_id": 0,
                    "quizId": "$_id",
                    "quizName": "$quizDetails.quizName",
                    "averageScore": {"$round": ["$averageScore", 2]}, # Round to 2 decimal places
                    "participantCount": "$participantCount"
                }
            }
        ]
        
        # Execute the pipeline
        stats = await db.quiz_attempts_collection.aggregate(pipeline).to_list(length=None)
        
        # Manually convert ObjectId to string for JSON serialization
        for stat in stats:
            stat["quizId"] = str(stat["quizId"])

        return stats

    except Exception as e:
        print(f"❌ Error fetching dashboard quiz stats: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve quiz statistics.")


@app.get("/api/quiz/{quiz_id}/export")
async def export_quiz(
    quiz_id: str,
    format: Literal["pdf", "excel"], # Use Literal for automatic validation
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Exports a quiz in the specified format (PDF or Excel).
    The exported file includes a separate answer key section.
    Protected endpoint: Only the quiz creator can export it.
    """
    try:
        quiz_obj_id = ObjectId(quiz_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID format.")

    # Fetch the quiz and perform a security check to ensure the current user is the creator
    quiz_doc = await db.quizzes_collection.find_one({"_id": quiz_obj_id})
    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    if str(quiz_doc.get("user_id")) != current_user.id:
        raise HTTPException(status_code=403, detail="You are not authorized to export this quiz.")

    if not quiz_doc.get("quiz_data"):
        raise HTTPException(status_code=404, detail="Quiz has no content to export.")
    
    # Sanitize the quiz name to use in the filename
    quiz_name = quiz_doc.get("quizName", "quiz").replace(" ", "_")

    if format == "pdf":
        try:
            # Generate the PDF file in memory
            pdf_bytes = generate_pdf(quiz_doc["quiz_data"])
            return StreamingResponse(
                io.BytesIO(pdf_bytes),
                media_type="application/pdf",
                headers={"Content-Disposition": f"attachment; filename={quiz_name}.pdf"}
            )
        except Exception as e:
            print(f"❌ Error generating PDF: {e}")
            raise HTTPException(status_code=500, detail="Failed to generate PDF file.")

    elif format == "excel":
        try:
            # Generate the Excel file in memory
            excel_bytes = generate_excel(quiz_doc["quiz_data"])
            return StreamingResponse(
                io.BytesIO(excel_bytes),
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": f"attachment; filename={quiz_name}.xlsx"}
            )
        except Exception as e:
            print(f"❌ Error generating Excel: {e}")
            raise HTTPException(status_code=500, detail="Failed to generate Excel file.")

@app.post("/api/quiz/attempt/{attempt_id}/certificate")
async def get_quiz_certificate(
    attempt_id: str,
    current_user: UserInDB = Depends(get_current_user),
):
    """
    Generates a PDF certificate, now with a QR code stored permanently in GCS.
    """
    # ... (Initial checks for attempt_id, attempt_doc, quiz_doc, and passing score remain the same)
    try:
        attempt_obj_id = ObjectId(attempt_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid attempt ID format.")

    attempt_doc = await db.quiz_attempts_collection.find_one({"_id": attempt_obj_id})
    # if not attempt_doc or str(attempt_doc.get("taker_id")) != current_user.id:
    #     raise HTTPException(status_code=403, detail="Certificate not found or access denied.")

    quiz_doc = await db.quizzes_collection.find_one({"_id": attempt_doc["quiz_id"]})
    if not quiz_doc:
        raise HTTPException(status_code=404, detail="Parent quiz not found.")

    passing_score_percentage = quiz_doc.get("passingPercentage", 70)
    user_score = (attempt_doc.get("score") / attempt_doc.get("total_questions")) * 100
    if user_score < passing_score_percentage:
        raise HTTPException(
            status_code=403,
            detail=f"A certificate is only available for scores of {passing_score_percentage}% or higher."
        )

    # --- UPDATED QR CODE & ASSET LOGIC ---
    temp_dir = tempfile.mkdtemp()
    signature_temp_path = None
    logo_temp_path = None
    qr_code_gcs_url = None

    try:
        # 1. Generate QR code and upload to GCS
        frontend_url = os.getenv("FRONTEND_URL_LINK", "http://localhost:3000")
        verification_url = f"{frontend_url}/verify-certificate/{attempt_id}"

        # Generate QR code into an in-memory bytes buffer
        qr_img = qrcode.make(verification_url)
        buffer = io.BytesIO()
        qr_img.save(buffer, format="PNG")
        buffer.seek(0) # Rewind the buffer to the beginning

        # Upload the buffer to GCS
        if gcs_quiz_source_docs_client:
            bucket = gcs_quiz_source_docs_client.bucket(gcs_quiz_source_docs_bucket_name)
            quiz_id_str = str(attempt_doc['quiz_id'])
            blob_name = f"quiz_assets/{quiz_id_str}/qrcodes/{attempt_id}.png"
            blob = bucket.blob(blob_name)
            
            blob.upload_from_file(buffer, content_type="image/png")
            # blob.make_public()
            qr_code_gcs_url = blob.public_url
            print(f"✅ QR Code uploaded to GCS: {qr_code_gcs_url}")
            
            # 2. Save the GCS URL to the quiz_attempts collection for record-keeping
            await db.quiz_attempts_collection.update_one(
                {"_id": attempt_obj_id},
                {"$set": {"verification_qr_url": qr_code_gcs_url}}
            )

        # --- Existing logic for downloading signature and logo to temp files ---
        signature_url = quiz_doc.get("signature_gcs_url")
        logo_url = quiz_doc.get("logo_gcs_url")

        async with httpx.AsyncClient() as client:
            if signature_url:
                response = await client.get(signature_url)
                if response.status_code == 200:
                    signature_temp_path = os.path.join(temp_dir, "signature.png")
                    with open(signature_temp_path, "wb") as f:
                        f.write(response.content)
            
            if logo_url:
                response = await client.get(logo_url)
                if response.status_code == 200:
                    logo_temp_path = os.path.join(temp_dir, "logo.png")
                    with open(logo_temp_path, "wb") as f:
                        f.write(response.content)
        
        # 3. Pass all asset paths/URLs to the PDF generator
        quiz_name = quiz_doc.get("quizName", "Unnamed Quiz")
        completion_date = attempt_doc.get("submitted_at").strftime("%B %d, %Y")
        certificate_name = quiz_doc.get("certificateName", "Unnamed")
        designation = quiz_doc.get("designation", "NA")

        pdf_bytes = generate_certificate_with_weasyprint(
            taker_name=attempt_doc.get("taker_fullName"),
            certificate_name=certificate_name,
            designation=designation,
            quiz_name=quiz_name,
            completion_date=completion_date,
            signature_path=signature_temp_path,
            logo_path=logo_temp_path,
            qr_code_url=qr_code_gcs_url, # Pass the public GCS URL
            certificate_id=attempt_id
        )

        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=Certificate_{current_user.fullName}.pdf"}
        )
    finally:
        # Clean up the temporary directory (used for signature/logo)
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir)
            print(f"🧹 Cleaned up temporary directory: {temp_dir}")

@app.get("/api/verify-certificate/{attempt_id}")
async def verify_certificate(attempt_id: str):
    """
    Public endpoint to verify a certificate's authenticity using its attempt ID.
    """
    try:
        attempt_obj_id = ObjectId(attempt_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Certificate not found or invalid ID.")

    pipeline = [
        # Stage 1: Match the specific attempt
        {
            "$match": {"_id": attempt_obj_id}
        },
        # Stage 2: Join with the quizzes collection to get quiz details
        {
            "$lookup": {
                "from": "quizzes",
                "localField": "quiz_id",
                "foreignField": "_id",
                "as": "quizDetails"
            }
        },
        # Stage 3: Deconstruct the quizDetails array (there should only be one)
        {
            "$unwind": "$quizDetails"
        },
        # Stage 4: Join with the users collection to get the quiz creator's name
        {
            "$lookup": {
                "from": "users",
                "localField": "quizDetails.user_id",
                "foreignField": "_id",
                "as": "creatorDetails"
            }
        },
        # Stage 5: Deconstruct the creatorDetails array
        {
            "$unwind": "$creatorDetails"
        },
        # Stage 6: Project the final, clean output
        {
            "$project": {
                "_id": 0,
                "takerName": "$taker_fullName",
                "quizName": "$quizDetails.quizName",
                "completionDate": "$submitted_at",
                "score": "$score",
                "totalQuestions": "$total_questions",
                "issuedBy": "$creatorDetails.fullName",
                "certificateId": {"$toString": "$_id"},
            }
        }
    ]

    verification_data = await db.quiz_attempts_collection.aggregate(pipeline).to_list(length=1)

    if not verification_data:
        raise HTTPException(status_code=404, detail="Certificate not found or invalid ID.")

    return verification_data[0]


@app.get("/api/user/quizzes/participated")
async def get_participated_quizzes(current_user: UserInDB = Depends(get_current_user)):
    """
    Fetches a list of all quizzes the logged-in user has participated in.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")

    try:
        pipeline = [
            # Stage 1: Match attempts for the current user
            {
                "$match": {"taker_id": ObjectId(current_user.id)}
            },
            # Stage 2: Join with the quizzes collection to get quiz details
            {
                "$lookup": {
                    "from": "quizzes",
                    "localField": "quiz_id",
                    "foreignField": "_id",
                    "as": "quizDetails"
                }
            },
            # Stage 3: Deconstruct the quizDetails array
            {
                "$unwind": "$quizDetails"
            },
            # Stage 4: Join with the users collection to get creator's name
            {
                "$lookup": {
                    "from": "users",
                    "localField": "quizDetails.user_id",
                    "foreignField": "_id",
                    "as": "creatorDetails"
                }
            },
            # Stage 5: Deconstruct the creatorDetails array
            {
                "$unwind": "$creatorDetails"
            },
            # Stage 6: Format the final output
            {
                "$project": {
                    "_id": 0,
                    "attemptId": {"$toString": "$_id"},
                    "quizId": {"$toString": "$quizDetails._id"},
                    "quizName": "$quizDetails.quizName",
                    "score": "$score",
                    "totalQuestions": "$total_questions",
                    "createdBy": "$creatorDetails.fullName",
                    "submittedAt": "$submitted_at"
                }
            },
            # Stage 7: Sort by most recent submission
            {
                "$sort": {"submittedAt": -1}
            }
        ]

        participated_quizzes = await db.quiz_attempts_collection.aggregate(pipeline).to_list(length=None)
        
        return participated_quizzes
    except Exception as e:
        print(f"❌ Error fetching participated quizzes: {e}")
        raise HTTPException(status_code=500, detail="Could not retrieve participated quizzes.")


# Grammar Check Endpoints

@app.websocket("/ws/grammar")
async def grammar_websocket(
    websocket: WebSocket,
    user: UserInDB = Depends(get_current_user_from_token) 
):
    await websocket.accept()
    print("✅ Client connected to Grammar WebSocket.")
    
    
    try:
        while True:
            # 1. Receive the structured JSON payload from the frontend
            try:
                payload = await websocket.receive_json()
            except json.JSONDecodeError:
                await websocket.send_json({"error": "Invalid JSON format."})
                continue

            # 2. Extract the new structured data
            document_id = payload.get("document_id", "temp_doc")
            audience = payload.get("audience", "General")
            tone = payload.get("tone", "Neutral")
            paragraphs = payload.get("paragraphs", [])

            # Basic Validation
            if not isinstance(paragraphs, list):
                await websocket.send_json({
                    "status": "error", 
                    "message": "The 'paragraphs' field must be an array of objects."
                })
                continue

            # Pass the structured array exactly as the frontend sent it
            async for result in analyze_grammar_stream(
                document_id=document_id,
                paragraphs=paragraphs,
                audience=audience,
                tone=tone
            ):
                await websocket.send_json(result)

    except WebSocketDisconnect:
        print("🔌 Client disconnected from Grammar WebSocket.")
    except Exception as e:
        import traceback
        print(f"❌ WebSocket Grammar Error: {traceback.format_exc()}")
        try:
            await websocket.send_json({"status": "error", "message": "An internal error occurred."})
        except:
            pass # Socket might already be closed


@app.post("/api/grammar-documents", response_model=DocumentResponse)
async def create_document(doc_data: DocumentCreate, current_user: UserInDB = Depends(get_current_user)):
    """Creates a new empty document for the user."""
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
        
    now = datetime.utcnow()
    doc_dict = {
        "user_id": ObjectId(current_user.id),
        "title": doc_data.title,
        "content": doc_data.content,
        "grammar_state": doc_data.grammar_state or {"locked_ids": [], "previous_texts": []}, 
        "created_at": now,
        "updated_at": now
    }
    
    result = await db.grammar_documents_collection.insert_one(doc_dict)
    
    return DocumentResponse(
        id=str(result.inserted_id),
        title=doc_dict["title"],
        content=doc_dict["content"],
        grammar_state=doc_dict["grammar_state"],
        grammar_suggestions=[],
        created_at=doc_dict["created_at"],
        updated_at=doc_dict["updated_at"]
    )

@app.get("/api/grammar-documents/{document_id}", response_model=DocumentResponse)
async def get_single_document(document_id: str, current_user: UserInDB = Depends(get_current_user)):
    """
    Fetches a single grammar document by its ID.
    Used when a user opens a specific document from the dashboard.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
        
    try:
        doc_oid = ObjectId(document_id)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid Document ID format.")
        
    # Fetch the document and ensure it belongs to the logged-in user
    doc = await db.grammar_documents_collection.find_one({
        "_id": doc_oid, 
        "user_id": ObjectId(current_user.id)
    })
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found or you do not have permission to view it.")
        
    return DocumentResponse(
        id=str(doc["_id"]),
        title=doc.get("title", "Untitled"),
        content=doc.get("content", ""),
        grammar_state=doc.get("grammar_state", {"locked_ids": [], "previous_texts": []}), 
        grammar_suggestions=doc.get("grammar_suggestions", []),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"]
    )

@app.get("/api/grammar-documents", response_model=List[DocumentResponse])
async def get_user_documents(current_user: UserInDB = Depends(get_current_user)):
    """Fetches all documents for the dashboard, sorted by newest first."""
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
        
    cursor = db.grammar_documents_collection.find(
        {"user_id": ObjectId(current_user.id)},
        {"content": 0} 
    ).sort("updated_at", -1)
    
    documents = []
    async for doc in cursor:
        documents.append(DocumentResponse(
            id=str(doc["_id"]),
            title=doc.get("title", "Untitled"),
            content="",
            grammar_state=doc.get("grammar_state", {"locked_ids": [], "previous_texts": []}),
            grammar_suggestions=doc.get("grammar_suggestions", []),
            created_at=doc["created_at"],
            updated_at=doc["updated_at"]
        ))
    return documents

@app.put("/api/grammar-documents/{document_id}", response_model=DocumentResponse)
async def update_document(document_id: str, doc_data: DocumentUpdate, current_user: UserInDB = Depends(get_current_user)):
    """Updates the document title or auto-saves the text content."""
    try:
        doc_oid = ObjectId(document_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid Document ID format.")
        
    update_fields = {k: v for k, v in doc_data.model_dump().items() if v is not None}
    update_fields["updated_at"] = datetime.utcnow()
    
    result = await db.grammar_documents_collection.find_one_and_update(
        {"_id": doc_oid, "user_id": ObjectId(current_user.id)},
        {"$set": update_fields},
        return_document=True
    )
    
    if not result:
        raise HTTPException(status_code=404, detail="Document not found.")
        
    return DocumentResponse(
        id=str(result["_id"]),
        title=result["title"],
        content=result["content"],
        grammar_state=result.get("grammar_state", {"locked_ids": [], "previous_texts": []}), 
        grammar_suggestions=result.get("grammar_suggestions", []),
        created_at=result["created_at"], updated_at=result["updated_at"]
    )

@app.delete("/api/documents/{document_id}")
async def delete_document(document_id: str, current_user: UserInDB = Depends(get_current_user)):
    """Deletes the document AND completely wipes its cached grammar suggestions."""
    try:
        doc_oid = ObjectId(document_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid Document ID format.")
        
    # 1. Delete the actual document
    result = await db.grammar_documents_collection.delete_one({"_id": doc_oid, "user_id": ObjectId(current_user.id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Document not found.")
        
    # 2. Delete ALL cached grammar suggestions tied to this document
    await db.grammar_cache_collection.delete_many({"document_id": document_id})
    
    return {"message": "Document and associated grammar cache deleted successfully."}

@app.post("/api/grammar/plagiarism-check", response_model=PlagiarismResponse)
async def check_plagiarism(
    payload: PlagiarismRequest, # <-- Renamed to 'payload'
    request: Request,           # <-- Injected FastAPI Request object
    current_user: UserInDB = Depends(get_current_user) 
):
    """
    Scans text for exact-match plagiarism.
    Aborts immediately if the client disconnects.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
        
    http_client = app.state.http_client
    
    # Start the heavy lifting in an isolated task
    scan_task = asyncio.create_task(run_plagiarism_scan(payload.text, http_client))
    
    # Start the disconnect monitor alongside it
    monitor_task = asyncio.create_task(cancel_on_disconnect(request, scan_task))
    
    try:
        # Wait for the scan to finish
        results = await scan_task
        
        return PlagiarismResponse(
            plagiarism_score=results["plagiarism_score"],
            matched_sources=results["matched_sources"]
        )
        
    except asyncio.CancelledError:
        # This triggers if the user closes the tab and monitor_task fires task.cancel()
        print("🛑 Plagiarism check was aborted successfully.")
        # 499 Client Closed Request is the standard code here
        raise HTTPException(status_code=499, detail="Client disconnected.") 
        
    except Exception as e:
        print(f"❌ Plagiarism Scan Error: {e}")
        raise HTTPException(status_code=500, detail="An error occurred during the scan.")
        
    finally:
        # Always clean up the monitor task when the request finishes normally or errors out
        if not monitor_task.done():
            monitor_task.cancel()

@app.post("/api/grammar/ai-detection", response_model=AIDetectionResponse)
async def check_ai_authorship(
    payload: AIDetectionRequest,
    request: Request,
    current_user: UserInDB = Depends(get_current_user)
):
    """
    Scans text sentence-by-sentence to determine AI authorship.
    """
    http_client = app.state.http_client
    detection_task = asyncio.create_task(run_ai_sentence_detection(payload.text, http_client))
    monitor_task = asyncio.create_task(cancel_on_disconnect(request, detection_task))
    
    try:
        results = await detection_task
        return AIDetectionResponse(
            overall_ai_probability=results["overall_ai_probability"],
            sentences=results["sentences"]
        )
    except asyncio.CancelledError:
        raise HTTPException(status_code=499, detail="Client disconnected.")
    except Exception as e:
        print(f"❌ AI Detection Error: {e}")
        raise HTTPException(status_code=500, detail="An error occurred during AI detection.")
    finally:
        if not monitor_task.done():
            monitor_task.cancel()


# AUDIOBOOK GENERATION ENDPOINTS
@app.post("/api/blogs/audiobooks", response_model=BlogAudiobookResponse)
async def create_blog_audiobook(
    request: BlogAudiobookCreate,
    background_tasks: BackgroundTasks,
    current_user: UserInDB = Depends(get_current_user)
):
    """
    Receives blog text from the frontend, creates a processing record in MongoDB,
    and fires off the background worker to handle the Voicebox TTS generation.
    """
    if not db.db_connected:
        raise HTTPException(status_code=503, detail="Database not connected.")
    
    # We reuse your existing translation bucket for audio files
    if not gcs_translation_client:
        raise HTTPException(status_code=503, detail="GCS Storage client not initialized.")

    now = datetime.utcnow()
    
    # 1. Create a "processing" record in MongoDB
    audiobook_doc = {
        "user_id": ObjectId(current_user.id),
        "title": request.title,
        "content": request.content,
        "status": "processing",
        "assets": [],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    result = await db.audiobooks_collection.insert_one(audiobook_doc)
    blog_id = str(result.inserted_id)

    # 2. Hand the heavy lifting off to the background task (services/audiobook.py)
    # This uses the custom_api_base and custom_api_key already defined in your main.py
    background_tasks.add_task(
        process_blog_to_audiobooks,
        blog_id=blog_id,
        content=request.content,
        user_id=current_user.id,
        gcs_client=gcs_translation_client,
        bucket_name=gcs_translation_bucket_name,
        gpu_server_url=custom_api_base, # 👈 Uses the Cloudflare URL
        gpu_api_key=  custom_api_key    # 👈 Uses your secret key
    )

    # 3. Instantly return the processing status to the frontend
    return BlogAudiobookResponse(
        id=blog_id,
        title=request.title,
        status="processing",
        assets=[],
        created_at=datetime.utcnow()
    )


@app.get("/api/blogs/audiobooks/{blog_id}", response_model=BlogAudiobookResponse)
async def get_blog_audiobook_status(
    blog_id: str, 
    current_user: UserInDB = Depends(get_current_user)
):
    """
    The frontend continuously polls this endpoint. 
    Once status changes to 'completed', the frontend loads the GCS audio URLs into the dropdowns.
    """
    try:
        obj_id = ObjectId(blog_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Blog ID format.")

    doc = await db.audiobooks_collection.find_one({
        "_id": obj_id,
        "user_id": ObjectId(current_user.id)
    })

    if not doc:
        raise HTTPException(status_code=404, detail="Audiobook record not found.")

    return BlogAudiobookResponse(
        id=str(doc["_id"]),
        title=doc["title"],
        status=doc["status"],
        assets=doc.get("assets", []),
        created_at=doc["created_at"]
    )

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
