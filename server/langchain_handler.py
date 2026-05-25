import os
import re
import html
import json
from langchain_core.output_parsers import JsonOutputParser,StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_ollama import ChatOllama, OllamaEmbeddings
from langchain.chains.combine_documents import create_stuff_documents_chain
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain.chains import create_retrieval_chain
from langchain_core.documents import Document
from langchain_community.tools import TavilySearchResults
from operator import itemgetter
from models import Table
from typing import List, Dict, AsyncGenerator,Any
from langchain_core.messages import AIMessage, HumanMessage
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_community.document_loaders import PyPDFLoader,Docx2txtLoader,UnstructuredExcelLoader
# from langchain_ollama import ChatOllama
from pymongo import MongoClient
import httpx
import uuid
from bson import ObjectId
from google.cloud import storage
from datetime import datetime,timedelta
from dotenv import load_dotenv
load_dotenv()

#translation imports
import tempfile 
import shutil   
import zipfile  
import io       
import asyncio
from openpyxl import Workbook  
from docx import Document as PythonDocxDocument  
from services.document_service import DocumentReplicaTranslator
from openpyxl import Workbook, load_workbook

#weasy print
from weasyprint import HTML, CSS

#nltk
import nltk

#language detection
import fasttext

from google.cloud import translate_v3 as translate
from google.api_core.client_options import ClientOptions
import functools

PRETRAINED_MODEL_PATH = "lid.218e.bin"  # Ensure this file is in your root directory
fasttext_model = None

google_translate_client = None
google_project_id = None
google_creds_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")

try:
    if google_creds_path and os.path.exists(google_creds_path):
        google_translate_client = translate.TranslationServiceAsyncClient.from_service_account_json(google_creds_path)
    
        with open(google_creds_path, "r") as f:
                creds = json.load(f)
                google_project_id = creds.get("project_id")
                print(f"Google Project ID: {google_project_id}")

        print(f"✅ Google Translate Client Initialized")
    else:
        print("⚠️ Google Credentials not found. Google API disabled.")
except Exception as e:
    print(f"⚠️ Google Translate Client Failed: {e}")
    google_translate_client = None


GOOGLE_PRIORITY_LANGUAGES = {
    # --- A ---
    "afar": "aa",
    "abkhaz": "ab",
    "avar": "av",
    "acholi": "ach",
    "alur": "alz",
    
    # --- B ---
    "baluchi": "bal",
    "baoule'": "bci",
    "batak toba": "bbc",
    "buryat": "bua",
    
    # --- C ---
    "chechen": "ce",
    "chuukese": "chk",
    "chuvash": "cv",
    "crimean tatar (cyrillic)": "crh-Cyrl",  # Script-specific
    
    # --- D ---
    "dhivehi": "dv",
    "dombe": "dov",
    "dyula": "dyu",
    
    # --- F ---
    "fon": "fon",
    
    # --- G ---
    "ga": "gaa",
    
    # --- H ---
    "hakha chin": "cnh",
    "hunsrik": "hrx",
    
    # --- J ---
    "jamaican patois": "jam",
    
    # --- K ---
    "kalaallisut": "kl",  # Greenlandic
    "kapampangan": "pam",
    "kiga": "cgg",
    "kituba": "ktu",
    "kokborok": "trp",
    "komi": "kv",
    "krio": "kri",
    
    # --- L ---
    "luganda": "lg",
    
    # --- M ---
    "mam": "mam",
    "manx": "gv",
    "marshallese": "mh",
    "marwadi": "mwr",
    "meadow mari": "chm",
    
    # --- N ---
    "nahuati (eastern huasteca)": "nhe",
    "ndau": "ndc",
    "ndebele (south)": "nr",
    "nepalbhasa (newari)": "new",
    
    # --- O ---
    "ossetian": "os",
    
    # --- R ---
    "romani": "rom",
    
    # --- S ---
    "santali (latin)": "sat-Latn",    # Explicit script code
    "santali (ol chiki)": "sat-Olck", # Explicit script code
    "susu": "sus",
    
    # --- T ---
    "tahitian": "ty",
    "tiv": "tiv",
    "tok pisin": "tpi",
    "tongan": "to",
    "tshiluba": "lua",
    "tulu": "tcy",
    "tuvan": "tyv",
    
    # --- U ---
    "udmurt": "udm",
    
    # --- Z ---
    "zapotec": "zap"
}


try:
    # We suppress warning logs from fasttext for cleaner output
    fasttext.FastText.eprint = lambda x: None
    if os.path.exists(PRETRAINED_MODEL_PATH):
        fasttext_model = fasttext.load_model(PRETRAINED_MODEL_PATH)
        print(f"✅ FastText language detection model loaded: {PRETRAINED_MODEL_PATH}")
    else:
        print(f"⚠️ WARNING: FastText model '{PRETRAINED_MODEL_PATH}' not found. Language detection will fail.")
except Exception as e:
    print(f"❌ Error loading FastText model: {e}")

async def _detect_with_google_fallback(text: str) -> str:
    if not google_translate_client or not google_project_id:
        return "eng_Latn"
        
    try:
        parent = f"projects/{google_project_id}/locations/global"
        response = await google_translate_client.detect_language(
            parent=parent,
            content=text[:1000], 
            mime_type="text/plain"
        )
        
        if response.languages:
            best_guess = response.languages[0].language_code
            print(f"✅ Google Detected: {best_guess}")
            return best_guess 
            
    except Exception as e:
        print(f"❌ Google Detection API Failed: {e}")
    
    return "eng_Latn"

async def detect_source_language(text: str) -> str:
    """
    Hybrid Detection:
    1. Tries FastText (local, fast, supports 218 NLLB languages).
    2. If FastText confidence is low (< 0.5) or results are inconclusive, falls back to Google API.
    3. Returns either an NLLB code (e.g., 'hin_Deva') or an ISO code (e.g., 'hi', 'en').
    """
    clean_text = text.replace("\n", " ").strip()
    if not clean_text or len(clean_text) < 5:
        return "eng_Latn"

    if len(clean_text) < 50 and google_translate_client:
        print(f"🔍 Text too short ({len(clean_text)} chars). Skipping FastText, using Google...")
        return await _detect_with_google_fallback(clean_text)
    
    fasttext_code = "eng_Latn"
    confidence = 0.0

    # 1. Attempt FastText Detection
    if fasttext_model:
        try:
            # Predict
            prediction = fasttext_model.predict(clean_text, k=1)
            label = prediction[0][0] 
            score = prediction[1][0] 
            fasttext_code = label.replace("__label__", "") # e.g. 'hin_Deva'
            confidence = score
            
            # Heuristic: If text is mostly Latin but code is not Latin-script, force fallback
            latin_chars = sum(1 for c in clean_text if 'a' <= c.lower() <= 'z')
            is_mostly_latin = (latin_chars / len(clean_text)) > 0.5
            if is_mostly_latin and "Latn" not in fasttext_code:
                confidence = 0.0 
                
        except Exception as e:
            print(f"⚠️ FastText error: {e}")
            confidence = 0.0

    # 2. Threshold Check: If High Confidence, use FastText
    if confidence > 0.85:
        return fasttext_code

    # 3. Fallback to Google API (Catches languages outside lid.218e.bin)
    print(f"🔍 Low confidence ({confidence:.2f}) for '{fasttext_code}'. Using Google Detect...")
    return await _detect_with_google_fallback(clean_text)

try:
    nltk.data.find('tokenizers/punkt')
except LookupError:
    print("INFO: NLTK 'punkt' tokenizer not found. Attempting to download...")
    nltk.download('punkt')



# --- Global Clients and Models (Initialized once to be efficient) ---
custom_api_key = os.getenv("INTERNAL_API_KEY")
custom_api_base = os.getenv("CUSTOM_API_BASE_URL")
custom_llm_model = os.getenv("CUSTOM_LLM_MODEL", "llama3.3:70b") # Default to your Ollama model
custom_embedding_model = os.getenv("CUSTOM_EMBEDDING_MODEL", "bge-m3")

custom_headers = {
    "X-Internal-API-Key": custom_api_key,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}

def get_local_llm(temperature=0.2, streaming=False):
    """Helper function to cleanly initialize the local GPU LLM."""
    return ChatOllama(
        model=custom_llm_model,
        temperature=temperature,
        streaming=streaming,
        base_url=custom_api_base,
        client_kwargs={"headers": custom_headers}
    )

# Replace the hardcoded OpenAI models with the local GPU router
llm = get_local_llm(temperature=0.2, streaming=True)
embeddings = OllamaEmbeddings(
    model=custom_embedding_model,
    base_url=custom_api_base,
    client_kwargs={"headers": custom_headers}
)

# --- Database Connection ---
MONGO_URI = os.getenv("MONGO_URI")
DB_NAME = os.getenv("DB_NAME")
MONGO_COLLECTION_NAME = os.getenv("MONGO_COLLECTION_NAME", "documents")
client = MongoClient(MONGO_URI)
db = client[DB_NAME]
docs_collection = db[MONGO_COLLECTION_NAME]
generated_images_collection = db["generated_images"]
translations_collection = db["translation_history"]

#GPU MACHINE connections
apikey = os.getenv("INTERNAL_API_KEY")
your_headers = {
    "X-Internal-API-Key": apikey
}


# --- Tool Initializations ---
tavily_api_key = os.getenv("TAVILY_API_KEY")
if tavily_api_key:
    search_tool = TavilySearchResults(max_results=3)
else:
    print("⚠️ WARNING: TAVILY_API_KEY not found. Web search will be disabled.")
    search_tool = None


def create_general_chain():
    """Creates the chain for general, conversational questions."""
    prompt = ChatPromptTemplate.from_messages([
        ("system", """You are a helpful and knowledgeable AI assistant. Answer the user's question based on your training data.Follow these rules precisely:
1. The user's speech is transcribed automatically. Due to the similarity between spoken Hindi and Urdu, you may receive text in Urdu script (Perso-Arabic) even if the user was speaking Hindi.
2.If the user's last message is in Hindi (Devanagari script), you must respond in Hindi (Devanagari script).
3. For all other languages (e.g., English, Spanish), identify the language and respond only in that language.
4. Do not mention this internal process to the user. Simply provide the correct response seamlessly.   """),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}")
    ])
    return prompt | llm | StrOutputParser()

def create_rag_chain(retriever):
    """Creates the chain for answering questions based on retrieved documents (RAG)."""
    prompt = ChatPromptTemplate.from_messages([
        ("system", """You are an expert Q&A assistant. Answer the user's question based ONLY on the context provided below.\n\nContext: {context}.Follow these rules precisely:
1. The user's speech is transcribed automatically. Due to the similarity between spoken Hindi and Urdu, you may receive text in Urdu script (Perso-Arabic) even if the user was speaking Hindi.
2.If the user's last message is in Hindi (Devanagari script), you must respond in Hindi (Devanagari script)
3. For all other languages (e.g., English, Spanish), identify the language and respond only in that language.
4. Do not mention this internal process to the user. Simply provide the correct response seamlessly."""),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}"),
    ])
    document_chain = create_stuff_documents_chain(llm, prompt)
    return create_retrieval_chain(retriever, document_chain)

def create_web_search_chain():
    """Creates a robust chain for answering questions using a web search."""
    def format_tavily_results(docs: list):
        """Converts Tavily search results into LangChain Document objects."""
        return [Document(page_content=doc["content"], metadata={"source": doc.get("url")}) for doc in docs]

    # This part retrieves and formats the documents from Tavily
    retriever = itemgetter("input") | search_tool | format_tavily_results
    
    prompt = ChatPromptTemplate.from_messages([
        ("system", """You are a helpful assistant. Answer the user's question based on the provided search results.\n\nContext: {context}.Follow these rules precisely:
1. The user's speech is transcribed automatically. Due to the similarity between spoken Hindi and Urdu, you may receive text in Urdu script (Perso-Arabic) even if the user was speaking Hindi.
2. If the user's last message is in Hindi (Devanagari script), you must respond in Hindi (Devanagari script)
3. For all other languages (e.g., English, Spanish), identify the language and respond only in that language.
4. Do not mention this internal process to the user. Simply provide the correct response seamlessly."""),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}"),
    ])
    
    # This part combines the retrieved documents into the prompt and calls the LLM
    document_chain = create_stuff_documents_chain(llm, prompt)
    
    # The final retrieval chain is now built with the standard, robust helper
    return create_retrieval_chain(retriever, document_chain)

# --- Globally defined chains for easy access ---
general_chain = create_general_chain()
web_search_chain = create_web_search_chain() if search_tool else None

def create_table_generation_chain():
    """Creates a chain specifically for generating tables in JSON format."""
    parser = JsonOutputParser(pydantic_object=Table)
    
    prompt = ChatPromptTemplate.from_messages([
        ("system", """You are an expert data assistant. The user wants data in a table format. 
        Based on their request and the conversation history, generate the data and format it as a JSON object that strictly follows this schema: {format_instructions}.
        Do not include any other text or explanations in your response, only the JSON object."""),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}")
    ])
    
    # We inject the format instructions from the parser into the prompt
    partialed_prompt = prompt.partial(format_instructions=parser.get_format_instructions())
    
    # Use a non-streaming model for this chain as we need the full JSON object at once
    json_llm = get_local_llm(temperature=0.0)
    
    return partialed_prompt | json_llm | parser

async def detect_if_table_is_requested(input_text: str) -> bool:
    """Uses an LLM to quickly determine if the user is asking for a table."""
    system_prompt = """You are an expert in classifying user requests. Your task is to determine if the user's input is a request for data to be presented in a table, grid, or spreadsheet format.
    Respond with only 'yes' or 'no'.
    For example:
    - "show me this in a table" -> yes
    - "can you make an excel sheet of that?" -> yes
    - "compare these two things" -> yes
    - "what is the capital of France?" -> no
    """
    try:
        prompt = ChatPromptTemplate.from_messages([("system", system_prompt), ("human", "{input}")])
        chain = prompt | get_local_llm(temperature=0.0) | StrOutputParser()
        response = await chain.ainvoke({"input": input_text})
        return response.strip().lower() == 'yes'
    except Exception as e:
        print(f"⚠️ Table detection failed: {e}")
        return False

# ==============================================================================
# 3. CORE LOGIC - THE MAIN ROUTER
#
# This is the primary function. It detects the user's intent and then calls
# the appropriate chain or logic to get a response.
# ==============================================================================

async def stream_llm_response(input_text: str, chat_history: List[dict], user_id: str, chat_id: str) -> AsyncGenerator[str, None]:
    """
    Streams the LLM response by first detecting intent and then routing to the appropriate handler.
    """
    user_intent = await detect_intent(input_text)
    is_table_request = await detect_if_table_is_requested(input_text)
    print(f"Detected Intent: {user_intent}")
    
    langchain_chat_history = [HumanMessage(content=msg["content"]) if msg["role"] == "user" else AIMessage(content=msg["content"]) for msg in chat_history]
    chain_input = {"input": input_text, "chat_history": langchain_chat_history}

    if is_table_request:
        print("INFO: Table requested. Using table generation chain.")
        table_chain = create_table_generation_chain()
        try:
            table_json = await table_chain.ainvoke(chain_input)
            yield {"type": "table", "data": table_json}
            return
        except Exception as e:
            print(f"❌ Table generation failed: {e}. Falling back to text.")
            # Fallback to general chain if JSON generation fails
            async for chunk in general_chain.astream(chain_input):
                yield {"type": "text", "data": chunk}
            return
    # --- Route 1: Image Generation ---
    if user_intent == "image_generation":
        async for chunk in handle_image_generation(input_text, langchain_chat_history, chat_id, user_id):
            yield {"type": "text", "data": chunk}
        return

    # --- Route 2: Web Search ---
    elif user_intent == "web_search" and web_search_chain:
        print("INFO: Using web search chain.")
        async for chunk in web_search_chain.astream(chain_input):
            if "answer" in chunk:
                yield {"type": "text", "data": chunk["answer"]}
        return

    # --- Route 3: Document Question (RAG) & General Conversation ---
    # This block handles both explicit document questions and general questions
    # that might have relevant context in the vector store.
    else:
        vector_store = MongoDBAtlasVectorSearch(
            collection=docs_collection, embedding=embeddings, index_name="vector_index"
        )
        # Tuned retriever: Lower threshold for better recall, increased 'k' to get more candidates
        retriever = vector_store.as_retriever(
            search_type="similarity",
            search_kwargs={
                'k': 5, 'score_threshold': 0.7,
                "pre_filter": {"user_id": {"$eq": user_id}, "chat_id": {"$eq": chat_id}}
            }
        )
        
        # We check for documents regardless of intent to be more robust
        relevant_docs = []
        try:
            relevant_docs = await retriever.ainvoke(input_text)
            if relevant_docs:
                print(f"INFO: Found {len(relevant_docs)} relevant documents. Using RAG chain.")
            elif user_intent == "document_question":
                print("INFO: Intent is 'document_question', but no docs found. Proceeding with RAG chain anyway.")
        except Exception as e:
            print(f"⚠️ Vector search / Embedding failed: {e}. Falling back to general chat.")
        
        # Use RAG if:
        # 1. We explicitly detected the user wants to ask about a document.
        # 2. We implicitly found relevant documents for a general question.
        if user_intent == "document_question" or relevant_docs:
            if relevant_docs:
                 print(f"INFO: Found {len(relevant_docs)} relevant documents. Using RAG chain.")
            else:
                 print("INFO: Intent is 'document_question', but no docs found. Proceeding with RAG chain anyway.")
            rag_chain = create_rag_chain(retriever)
            async for chunk in rag_chain.astream(chain_input):
                if "answer" in chunk:
                    yield {"type": "text", "data": chunk["answer"]}
        else:
            print("INFO: No relevant documents found for general question. Using general conversation chain.")
            async for chunk in general_chain.astream(chain_input):
                yield {"type": "text", "data": chunk}

# ==============================================================================
# 4. HELPER FUNCTIONS
#
# These are utilities that support the main logic, like intent detection,
# image generation, and document processing.
# ==============================================================================

async def detect_intent(input_text: str) -> str:
    """Classifies the user's intent into 'image_generation', 'web_search', 'document_question', or 'general_question'."""
    if not search_tool:
        categories = "'image_generation', 'document_question', or 'general_question'"
        prompt_details = """- Classify as 'image_generation' if the user wants to create, draw, or generate an image.
- Classify as 'document_question' if the user is asking about, referencing, or requesting a summary of a document, file, or content they have uploaded.
- For all other conversational questions, classify as 'general_question'."""
    else:
        categories = "'image_generation', 'web_search', 'document_question', or 'general_question'"
        prompt_details = """- Classify as 'image_generation' if the user wants to create, draw, or generate an image.
- Classify as 'web_search' if the question is about a recent event, news, date or requires up-to-the-minute information.
- Classify as 'document_question' if the user is asking about, referencing, or requesting a summary of a document, file, or content they have uploaded.
- For all other conversational questions, classify as 'general_question'."""

    system_prompt = f"""You are an expert intent detection AI. Classify the user's request into one of these categories: {categories}.
{prompt_details}
Respond with only the category name and nothing else."""
    
    try:
        prompt = ChatPromptTemplate.from_messages([("system", system_prompt), ("human", "{input}")])
        chain = prompt | get_local_llm(temperature=0.0) | StrOutputParser()
        intent = await chain.ainvoke({"input": input_text})
        
        intent_clean = intent.strip().lower()
        valid_intents = ["image_generation", "web_search", "document_question", "general_question"]
        if intent_clean in valid_intents:
            return intent_clean
        else:
            print(f"⚠️ WARNING: Intent detection returned an invalid category: '{intent}'. Defaulting to general_question.")
            return "general_question"
            
    except Exception as e:
        print(f"Error in intent detection: {e}")
        return "general_question"

async def handle_image_generation(input_text: str, chat_history: List, chat_id: str,user_id: str) -> AsyncGenerator[str, None]:
    """Handles the full process of generating, uploading, and returning an image URL."""
    try:
        from openai import AsyncOpenAI
        import base64
        api_base_v1 = custom_api_base.rstrip('/')
        if not api_base_v1.endswith("v1"):
            api_base_v1 = f"{api_base_v1}/v1"

        client = AsyncOpenAI(
            api_key=custom_api_key,
            base_url=api_base_v1, # <--- Use the patched URL here
            default_headers=custom_headers
        )
        
        # Refine the prompt based on conversation 
        dalle_prompt = await _generate_dalle_prompt_with_history(input_text, chat_history)
        
        # Generate the image
        response = await client.images.generate(
            model="sdxl-turbo", # Matches what you setup in your proxy
            prompt=dalle_prompt, 
            n=1, 
            size="1024x1024",
            response_format="b64_json"
        )
        image_data = base64.b64decode(response.data[0].b64_json)

        # # Download the image data
        # async with httpx.AsyncClient() as http_client:
        #     image_response = await http_client.get(image_url)
        #     image_response.raise_for_status()
        #     image_data = image_response.content

        # Upload to Google Cloud Storage
        bucket_name = os.getenv("GCS_IMAGES_GEN_BUCKET")
        storage_client = storage.Client.from_service_account_json(os.getenv("GCS_IMG_GEN"))
        bucket = storage_client.bucket(bucket_name)
        destination_blob_name = f"dalle-images/{chat_id}/{uuid.uuid4()}.png"
        blob = bucket.blob(destination_blob_name)
        blob.upload_from_string(image_data, content_type='image/png')
        # --- N+1 FIX: Save image record to MongoDB ---
        image_record = {
            "user_id": ObjectId(user_id),
            "chat_id": ObjectId(chat_id),
            "image_url": blob.public_url,
            "prompt": dalle_prompt,
            "created_at": datetime.utcnow()
        }
        generated_images_collection.insert_one(image_record)
        print(f"✅ Image record saved for user {user_id}")
        # --- END OF FIX ---
        yield f"IMAGE_URL::{blob.public_url}"

    except Exception as e:
        print(f"Error during image generation/upload: {e}")
        yield "Sorry, I encountered an error while creating the image."

async def _generate_dalle_prompt_with_history(input_text: str, chat_history: List) -> str:
    """Uses an LLM to generate a self-contained DALL-E prompt from conversation history."""
    prompt_generation_llm = get_local_llm(temperature=0.3)
    system_prompt = """
         You are an expert creative assistant that expands user requests into vivid, detailed, and artistic prompts for the DALL-E 3 image generation AI. Your goal is to create a prompt that results in a high-quality, accurate image.

    Follow these rules:
    1.  **Analyze the Conversation:** Use the chat history and the user's latest message to understand the full context.
    2.  **Identify Key Subjects:** If the user mentions a real person (especially a public figure), do not just use their name. Instead, describe them with well-known, non-controversial identifying features.
        * Example User Input: "a picture of modi"
        * Your Description: "A photorealistic portrait of Narendra Modi, the Prime Minister of India, recognizable by his signature white beard and hair, wearing a traditional kurta."
    3.  **Describe the Scene:** Build a complete scene. Describe the background, lighting, mood, and style.
        * Example User Input: "putin shaking hands with modi"
        * Your Scene Description: "A cinematic, photorealistic image depicting two world leaders in a formal diplomatic setting. On the left, Narendra Modi, Prime Minister of India, with his distinct white beard, is shaking hands firmly with Vladimir Putin on the right. Both are dressed in formal suits. The background is a grand, ornate room with flags and soft, professional lighting. The mood is one of mutual respect and formal cooperation."
    4.  **Output ONLY the Prompt:** Your final output MUST be only the generated prompt text, without any conversational phrases like "Here is your prompt:"
"""
    
    prompt = ChatPromptTemplate.from_messages([
        ("system", system_prompt),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}")
    ])
    chain = prompt | prompt_generation_llm | StrOutputParser()
    refined_prompt = await chain.ainvoke({"chat_history": chat_history, "input": input_text})
    print(f"Refined DALL-E Prompt: {refined_prompt}")
    return refined_prompt.strip()


def process_and_store_in_mongodb(file_path: str, user_id: str, file_name: str, chat_id: str):
    """Loads a PDF, splits it, and stores it in MongoDB Atlas with metadata."""
    print(f"Processing {file_name} for chat {chat_id}...")
    loader = PyPDFLoader(file_path)
    documents = loader.load()
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=300)
    splits = text_splitter.split_documents(documents)
    
    for split in splits:
        split.metadata.update({"user_id": user_id, "file_name": file_name, "chat_id": chat_id})

    MongoDBAtlasVectorSearch.from_documents(
        documents=splits, embedding=embeddings, collection=docs_collection, index_name="vector_index"
    )
    print(f"✅ Document {file_name} stored for chat {chat_id}.")

async def generate_title(chat_history: List[Dict[str, str]]) -> str:
    """Generates a concise title from the chat history."""
    if not chat_history:
        return "New Chat"
    
    formatted_history = "\n".join([f"{msg['role'].capitalize()}: {msg['content']}" for msg in chat_history])
    
    try:
        prompt = ChatPromptTemplate.from_messages([
            ("system", "You are an expert at creating concise chat titles. Analyze the conversation and generate a short title (max 5 words) that summarizes the main topic. Do not use quotation marks or punctuation."),
            ("human", "Here is the conversation:\n\n{history}\n\nWhat is the best title?")
        ])
        chain = prompt | get_local_llm(temperature=0.2) | StrOutputParser()
        title = await chain.ainvoke({"history": formatted_history})
        return title.strip().replace('"', '')
    except Exception as e:
        print(f"Error generating title: {e}")
        last_message = chat_history[-1]["content"]
        return last_message.strip()[:50] + "..." if len(last_message.strip()) > 50 else ""


# ==============================================================================
# 5. TRANSLATION CORE LOGIC (NLLB SERVER)
# ==============================================================================

# --- NLLB Translation Dependencies ---

# 1. Read the server URL from your .env file
NLLB_SERVER_URL = os.getenv("NLLB_SERVER_URL")

# 2. Create a persistent, asynchronous HTTP client
# We set a long timeout (e.g., 5 minutes) for potentially slow translation chunks.
api_client = httpx.AsyncClient(base_url=NLLB_SERVER_URL, headers= your_headers ,timeout=300.0)

# 3. Define the Target Language Code Map
# Maps frontend names (e.g., "Hindi") to NLLB Flores-200 codes
# You MUST expand this list for every language you support.
# Find codes here: https://github.com/facebookresearch/flores/blob/main/flores200/README.md#languages-in-flores-200
TARGET_LANGUAGE_CODE_MAP = {
"afar": "aa",
"abkhaz": "ab",
"acehnese": "ace",
"acholi": "ach",
"afrikaans": "af",
"twi": "tw",
"albanian": "sq",
"alur": "alz",
"amharic": "am",
"arabic": "ar",
"armenian": "hy",
"assamese": "as",
"avar": "av",
"awadhi": "awa",
"aymara": "ay",
"azerbaijani": "az",
"balinese": "ban",
"baluchi": "bal",
"bambara": "bm",
"baoule'": "bci",
"bashkir": "ba",
"basque": "eu",
"batak toba": "bbc",
"belarusian": "be",
"bemba": "bem",
"bengali": "bn",
"betawi": "bew",
"bhojpuri": "bho",
"bikol": "bik",
"bosnian": "bs",
"Batak Simalungun": "bts",
"breton": "br",
"Batak Karo": "btx",
"bulgarian": "bg",
"myanmar (burmese)": "my",
"buryat": "bua",
"cantonese": "yue",
"catalan": "ca",
"cebuano": "ceb",
"chamorro": "ch",
"chechen": "ce",
"chichewa": "ny",
"chinese simplified": "zh",
"chinese traditional": "zh_Hant",
"chuukese": "chk",
"chuvash": "cv",
"corsican": "co",
"crimean tatar (cyrillic)": "crh",
"crimean tatar (latin)": "crh_Latn",
"croatian": "hr",
"czech": "cs",
"danish": "da",
"dari": "prs",
"dhivehi": "dv",
"dinka": "din",
"dogri": "doi",
"dombe": "dov",
"dutch": "nl",
"dyula": "dyu",
"dzongkha": "dz",
"english": "en",
"esperanto": "eo",
"estonian": "et",
"ewe": "ee",
"faroese": "fo",
"fijian": "fj",
"filipino": "fil",
"finnish": "fi",
"fon": "fon",
"french": "fr",
"french (canada)": "fr_CA",
"frisian": "fy",
"friulian": "fur",
"fulani": "ff",
"ga": "gaa",
"galician": "gl",
"georgian": "ka",
"german": "de",
"greek": "el",
"guarani": "gn",
"gujarati": "gu",
"haitian creole": "ht",
"hakha chin": "cnh",
"hausa": "ha",
"hawaiian": "haw",
"hebrew": "he",
"hiligaynon": "hil",
"hindi": "hi",
"hmong": "hmn",
"hungarian": "hu",
"hunsrik": "hrx",
"iban": "iba",
"icelandic": "is",
"igbo": "ig",
"ilocano": "ilo",
"indonesian": "id",
"inuktut (latin)": "iu",
"inuktut (syllabics)": "iu",
"irish": "ga",
"italian": "it",
"jamaican patois": "jam",
"japanese": "ja",
"javanese": "jw",
"jingpo": "kac",
"kalaallisut": "kl",
"kannada": "kn",
"kanuri": "kr",
"kapampangan": "pam",
"kazakh": "kk",
"khasi": "kha",
"khmer": "km",
"kiga": "cgg",
"kikongo": "kg",
"kinyarwanda": "rw",
"kituba": "ktu",
"kokborok": "trp",
"komi": "kv",
"konkani": "gom",
"korean": "ko",
"krio": "kri",
"kurdish (kurmanji)": "ku",
"kurdish (sorani)": "ckb",
"kyrgyz": "ky",
"lao": "lo",
"latgalian": "ltg",
"latin": "la",
"latvian": "lv",
"ligurian": "lij",
"limburgish": "li",
"lingala": "ln",
"lithuanian": "lt",
"lombard": "lmo",
"luganda": "lg",
"luo": "luo",
"luxembourgish": "lb",
"macedonian": "mk",
"madurese": "mad",
"maithili": "mai",
"makassar": "mak",
"malagasy": "mg",
"malay": "ms",
"malay (jawi)": "ms",
"malayalam": "ml",
"maltese": "mt",
"mam": "mam",
"manx": "gv",
"maori": "mi",
"marathi": "mr",
"marshallese": "mh",
"marwadi": "mwr",
"mauritian creole": "mfe",
"meadow mari": "chm",
"meiteilon (manipuri)": "mni",
"minang": "min",
"mizo": "lus",
"mongolian": "mn",
"nahuati (eastern huasteca)": "nhe",
"ndau": "ndc_ZW",
"ndebele (south)": "nr",
"nepalbhasa (newari)": "new",
"nepali": "ne",
"nko": "nqo",
"norwegian": "nn",
"nuer": "nus",
"occitan": "oc",
"odia (oriya)": "or",
"oromo": "om",
"ossetian": "os",
"pangasinan": "pag",
"papiamento": "pap",
"pashto": "ps",
"persian": "fa",
"polish": "pl",
"portuguese (brazil)": "pt",
"portuguese (portugal)": "pt",
"punjabi (gurmukhi)": "pa",
"punjabi (shahmukhi)": "pa",
"q'eqchi'": "kek",
"quechua": "qu",
"romani": "rom",
"romanian": "ro",
"rundi": "rn",
"russian": "ru",
"sami (north)": "se",
"samoan": "sm",
"sango": "sg",
"sanskrit": "sa",
"santali (latin)": "sat_latn",
"santali (ol chiki)": "sat",
"scots gaelic": "gd",
"sepedi": "nso",
"serbian": "sr",
"sesotho": "st",
"seychellois creole": "crs",
"shan": "shn",
"shona": "sn",
"sicilian": "scn",
"silesian": "szl",
"sindhi": "sd",
"sinhala": "si",
"slovak": "sk",
"slovenian": "sl",
"somali": "so",
"spanish": "es",
"sundanese": "su",
"susu": "sus",
"swahili": "sw",
"swati": "ss",
"swedish": "sv",
"tahitian": "ty",
"tagalog": "fil",
"tajik": "tg",
"tamazight": "tzm",
"tamazight (tifinagh)": "ber",
"tamil": "ta",
"tatar": "tt",
"telugu": "te",
"tetum": "tet",
"thai": "th",
"tibetan": "bo",
"tigrinya": "ti",
"tiv": "tiv",
"tok pisin": "tpi",
"tongan": "to",
"tshiluba": "lua",
"tsonga": "ts",
"tswana": "tn",
"tulu": "tcy",
"tumbuka": "tum",
"turkish": "tr",
"turkmen": "tk",
"tuvan": "tyv",
"udmurt": "udm",
"uyghur": "ug",
"ukrainian": "uk",
"urdu": "ur",
"uzbek": "uz",
"venda": "ve",
"venetian": "vec",
"vietnamese": "vi",
"waray": "war",
"welsh": "cy",
"wolof": "wo",
"xhosa": "xh",
"yakut": "sah",
"yiddish": "yi",
"yoruba": "yo",
"yucatec maya": "yua",
"zapotec": "zap",
"zulu": "zu",
"Acehnese (Arabic)": "ace_Arab",
"Saint Lucian Creole French": "acf",
"Batak Angkola": "akb",
"Aragonese": "an",
"Old English": "ang",
"Bulgarian (Latin)": "bg_Latn",
"Banjar": "bjn",
"Banjar (Arabic)": "bjn_Arab",
"Buginese": "bug",
"Belize Kriol English": "bzj",
"Chuj": "cac",
"Kaqchikel": "cak",
"Chavacano": "cbk",
"Greek (Latin)": "el_Latn",
"Maasina Fulfulde": "ffm",
"Arpitan": "frp",
"Nigerian Fulfulde": "fuv",
"Gagauz": "gag",
"Ancient Greek": "grc",
"Swiss German": "gsw",
"Eastern Bolivian Guaraní": "gui",
"Ngäbere": "gym",
"Chhattisgarhi": "hne",
"Ido": "io",
"Kannada (Latin)": "kn_Latn",
"Komi-Permyak": "koi",
"Kanuri (Arabic)": "kr_Arab",
"Kashmiri": "ks",
"Kashmiri (Devanagari)": "ks_Deva",
"Magahi": "mag",
"Moksha": "mdf",
"Kedah Malay": "meo",
"Malay (Arabic)": "ms_Arab",
"Sabah Malay": "msi",
"Mirandese": "mwl",
"Low German": "nds",
"Low German (Netherlands)": "nds_NL",
"Querétaro Otomi": "otq",
"Huallaga Huánuco Quechua": "qub",
"Kʼicheʼ": "quc",
"South Bolivian Quechua": "quh",
"Ayacucho Quechua": "quy",
"Cañar Highland Quichua": "qxr",
"Réunion Creole French": "rcf",
"Romansh": "rm",
"Russian (Latin)": "ru_Latn",
"Sardinian": "sc",
"Serbian (Latin)": "sh",
"Sranan Tongo": "srn",
"Tamil (Latin)": "ta_Latn",
"Tamasheq": "taq",
"Tamasheq (Tifinagh)": "taq_Tfng",
"Tandroy-Mahafaly Malagasy": "tdx",
"Wu Chinese": "wuu",
}

# 4. --- NEW: Map langdetect codes to NLLB codes ---
# Maps langdetect's output (e.g., 'hi') to NLLB codes (e.g., 'hin_Deva')
NLLB_TO_MADLAD_MAP = {
    "aar_Latn": "aa", "abk_Cyrl": "ab", "ace_Arab": "ace", "ace_Latn": "ace",
    "als_Latn": "sq",
    "amh_Ethi": "am", "arb_Arab": "ar", "hye_Armn": "hy", "asm_Beng": "as",
    "ava_Cyrl": "ava", "awa_Deva": "awa", "ayr_Latn": "aym", "azb_Arab": "az",
    "azj_Latn": "az", "bak_Cyrl": "ba", "bam_Latn": "bam", "ban_Latn": "ban",
    "bel_Cyrl": "be", "bem_Latn": "bem", "ben_Beng": "bn", "bho_Deva": "bho",
    "bjn_Arab": "bjn", "bjn_Latn": "bjn", "bod_Tibt": "bo", "bos_Latn": "bs",
    "bug_Latn": "bug", "bul_Cyrl": "bg", "cat_Latn": "ca", "ceb_Latn": "ceb",
    "ces_Latn": "cs","che_Cyrl": "che", "chv_Cyrl": "chv", "cjk_Latn": "cjk", "ckb_Arab": "ckb", "crh_Latn": "crh",
    "cym_Latn": "cy", "dan_Latn": "da", "deu_Latn": "de", "dik_Latn": "din",
    "dyu_Latn": "dyu", "dzo_Tibt": "dz", "ell_Grek": "el", "eng_Latn": "en",
    "epo_Latn": "eo", "est_Latn": "et", "eus_Latn": "eu", "ewe_Latn": "ee",
    "fao_Latn": "fo", "pes_Arab": "fa", "fij_Latn": "fj", "fin_Latn": "fi",
    "fon_Latn": "fon", "fra_Latn": "fr", "fur_Latn": "fur", "fuv_Latn": "ff",
    "gla_Latn": "gd", "gle_Latn": "ga", "glg_Latn": "gl", "grn_Latn": "gn",
    "guj_Gujr": "gu", "hat_Latn": "ht", "hau_Latn": "ha", "heb_Hebr": "he",
    "hin_Deva": "hi", "hne_Deva": "hne", "hrv_Latn": "hr", "hun_Latn": "hu",
    "ibo_Latn": "ig", "ilo_Latn": "ilo", "ind_Latn": "id", "isl_Latn": "is",
    "ita_Latn": "it", "jav_Latn": "jv", "jpn_Jpan": "ja", "kab_Latn": "kab",
    "kac_Latn": "kac", "kam_Latn": "kam", "kan_Knda": "kn", "kas_Arab": "ks",
    "kas_Deva": "ks", "kat_Geor": "ka", "kaz_Cyrl": "kk", "kbp_Latn": "kbp",
    "kea_Latn": "kea", "khk_Cyrl": "mn", "khm_Khmr": "km", "kik_Latn": "ki",
    "kin_Latn": "rw", "kir_Cyrl": "ky", "kmb_Latn": "kmb", "kmr_Latn": "ku",
    "knc_Arab": "knc", "knc_Latn": "knc", "kon_Latn": "kg", "kor_Hang": "ko",
    "lao_Laoo": "lo", "lij_Latn": "lij", "lim_Latn": "li", "lin_Latn": "ln",
    "lit_Latn": "lt", "lmo_Latn": "lmo", "ltz_Latn": "lb", "lua_Latn": "lua",
    "lug_Latn": "lg", "luo_Latn": "luo", "lus_Latn": "lus", "lvs_Latn": "lv",
    "mag_Deva": "mag", "mai_Deva": "mai", "mal_Mlym": "ml", "mar_Deva": "mr",
    "min_Arab": "min", "min_Latn": "min", "mkd_Cyrl": "mk", "mlt_Latn": "mt",
    "mni_Beng": "mni", "mos_Latn": "mos", "mri_Latn": "mi", "mya_Mymr": "my",
    "nld_Latn": "nl", "nno_Latn": "no", "nob_Latn": "no", "npi_Deva": "ne",
    "nso_Latn": "nso", "nus_Latn": "nus", "nya_Latn": "ny", "oci_Latn": "oc",
    "ory_Orya": "or", "pag_Latn": "pag", "pan_Guru": "pa", "pap_Latn": "pap",
    "pbt_Arab": "ps", "plt_Latn": "mg", "pol_Latn": "pl", "por_Latn": "pt",
    "prs_Arab": "prs", "quy_Latn": "qu", "ron_Latn": "ro", "run_Latn": "rn",
    "rus_Cyrl": "ru", "sag_Latn": "sg", "san_Deva": "sa", "sat_Olck": "sat",
    "scn_Latn": "scn", "shn_Mymr": "shn", "sin_Sinh": "si", "slk_Latn": "sk",
    "slv_Latn": "sl", "smo_Latn": "sm", "sna_Latn": "sn", "snd_Arab": "sd",
    "som_Latn": "so", "sot_Latn": "st", "spa_Latn": "es", "srd_Latn": "sc",
    "srp_Cyrl": "sr", "ssw_Latn": "ss", "sun_Latn": "su", "swe_Latn": "sv",
    "swh_Latn": "sw", "szl_Latn": "szl", "tam_Taml": "ta", "taq_Latn": "taq",
    "taq_Tfng": "taq", "tat_Cyrl": "tt", "tel_Telu": "te", "tgk_Cyrl": "tg",
    "tgl_Latn": "tl", "tha_Thai": "th", "tir_Ethi": "ti", "tpi_Latn": "tpi",
    "tsn_Latn": "tn", "tso_Latn": "ts", "tuk_Latn": "tk", "tum_Latn": "tum",
    "tur_Latn": "tr", "tzm_Tfng": "tzm", "uig_Arab": "ug", "ukr_Cyrl": "uk",
    "umb_Latn": "umb", "urd_Arab": "ur", "uzn_Latn": "uz", "vec_Latn": "vec",
    "vie_Latn": "vi", "war_Latn": "war", "wol_Latn": "wo", "xho_Latn": "xh",
    "ydd_Hebr": "yi", "yor_Latn": "yo", "yue_Hant": "yue", "zho_Hans": "zh",
    "zho_Hant": "zh", "zsm_Latn": "ms", "zul_Latn": "zu", 
    # Arabic Dialects fallback
    "acm_Arab": "ar", "acq_Arab": "ar", "aeb_Arab": "ar", "ajp_Arab": "ar",
    "apc_Arab": "ar", "ars_Arab": "ar", "ary_Arab": "ar", "arz_Arab": "ar"
}


def _get_document_loader(file_path: str, content_type: str) -> Any:
    """Returns the correct LangChain document loader based on MIME type."""
    if content_type == "application/pdf":
        return PyPDFLoader(file_path)
    elif content_type in ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"]:
        return Docx2txtLoader(file_path)
    elif content_type in ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"]:
        return UnstructuredExcelLoader(file_path, mode="elements")
    else:
        raise ValueError(f"Unsupported file type: {content_type}")

def _load_and_extract_text(file_path: str, content_type: str) -> str:
    """Loads a document and extracts all its text into a single string."""
    try:
        loader = _get_document_loader(file_path, content_type)
        documents = loader.load()
        # Combine all text from all pages/sheets into one block
        return "\n\n".join([doc.page_content for doc in documents])
    except Exception as e:
        print(f"❌ Error loading document {file_path}: {e}")
        raise


async def _translate_with_google_api(text: str, target_lang_code: str,source_lang_code: str = None) -> str:
    """
    Executes Google Translation on a separate thread to avoid blocking.
    """
    if not google_translate_client or not google_project_id:
        return f"[Error: Google Client not active] {text}"

    try:
        # 1. Define the Parent Path (Required for V3)
        parent = f"projects/{google_project_id}/locations/global"

        # 2. Build the Request
        # Note: V3 uses 'mime_type' instead of format, and 'contents' list
        request = translate.TranslateTextRequest(
            parent=parent,
            contents=[text],
            mime_type="text/plain",  # Use "text/html" if you want to preserve tags
            target_language_code=target_lang_code,
            source_language_code=source_lang_code
        )

        # 3. Call API (Native Async - No Executor needed!)
        response = await google_translate_client.translate_text(request=request)

        # 4. Extract Result
        # V3 returns a list of translations matching the input list
        if response.translations:
            return response.translations[0].translated_text
        
        return text

    except Exception as e:
        print(f"❌ Google V3 API Error for {target_lang_code}: {e}")
        # Return error string so user knows it failed, or return original text
        return f"[Google V3 Failed] {text}"

GOOGLE_CODES_SET = set(GOOGLE_PRIORITY_LANGUAGES.values())

async def _translate_text_task(
    lang: str, 
    chunk_content: str, 
    chunk_index: int, 
    semaphore: asyncio.Semaphore,
    source_nllb_code: str,
    explicit_target_code: str = None  
) -> tuple:
    """
    Helper function with added check to skip translation for pure numbers.
    """
    # --- UPDATE START: SKIP NUMERIC STRINGS ---
    # This regex catches: "1", "123", "1.", "10." (common in S.No columns)
    text_stripped = chunk_content.strip()
    
    # Logic:
    # 1. Skip Pure Numbers: "1", "1.5", "100"
    # 2. Skip Numbered Lists: "1.", "1)", "10."
    # 3. Skip Single Letter Options: "A", "B", "C", "A.", "b)" 
    #    (We limit this to 1 letter so we don't skip words like "No" or "Hi")

    # Regex for Numbers (with optional dot/bracket): Matches "1", "1.", "1)"
    is_number = re.match(r'^\(?\d+(\.\d+)?[\.\)]?$', text_stripped)
    
    # Regex for Single Letters (with optional dot/bracket): Matches "A", "B.", "c)"
    # NOTE: This ensures we don't skip 2-letter words like "Is", "At", "No"
    is_single_letter = re.match(r'^\(?[a-zA-Z][\.\)]?$', text_stripped)

    if is_number or is_single_letter:
        # Return original text without calling the API (Saving time and cost)
        return (lang, chunk_index, chunk_content)
    # --- UPDATE END ---
    normalized_lang_name = lang.lower().strip()
    should_use_google = False
    google_target_code = None
    
    # CHECK 1: Is this a Google-Priority Language?
    if normalized_lang_name in GOOGLE_PRIORITY_LANGUAGES:
        should_use_google = True
        google_target_code = GOOGLE_PRIORITY_LANGUAGES[normalized_lang_name]
        print(f"🔄 Routing '{lang}' to Google API (Code: {google_target_code})")
    elif explicit_target_code and explicit_target_code in GOOGLE_CODES_SET:
        should_use_google = True
        google_target_code = explicit_target_code  
        # Use semaphore for Google too if you want to limit concurrency, 
        # though Google handles high concurrency better than your GPU.
     
    if should_use_google and google_target_code:
        if "_" in source_nllb_code:
            source_iso = NLLB_TO_MADLAD_MAP.get(source_nllb_code, "en")
        else:
            source_iso = source_nllb_code
        async with semaphore:
            translated_text = await _translate_with_google_api(
                text=chunk_content, 
                target_lang_code=google_target_code,
                source_lang_code=source_iso
            )    
            return (lang, chunk_index, translated_text)
        
    # 1. Get the NLLB code for the TARGET language
    if explicit_target_code:
        target_lang_code = explicit_target_code
    else:
        target_lang_code = TARGET_LANGUAGE_CODE_MAP.get(lang.lower())
        
    print(target_lang_code)
    if not target_lang_code:
        print(f"❌ No language code found for '{lang}'. Skipping.")
        failed_text = f"[--- TRANSLATION FAILED: UNSUPPORTED LANGUAGE '{lang}' ---]"
        return (lang, chunk_index, failed_text)
    
    if "_" in source_nllb_code: 
        # Convert NLLB (hin_Deva) -> ISO (hi) using your map
        source_iso_code = NLLB_TO_MADLAD_MAP.get(source_nllb_code, "en")
    else:
        # It is already an ISO code (from Google fallback or Manual 'auto')
        source_iso_code = source_nllb_code

    # 2. Prepare the request payload
    payload = {
        "text": chunk_content,
        "target_language_code": target_lang_code,
        "source_language_code": source_iso_code 
    }
    print(f"🚀 DEBUG GPU REQUEST: Language='{lang}' | TargetCode='{target_lang_code}' | SourceCode='{source_iso_code}'")

    # 3. Use the semaphore to limit concurrent requests
    async with semaphore:
        try:
            # 4. Call the NLLB Server
            response = await api_client.post("/translate", json=payload)
            response.raise_for_status()
            
            translated_text = response.json()["translated_text"]
            return (lang, chunk_index, translated_text) 
        
        except httpx.ReadTimeout:
            print(f"❌ Chunk {chunk_index} for {lang} TIMED OUT.")
            failed_text = f"[--- CHUNK {chunk_index+1} FAILED (Timeout) ---]\n{chunk_content}"
            return (lang, chunk_index, failed_text) 
        except Exception as e:
            print(f"❌ Chunk {chunk_index} for {lang} FAILED: {e}")
            failed_text = f"[--- CHUNK {chunk_index+1} FAILED ---]\n{chunk_content}"
            return (lang, chunk_index, failed_text)


async def _translate_batch_texts(
    texts: List[str],
    source_lang_code: str,
    target_lang_code: str
) -> List[str]:
    """
    Bridge function called by the ReplicaTranslator to translate a list of paragraphs/cells.
    """
    semaphore = asyncio.Semaphore(2) # Higher concurrency for small cells
    tasks = []
    
    # We use a dummy lang name since we pass explicit code
    for i, text in enumerate(texts):
        tasks.append(
            _translate_text_task(
                lang="Target", 
                chunk_content=text, 
                chunk_index=i, 
                semaphore=semaphore, 
                source_nllb_code=source_lang_code,
                explicit_target_code=target_lang_code
            )
        )
    
    # Wait for all
    results = await asyncio.gather(*tasks)
    
    # Sort by index to be safe (gather preserves order, but explicit checking is good practice)
    # results is list of (lang, index, text)
    sorted_results = sorted(results, key=lambda x: x[1])
    return [r[2] for r in sorted_results]


def _save_to_xlsx(translations: Dict[str, str], file_path: str):
    """Saves translations to an Excel file, each language on a new sheet."""
    wb = Workbook()
    if "Sheet" in wb.sheetnames:
        wb.remove(wb["Sheet"])
    
    for lang, text in translations.items():
        sheet_name = lang[:31] # Excel sheet names must be <= 31 chars
        ws = wb.create_sheet(title=sheet_name)
        for i, line in enumerate(text.split('\n'), 1):
            ws.cell(row=i, column=1, value=line)
    wb.save(file_path)

def _save_to_docx(translations: Dict[str, str], file_path: str):
    """Saves translations to a DOCX file, each language as a new section."""
    doc = PythonDocxDocument()
    for lang, text in translations.items():
        doc.add_heading(lang, level=1)
        for paragraph in text.split('\n'):
            if paragraph.strip():
                doc.add_paragraph(paragraph)
        doc.add_page_break()
    doc.save(file_path)

def _save_to_pdf(translations: Dict[str, List[str]], file_path: str):
    """
    Saves translations to a PDF file using WeasyPrint for correct
    complex script (Devanagari) rendering.
    """
    
    # --- 1. FONT REGISTRATION ---
    # We use the NotoSans font, as it's very reliable
    FONT_NAME = 'TiroDevanagariHindi-Regular'
    FONT_FILE = 'fonts/TiroDevanagariHindi-Regular.ttf'
    
    font_path = os.path.abspath(FONT_FILE)
    if not os.path.exists(font_path):
        full_path = os.path.abspath(FONT_FILE)
        print(f"!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!")
        print(f"❌ CRITICAL ERROR: Font file not found at {full_path}")
        print(f"Please download '{FONT_FILE}' and place it in this directory.")
        print(f"!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!")
        raise FileNotFoundError(f"Required font file '{FONT_FILE}' not found at {full_path}.")

    # --- 2. Create the CSS for styling and font embedding ---
    # We use an @font-face rule to tell WeasyPrint to use our local font
    font_face_css = f"""
    body {{
        font-family: 'Tiro Devanagari Hindi', sans-serif;
        font-size: 10pt;
        line-height: 1.4;
    }}
    h1 {{
        font-family: 'Tiro Devanagari Hindi', sans-serif;
        font-size: 16pt;
        margin-bottom: 6px;
    }}
    p {{
        margin-bottom: 4px;
        /* This tells the renderer to wrap words correctly */
        word-wrap: break-word; 
    }}
    .chunk-spacer {{
        /* Adds a small space between text chunks */
        height: 12px; 
    }}
    .page-break {{
        /* This forces a new page after each language */
        page-break-after: always;
    }}
    .rtl-content {{
        direction: rtl;
        text-align: right;
    }}
    """

    # --- 3. Build the HTML content ---
    html_content = "<html><head><meta charset='utf-8'></head><body>"
    
    for lang, chunks in translations.items():
        is_rtl = False
        lang_lower = lang.lower()
        if any(x in lang_lower for x in ['arabic', 'urdu', 'hebrew', 'persian', 'sindhi', 'pashto', 'uyghur', 'yiddish']):
            is_rtl = True
        dir_attr = "rtl" if is_rtl else "ltr"
        align_class = "rtl-content" if is_rtl else ""
        # Add the language heading
        html_content += f"<h1 class='{align_class}'>{lang}</h1>"

        # Process chunk by chunk
        for chunk in chunks:
            # Split the chunk into paragraphs (on newlines)
            for paragraph_text in chunk.split('\n'):
                if paragraph_text.strip(): # Don't add empty lines
                    # Escape HTML special characters
                    p_text_escaped = paragraph_text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
                    html_content += f"<p dir='{dir_attr}' class='{align_class}'>{p_text_escaped}</p>"
            
            # Add a small visual space between the original document chunks
            html_content += "<div class='chunk-spacer'></div>"

        # Add a page break after each language is finished
        html_content += "<div class='page-break'></div>"

    html_content += "</body></html>"

    # --- 4. Create CSS object ---
    css = CSS(string=font_face_css)
    
    # --- 5. Render the PDF ---
    print(f"INFO: Building PDF with WeasyPrint at {file_path}...")
    HTML(string=html_content).write_pdf(file_path, stylesheets=[css])
    print(f"✅ WeasyPrint PDF build complete.")

def _create_zip_archive(files: List[str], zip_path: str) -> str:
    """Creates a zip archive from a list of file paths."""
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for file in files:
            zipf.write(file, arcname=os.path.basename(file))
    return zip_path

async def run_translation_workflow_streaming(
    target_languages: List[str],
    output_format: str,
    user_id: str,
    storage_client: storage.Client,
    bucket_name: str,
    text_content: str = None,
    file_gcs_path: str = None,
    file_content_type: str = None,
    source_language_name: str = "auto"
) -> AsyncGenerator[Dict[str, Any], None]:
    """
    Main streaming orchestrator. Supports both Text-Only (with layout loss) 
    and Replica (format preserving) modes.
    """
    try:
        translation_record = {
            "user_id": ObjectId(user_id),
            "type": "file" if file_gcs_path else "text",
            "target_languages": target_languages,
            "output_format": output_format,
            "created_at": datetime.utcnow()
        }
        # We use the sync collection here as langchain_handler uses pymongo directly
        translations_collection.insert_one(translation_record)
        print(f"✅ Translation record saved for user {user_id}")
    except Exception as e:
        print(f"⚠️ Failed to save translation history: {e}")
        
    temp_dir = tempfile.mkdtemp()
    
    try:
        source_text_for_detection = ""
        local_file_path = None
        
        # 1. Download File or Prep Text
        if file_gcs_path:
            yield {"type": "status", "message": f"Downloading file from storage..."}
            bucket = storage_client.bucket(bucket_name)
            blob = bucket.blob(file_gcs_path)
            local_file_path = os.path.join(temp_dir, os.path.basename(file_gcs_path))
            blob.download_to_filename(local_file_path)
            
            # Extract small text sample for language detection
            if "pdf" in str(file_content_type):
                try:
                    loader = PyPDFLoader(local_file_path)
                    # Load first 3 pages (Title pages often have no text, we need the body)
                    # This increases the chance of finding actual sentences for FastText
                    docs = loader.load()
                    pages_to_check = docs[:3] if len(docs) > 3 else docs
                    for page in pages_to_check:
                        source_text_for_detection += page.page_content + " "
                        if len(source_text_for_detection) >= 1000: # Increased sample size
                            break
                except Exception as e:
                    print(f"⚠️ PDF detection extraction failed: {e}")

            elif "spreadsheet" in str(file_content_type) or file_gcs_path.endswith('.xlsx'):
                try:
                    wb = load_workbook(local_file_path, read_only=True, data_only=True)
                    # Iterate through ALL visible sheets, not just the active one
                    # (The active sheet might be empty or just a dashboard)
                    for sheet_name in wb.sheetnames:
                        ws = wb[sheet_name]
                        if ws.sheet_state != 'visible': continue
                        
                        for row in ws.iter_rows(max_row=50): # Check first 50 rows of each sheet
                            for cell in row:
                                if cell.value and isinstance(cell.value, str):
                                    source_text_for_detection += cell.value + " "
                            if len(source_text_for_detection) >= 1000:
                                break
                        if len(source_text_for_detection) >= 1000:
                            break
                except Exception as e:
                    print(f"⚠️ Excel detection extraction failed: {e}")

            elif "word" in str(file_content_type) or file_gcs_path.endswith('.docx'):
                try:
                    doc = PythonDocxDocument(local_file_path)
                    # 1. Read Paragraphs
                    for p in doc.paragraphs:
                        source_text_for_detection += p.text + " "
                        if len(source_text_for_detection) >= 1000:
                            break
                    
                    # 2. IMPORTANT: Read Tables (Many official docs use tables for layout)
                    if len(source_text_for_detection) < 1000:
                        for table in doc.tables:
                            for row in table.rows:
                                for cell in row.cells:
                                    source_text_for_detection += cell.text + " "
                                    if len(source_text_for_detection) >= 1000: break
                                if len(source_text_for_detection) >= 1000: break
                            if len(source_text_for_detection) >= 1000: break
                            
                except Exception as e:
                    print(f"⚠️ Word detection extraction failed: {e}")
                
            # Clean the text: remove newlines and extra spaces to help FastText
            source_text_for_detection = re.sub(r'\s+', ' ', source_text_for_detection).strip()[:1000]
        else:
             source_text_for_detection = text_content[:400]

        # 2. Detect Source Language
        source_nllb_code = "eng_Latn"
        if source_language_name != "auto":
            source_nllb_code = TARGET_LANGUAGE_CODE_MAP.get(source_language_name.lower(), "eng_Latn")
        else:
            try:
                text_for_detection_cleaned = re.sub(r'[0-9\W_]+', ' ', source_text_for_detection)
                
                detected_code = await detect_source_language(text_for_detection_cleaned)
                source_nllb_code = detected_code
                yield {"type": "status", "message": f"{detected_code}"}
            except:
                pass

        # 3. Determine Mode: REPLICA or EXTRACTION
        is_file_input = file_gcs_path is not None
        
        # We generally prefer Replica for supported file types if the user asks for a matching output
        generated_files = []
        is_replica_mode = False

        if is_file_input and (local_file_path.endswith('.docx') or local_file_path.endswith('.xlsx') or local_file_path.endswith('.pdf')):
            is_replica_mode = True
            yield {"type": "status", "message": "Starting Format-Preserving Translation..."}
            
            # Initialize our new service
            translator_service = DocumentReplicaTranslator(
                translation_callback=lambda texts, src, tgt: _translate_batch_texts(texts, src, tgt)
            )

            for target_lang in target_languages:
                lang_key = target_lang.lower().strip()
            
                # 1. PRIORITY: Check if it's a Google-specific language
                if lang_key in GOOGLE_PRIORITY_LANGUAGES:
                    target_code = GOOGLE_PRIORITY_LANGUAGES[lang_key]
                else:
                    # 2. FALLBACK: Check NLLB map
                    target_code = TARGET_LANGUAGE_CODE_MAP.get(lang_key)

                if not target_code:
                    # Optional: Send an error status to frontend
                    yield {"type": "error", "message": f"Unsupported language: {target_lang}"}
                    continue
                
                yield {"type": "status", "message": f"Processing {target_lang}..."}
                
                # Define Output Filename
                output_ext = output_format if output_format in ['docx', 'xlsx','pdf'] else 'docx'
                target_filename = f"translated_{target_lang}_{uuid.uuid4().hex[:6]}.{output_ext}"
                target_path = os.path.join(temp_dir, target_filename)
                
                # --- EXECUTE REPLICA LOGIC ---
                if local_file_path.endswith('.docx'):

                    if output_ext == 'pdf':
                        intermediate_docx_path = target_path.replace('.pdf', '.docx')
                        # Safety: If replace failed (rare), force unique docx name
                        if intermediate_docx_path == target_path:
                            intermediate_docx_path = target_path + ".temp.docx"
                    else:
                        intermediate_docx_path = target_path
                    # 1. Create a Queue to capture progress updates
                    progress_queue = asyncio.Queue()

                    # 2. Define a bridge callback that puts messages into the Queue
                    async def bridge_callback(msg):
                        await progress_queue.put(msg)

                    # 3. Start the processing in a background Task
                    processing_task = asyncio.create_task(
                        translator_service.process_docx_async_safe(
                            local_file_path, 
                            intermediate_docx_path, 
                            source_nllb_code, 
                            target_code, 
                            status_callback=bridge_callback  # <--- Pass the callback
                        )
                    )

                    # 4. Loop while the task is running to YIELD updates from the Queue
                    try:
                        # 4. Loop while the task is running to YIELD updates
                        while not processing_task.done():
                            try:
                                # Wait for a message from the queue 
                                update = await asyncio.wait_for(progress_queue.get(), timeout=0.1)
                                yield update
                            except asyncio.TimeoutError:
                                continue 
                            
                        # 5. Process any remaining messages after task finishes normally
                        while not progress_queue.empty():
                            yield await progress_queue.get()

                        # 6. Check for exceptions in the task (re-raise if it failed)
                        await processing_task 

                    except (GeneratorExit, asyncio.CancelledError, Exception) as e:
                        # If the user disconnects (GeneratorExit) or any error occurs
                        print(f"⚠️ Cancelling DOCX translation task due to: {type(e).__name__}")
                        processing_task.cancel()
                        try:
                            await processing_task
                        except asyncio.CancelledError:
                            pass # Task cancellation confirmed
                        raise e
                    
                    if output_ext == 'pdf':
                        yield {"type": "status", "message": "Converting to PDF..."}
                        try:
                            # Takes the valid DOCX -> Creates valid PDF at target_path
                            await translator_service.convert_docx_to_pdf(intermediate_docx_path, target_path)
                            generated_files.append(target_path)
                        except Exception as e:
                            print(f"PDF Conversion Failed: {e}")
                            yield {"type": "status", "message": "PDF generation failed. Returning DOCX."}
                            generated_files.append(intermediate_docx_path)
                    else:
                        generated_files.append(target_path)
                    
                elif local_file_path.endswith('.xlsx'):
                    # Force xlsx output for xlsx input
                    if output_format != 'xlsx':
                        yield {"type": "status", "message": "Notice: XLSX input implies XLSX output for replica."}
                        target_path = target_path.replace(f'.{output_format}', '.xlsx')
                    
                    # Call async method (requires DocumentReplicaTranslator to have process_xlsx_async_safe)
                    progress_queue = asyncio.Queue()
                    async def bridge_callback(msg):
                        await progress_queue.put(msg)

                    processing_task = asyncio.create_task(
                        translator_service.process_xlsx_async_safe(
                            local_file_path, target_path, source_nllb_code, target_code, status_callback=bridge_callback
                        )
                    )

                    try:
                        while not processing_task.done():
                            try:
                                update = await asyncio.wait_for(progress_queue.get(), timeout=0.1)
                                yield update
                            except asyncio.TimeoutError:
                                continue
                        
                        while not progress_queue.empty():
                            yield await progress_queue.get()

                        await processing_task
                        
                    except (GeneratorExit, asyncio.CancelledError, Exception) as e:
                        print(f"⚠️ Cancelling XLSX translation task due to: {type(e).__name__}")
                        processing_task.cancel()
                        try:
                            await processing_task
                        except asyncio.CancelledError:
                            pass
                        raise e
                    generated_files.append(target_path)
                    
                
                elif local_file_path.endswith('.pdf'):
                    # PDF -> DOCX Replica
                    temp_docx_source = os.path.join(temp_dir, "temp_source.docx")
                    yield {"type": "status", "message": "Converting PDF to editable format..."}
                    await translator_service.process_pdf_to_docx(local_file_path, temp_docx_source)
                    
                    intermediate_docx_target = target_path
                    if output_format == 'pdf':
                         yield {"type": "status", "message": "Returning editable Word Document replica (PDF editing not supported)."}
                         intermediate_docx_target = target_path.replace('.pdf', '.docx')
                    progress_queue = asyncio.Queue()

                    async def bridge_callback(msg):
                        await progress_queue.put(msg)

                    processing_task = asyncio.create_task(
                        translator_service.process_docx_async_safe(
                            temp_docx_source, 
                            intermediate_docx_target, 
                            source_nllb_code, 
                            target_code,
                            status_callback=bridge_callback  # <--- CRITICAL FIX: Passing the callback
                        )
                    )

                    # 4. Stream updates from the queue while the task runs
                    try:
                        while not processing_task.done():
                            try:
                                update = await asyncio.wait_for(progress_queue.get(), timeout=0.1)
                                yield update
                            except asyncio.TimeoutError:
                                continue 
                        
                        # Process any remaining messages
                        while not progress_queue.empty():
                            yield await progress_queue.get()

                        # Check for errors
                        await processing_task 

                    except (GeneratorExit, asyncio.CancelledError, Exception) as e:
                        print(f"⚠️ Cancelling PDF-to-DOCX translation task due to: {type(e).__name__}")
                        processing_task.cancel()
                        raise e
                    
                    if output_format == 'pdf':
                        yield {"type": "status", "message": "Converting translated document back to PDF..."}
                        try:
                            await translator_service.convert_docx_to_pdf(intermediate_docx_target, target_path)
                            generated_files.append(target_path)
                        except Exception as e:
                            print(f"PDF Conversion Failed: {e}")
                            yield {"type": "status", "message": "PDF generation failed. Returning DOCX instead."}
                            generated_files.append(intermediate_docx_target)
                    else:
                        # User asked for DOCX, just return the translated DOCX
                        generated_files.append(intermediate_docx_target)
                
        # 4. Fallback or Text Mode Logic
        if not is_replica_mode:
            yield {"type": "status", "message": "Using Standard Text Translation..."}
            
            # Load text if needed
            if is_file_input and not source_text_for_detection: 
                source_text = _load_and_extract_text(local_file_path, file_content_type)
            elif text_content:
                source_text = text_content
            else:
                source_text = source_text_for_detection 
                if is_file_input: source_text = _load_and_extract_text(local_file_path, file_content_type)
            
            # Split Text
            text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
            chunks_text = text_splitter.split_text(source_text)
            
            translations_joined = {}
            total_chunks = len(chunks_text)
            
            # --- UPDATED: Granular Progress Loop for Text Mode ---
            semaphore = asyncio.Semaphore(5) # Limit concurrent GPU requests

            for target_lang in target_languages:
                target_code = TARGET_LANGUAGE_CODE_MAP.get(target_lang.lower())
                
                # 1. Create all tasks for this language
                tasks = []
                for i, chunk in enumerate(chunks_text):
                    tasks.append(
                        _translate_text_task(
                            lang=target_lang,
                            chunk_content=chunk,
                            chunk_index=i,
                            semaphore=semaphore,
                            source_nllb_code=source_nllb_code,
                            explicit_target_code=target_code
                        )
                    )
                
                # 2. Process as they complete to update progress bar
                results_bucket = [None] * total_chunks
                completed_count = 0
                
                yield {"type": "status", "message": f"Starting translation to {target_lang}..."}
                
                for future in asyncio.as_completed(tasks):
                    lang, index, translated_text = await future
                    results_bucket[index] = translated_text
                    completed_count += 1
                    
                    # Yield progress
                    progress = completed_count / total_chunks
                    yield {
                        "type": "progress",
                        "value": progress,
                        "message": f"Translating {target_lang}: Batch {completed_count}/{total_chunks}"
                    }

                # 3. Join results
                translations_joined[target_lang] = "\n\n".join(results_bucket)

            # Save Files
            yield {"type": "status", "message": "Generating output files..."}
            for lang, text in translations_joined.items():
                fname = f"translated_{lang}.{output_format}"
                fpath = os.path.join(temp_dir, fname)
                if output_format == 'docx': _save_to_docx({lang: text}, fpath)
                elif output_format == 'xlsx': _save_to_xlsx({lang: text}, fpath)
                else: _save_to_pdf({lang: [text]}, fpath)
                generated_files.append(fpath)

        # 5. Package and Upload
        yield {"type": "status", "message": "Packaging results..."}
        
        final_output_path = ""
        if len(generated_files) == 1:
            final_output_path = generated_files[0]
        else:
            zip_name = "translated_files.zip"
            final_output_path = os.path.join(temp_dir, zip_name)
            _create_zip_archive(generated_files, final_output_path)
            
        final_bucket = storage_client.bucket(os.getenv("GCS_TRANSLATIONS_BUCKET"))
        destination_blob_name = f"translations/{user_id}/{uuid.uuid4()}_{os.path.basename(final_output_path)}"
        
        blob = final_bucket.blob(destination_blob_name)
        blob.upload_from_filename(final_output_path)
        
        file_name = os.path.basename(final_output_path)
        download_url = blob.generate_signed_url(
            version="v4", expiration=timedelta(hours=1), method="GET",
            response_disposition=f"attachment; filename=\"{file_name}\""
        )
        
        yield {"type": "download_ready", "url": download_url, "filename": file_name}

    except Exception as e:
        print(f"❌ Error: {e}")
        yield {"type": "error", "message": str(e)}
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)

def split_text_safely(text: str, chunk_size: int = 600) -> List[str]:
    """
    Splits text into chunks respecting sentence boundaries for ALL MAJOR SCRIPTS.
    Uses Explicit Unicode Capture Groups to ensure no delimiter is missed.
    """
    # 1. Define delimiters using explicit Unicode for safety
    # \u0964 = Devanagari Danda (।) - Hindi/Awadhi/Marathi/Bengali
    # \u0965 = Double Danda (॥) - Sanskrit
    # \u06D4 = Urdu Full Stop (۔)
    # \u061F = Arabic Question Mark (؟)
    # \u104A\u104B = Myanmar punctuation
    # \u3002\uff01\uff1f = CJK punctuation
    # \u1362 = Ethiopic
    
    delimiters = r'([.!?\u0964\u0965\u06D4\u061F\u1362\u104B\u104A\u0F0D\u17D4\u0589\u3002\uff01\uff1f;])'
    
    # 2. Split keeping the delimiters (Capture Group)
    # Result looks like: ['Sentence', '।', 'Next sentence', '?', '']
    parts = re.split(delimiters, text)
    
    sentences = []
    current_sent = ""
    
    # 3. Reconstruct sentences by attaching delimiters back to text
    for part in parts:
        if not part: 
            continue
            
        # If this part is a delimiter, append it to the current sentence and finalize it
        if re.match(delimiters, part):
            current_sent += part
            sentences.append(current_sent.strip())
            current_sent = ""
        else:
            # Otherwise, it's text. If we had a previous hanging sentence (rare), push it.
            if current_sent:
                sentences.append(current_sent.strip())
            current_sent = part
            
    # Catch any remaining text (e.g. text without a final punctuation)
    if current_sent:
        sentences.append(current_sent.strip())

    # 4. Group sentences into chunks of max `chunk_size`
    chunks = []
    current_chunk = []
    current_length = 0
    
    for sentence in sentences:
        if not sentence:
            continue
            
        sent_len = len(sentence)
        
        # If sentence fits, add it
        if current_length + sent_len <= chunk_size:
            current_chunk.append(sentence)
            current_length += sent_len + 1 # +1 for space
            
        # If it doesn't fit, push current chunk and start new
        else:
            if current_chunk:
                chunks.append(" ".join(current_chunk))
                current_chunk = []
                current_length = 0
            
            # EDGE CASE: A single sentence is massive (larger than limit)
            # We MUST split it, but we do it safely to avoid losing chars
            if sent_len > chunk_size:
                # Recursive split or simple chunking if truly massive
                for i in range(0, sent_len, chunk_size):
                    chunks.append(sentence[i:i + chunk_size])
            else:
                current_chunk.append(sentence)
                current_length = sent_len + 1
        
    if current_chunk:
        chunks.append(" ".join(current_chunk))
        
    return chunks

async def run_realtime_text_translation(
    text_content: str,
    source_language: str,
    target_languages: List[str]
) -> AsyncGenerator[Dict[str, Any], None]:
    """
    Dedicated function for real-time text streaming.
    Uses regex-based sentence splitting to handle long paragraphs without context loss.
    """
    try:
        # 1. Detect Source Language Code
        if source_language == "auto":
            try:
                # Detect from first 500 chars
                detected_code = await detect_source_language(text_content[:500]) 
                source_nllb_code = detected_code

                iso_code = NLLB_TO_MADLAD_MAP.get(detected_code, detected_code)

                readable_name = detected_code

                found_name = next((name for name, code in TARGET_LANGUAGE_CODE_MAP.items() if code == iso_code), None)

                if found_name:
                    # Capitalize the name (e.g., "hindi" -> "Hindi")
                    readable_name = found_name.title()

                yield {"type": "status", "message": f"Detected language: {readable_name}"}
            except Exception as e:
                print(f"Detection failed: {e}")
                source_nllb_code = "eng_Latn"
        else:
            source_nllb_code = TARGET_LANGUAGE_CODE_MAP.get(source_language.lower(), "eng_Latn")

        # 2. SAFE SPLITTING
        # Use our custom regex splitter with a safe limit (1000 chars)
        chunks_text = split_text_safely(text_content, chunk_size=500)
        total_chunks = len(chunks_text)

        # 3. Process Translations
        # Limit concurrency to 5 to prevent GPU Overload
        semaphore = asyncio.Semaphore(5) 

        for target_lang in target_languages:
            target_code = TARGET_LANGUAGE_CODE_MAP.get(target_lang.lower())
            
            if not target_code:
                yield {"type": "error", "message": f"Unsupported language: {target_lang}"}
                continue

            # Create tasks for all chunks
            tasks = []
            for i, chunk in enumerate(chunks_text):
                tasks.append(
                    _translate_text_task(
                        lang=target_lang,
                        chunk_content=chunk,
                        chunk_index=i,
                        semaphore=semaphore,
                        source_nllb_code=source_nllb_code,
                        explicit_target_code=target_code
                    )
                )
            
            # STRICT ORDERING BUFFER
            # Ensures Chunk 1 always arrives before Chunk 2 in the frontend
            results_buffer = {}
            next_expected_index = 0
            completed_count = 0

            for future in asyncio.as_completed(tasks):
                lang, index, translated_text = await future
                completed_count += 1
                
                # Store result in buffer
                results_buffer[index] = translated_text
                
                # Yield only when the NEXT expected chunk is ready
                while next_expected_index in results_buffer:
                    ordered_text = results_buffer[next_expected_index]
                    
                    yield {
                        "type": "text_chunk",
                        "chunk_index": next_expected_index,
                        "text": ordered_text,
                        "target_lang": lang,
                        "progress": (completed_count / total_chunks) * 100
                    }
                    
                    # Clean up and move pointer
                    del results_buffer[next_expected_index]
                    next_expected_index += 1

        yield {"type": "complete", "message": "Translation finished"}

    except Exception as e:
        print(f"❌ Realtime Translation Error: {e}")
        yield {"type": "error", "message": str(e)}
