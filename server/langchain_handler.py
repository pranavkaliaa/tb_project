import os
import re
from langchain_core.output_parsers import JsonOutputParser,StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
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
from langchain_ollama import ChatOllama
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

PRETRAINED_MODEL_PATH = "lid.218e.bin"  # Ensure this file is in your root directory
fasttext_model = None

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

def detect_language_fasttext(text: str) -> str:
    """
    Detects language using FastText with a 'Script Mismatch Guard'.
    If text is Latin-based but model predicts non-Latin (e.g., Chinese), it forces English.
    """
    if not fasttext_model:
        return "eng_Latn"
    
    # 1. Clean the text: Remove newlines and excess whitespace
    clean_text = text.replace("\n", " ").strip()
    
    # Safety: If text is too short, FastText guesses randomly. Default to English.
    if not clean_text or len(clean_text) < 20:
        return "eng_Latn"

    try:
        # 2. PRE-CHECK: Calculate "Latin Density"
        # Count how many characters are A-Z (standard Latin alphabet)
        latin_chars = sum(1 for c in clean_text if 'a' <= c.lower() <= 'z')
        total_chars = len(clean_text)
        
        # If > 50% of the text is Latin characters, we treat it as a Latin-script language
        is_mostly_latin = (latin_chars / total_chars) > 0.5

        # 3. Predict
        prediction = fasttext_model.predict(clean_text, k=1)
        label = prediction[0][0] # e.g., '__label__yue_Hant'
        score = prediction[1][0] # e.g., 0.85
        
        lang_code = label.replace("__label__", "")
        
        # 4. SCRIPT MISMATCH GUARD (The Fix)
        # If text is Latin-heavy, but prediction DOES NOT contain 'Latn' (e.g. yue_Hant, hin_Deva),
        # then the model is hallucinating. Force English.
        if is_mostly_latin and "Latn" not in lang_code:
            print(f"⚠️ Correction: Text is Latin-based but detected '{lang_code}'. Defaulting to 'eng_Latn'.")
            return "eng_Latn"

        # 5. Confidence Threshold
        # If the model is unsure (< 40% confidence), fallback to English
        if score < 0.4:
            return "eng_Latn"
            
        return lang_code

    except Exception as e:
        print(f"⚠️ Language detection error: {e}")
        return "eng_Latn"

try:
    nltk.data.find('tokenizers/punkt')
except LookupError:
    print("INFO: NLTK 'punkt' tokenizer not found. Attempting to download...")
    nltk.download('punkt')



# --- Global Clients and Models (Initialized once to be efficient) ---
llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.2, streaming=True)
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")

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
    json_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
    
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
        chain = prompt | ChatOpenAI(model="gpt-4o-mini", temperature=0) | StrOutputParser()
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
        relevant_docs = await retriever.ainvoke(input_text)
        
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
        chain = prompt | ChatOpenAI(model="gpt-4o-mini", temperature=0) | StrOutputParser()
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
        client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        
        # Refine the prompt based on conversation 
        dalle_prompt = await _generate_dalle_prompt_with_history(input_text, chat_history)
        
        # Generate the image
        response = await client.images.generate(model="dall-e-3", prompt=dalle_prompt, n=1, size="1024x1024")
        image_url = response.data[0].url

        # Download the image data
        async with httpx.AsyncClient() as http_client:
            image_response = await http_client.get(image_url)
            image_response.raise_for_status()
            image_data = image_response.content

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
    prompt_generation_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.3)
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
        chain = prompt | ChatOpenAI(model="gpt-4o-mini", temperature=0.2) | StrOutputParser()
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
    "acehnese (arabic script)": "ace_Arab",
    "acehnese (latin script)": "ace_Latn",
    "mesopotamian arabic": "acm_Arab",
    "ta’izzi-adeni arabic": "acq_Arab",
    "tunisian arabic": "aeb_Arab",
    "afrikaans": "afr_Latn",
    "south levantine arabic": "ajp_Arab",
    "akan": "aka_Latn",
    "albanian": "als_Latn",
    "amharic": "amh_Ethi",
    "north levantine arabic": "apc_Arab",
    "modern standard arabic": "arb_Arab",
    "modern standard arabic (romanized)": "arb_Latn",
    "najdi arabic": "ars_Arab",
    "moroccan arabic": "ary_Arab",
    "egyptian arabic": "arz_Arab",
    "assamese": "asm_Beng",
    "asturian": "ast_Latn",
    "awadhi": "awa_Deva",
    "central aymara": "ayr_Latn",
    "south azerbaijani": "azb_Arab",
    "north azerbaijani": "azj_Latn",
    "bashkir": "bak_Cyrl",
    "bambara": "bam_Latn",
    "balinese": "ban_Latn",
    "belarusian": "bel_Cyrl",
    "bemba": "bem_Latn",
    "bengali": "ben_Beng",
    "bhojpuri": "bho_Deva",
    "banjar (arabic script)": "bjn_Arab",
    "banjar (latin script)": "bjn_Latn",
    "standard tibetan": "bod_Tibt",
    "bosnian": "bos_Latn",
    "buginese": "bug_Latn",
    "bulgarian": "bul_Cyrl",
    "northern bai": "bzi_Latn",
    "catalan": "cat_Latn",
    "cebuano": "ceb_Latn",
    "czech": "ces_Latn",
    "chokwe": "cjk_Latn",
    "central kurdish": "ckb_Arab",
    "crimean tatar": "crh_Latn",
    "welsh": "cym_Latn",
    "danish": "dan_Latn",
    "german": "deu_Latn",
    "dinka": "din_Latn",
    "dyula": "dyu_Latn",
    "dzongkha": "dzo_Tibt",
    "greek": "ell_Grek",
    "english": "eng_Latn",
    "esperanto": "epo_Latn",
    "estonian": "est_Latn",
    "basque": "eus_Latn",
    "ewe": "ewe_Latn",
    "faroese": "fao_Latn",
    "fijian": "fij_Latn",
    "finnish": "fin_Latn",
    "fon": "fon_Latn",
    "french": "fra_Latn",
    "friulian": "fur_Latn",
    "nigerian fulfulde": "fuv_Latn",
    "west central oromo": "gaz_Latn",
    "scottish gaelic": "gla_Latn",
    "irish": "gle_Latn",
    "galician": "glg_Latn",
    "guarani": "grn_Latn",
    "gujarati": "guj_Gujr",
    "haitian creole": "hat_Latn",
    "hausa": "hau_Latn",
    "hebrew": "heb_Hebr",
    "hindi": "hin_Deva",
    "chhattisgarhi": "hne_Deva",
    "croatian": "hrv_Latn",
    "hungarian": "hun_Latn",
    "armenian": "hye_Armn",
    "igbo": "ibo_Latn",
    "ilocano": "ilo_Latn",
    "indonesian": "ind_Latn",
    "icelandic": "isl_Latn",
    "italian": "ita_Latn",
    "javanese": "jav_Latn",
    "japanese": "jpn_Jpan",
    "kabyle": "kab_Latn",
    "jingpho": "kac_Latn",
    "kamba": "kam_Latn",
    "kannada": "kan_Knda",
    "kashmiri (arabic script)": "kas_Arab",
    "kashmiri (devanagari script)": "kas_Deva",
    "georgian": "kat_Geor",
    "kazakh": "kaz_Cyrl",
    "kabiye": "kbp_Latn",
    "kabuverdianu": "kea_Latn",
    "mongolian (cyrillic)": "khk_Cyrl",
    "central khmer": "khm_Khmr",
    "kikuyu": "kik_Latn",
    "kinyarwanda": "kin_Latn",
    "kyrgyz": "kir_Cyrl",
    "kimbundu": "kmb_Latn",
    "kurdish (northern)": "kmr_Latn",
    "central kanuri (arabic script)": "knc_Arab",
    "central kanuri (latin script)": "knc_Latn",
    "kikongo": "kon_Latn",
    "korean": "kor_Hang",
    "lao": "lao_Laoo",
    "latvian": "lav_Latn",
    "ligurian": "lij_Latn",
    "limburgish": "lim_Latn",
    "lingala": "lin_Latn",
    "lithuanian": "lit_Latn",
    "lombard": "lmo_Latn",
    "luba-kasai": "lua_Latn",
    "ganda": "lug_Latn",
    "luo": "luo_Latn",
    "mizo": "lus_Latn",
    "luxembourgish": "ltz_Latn",
    "magahi": "mag_Deva",
    "maithili": "mai_Deva",
    "malayalam": "mal_Mlym",
    "marathi": "mar_Deva",
    "minangkabau (arabic script)": "min_Arab",
    "minangkabau (latin script)": "min_Latn",
    "macedonian": "mkd_Cyrl",
    "maltese": "mlt_Latn",
    "meiteilon (bengali script)": "mni_Beng",
    "mossi": "mos_Latn",
    "maori": "mri_Latn",
    "burmese": "mya_Mymr",
    "dutch": "nld_Latn",
    "norwegian nynorsk": "nno_Latn",
    "norwegian bokmål": "nob_Latn",
    "nepali": "npi_Deva",
    "northern sotho": "nso_Latn",
    "nuer": "nus_Latn",
    "nyanja": "nya_Latn",
    "occitan": "oci_Latn",
    "odia": "ory_Orya",
    "pangasinan": "pag_Latn",
    "pampanga": "pam_Latn",
    "punjabi": "pan_Guru",
    "papiamento": "pap_Latn",
    "pashto": "pbt_Arab",
    "persian": "pes_Arab",
    "malagasy": "plt_Latn",
    "polish": "pol_Latn",
    "portuguese": "por_Latn",
    "dari": "prs_Arab",
    "ayacucho quechua": "quy_Latn",
    "romanian": "ron_Latn",
    "rundi": "run_Latn",
    "russian": "rus_Cyrl",
    "sango": "sag_Latn",
    "sanskrit": "san_Deva",
    "santali": "sat_Olck",
    "sicilian": "scn_Latn",
    "shan": "shn_Mymr",
    "sinhala": "sin_Sinh",
    "slovak": "slk_Latn",
    "slovenian": "slv_Latn",
    "samoan": "smo_Latn",
    "shona": "sna_Latn",
    "sindhi": "snd_Arab",
    "somali": "som_Latn",
    "southern sotho": "sot_Latn",
    "spanish": "spa_Latn",
    "sardinian": "srd_Latn",
    "serbian": "srp_Cyrl",
    "swati": "ssw_Latn",
    "sundanese": "sun_Latn",
    "swedish": "swe_Latn",
    "swahili": "swh_Latn",
    "silesian": "szl_Latn",
    "tamil": "tam_Taml",
    "tamasheq (latin script)": "taq_Latn",
    "tamasheq (tifinagh script)": "taq_Tfng",
    "tatar": "tat_Cyrl",
    "telugu": "tel_Telu",
    "tajik": "tgk_Cyrl",
    "tagalog": "tgl_Latn",
    "thai": "tha_Thai",
    "tigrinya": "tir_Ethi",
    "tok pisin": "tpi_Latn",
    "tswana": "tsn_Latn",
    "tsonga": "tso_Latn",
    "turkmen": "tuk_Latn",
    "tumbuka": "tum_Latn",
    "turkish": "tur_Latn",
    "twi": "twi_Latn",
    "tamazight": "tzm_Tfng",
    "uyghur": "uig_Arab",
    "ukrainian": "ukr_Cyrl",
    "umbundu": "umb_Latn",
    "urdu": "urd_Arab",
    "northern uzbek": "uzn_Latn",
    "venetian": "vec_Latn",
    "vietnamese": "vie_Latn",
    "waray": "war_Latn",
    "wolof": "wol_Latn",
    "xhosa": "xho_Latn",
    "eastern yiddish": "ydd_Hebr",
    "yoruba": "yor_Latn",
    "cantonese": "yue_Hant",
    "chinese": "zho_Hans",
    "malay": "zsm_Latn",
    "zulu": "zul_Latn"
}

# 4. --- NEW: Map langdetect codes to NLLB codes ---
# Maps langdetect's output (e.g., 'hi') to NLLB codes (e.g., 'hin_Deva')
LANGDETECT_TO_NLLB_MAP = {
    'af': 'afr_Latn',
    'ak': 'aka_Latn',
    'am': 'amh_Ethi',
    'ar': 'arb_Arab',
    'as': 'asm_Beng',
    'az': 'azj_Latn',
    'be': 'bel_Cyrl',
    'bg': 'bul_Cyrl',
    'bn': 'ben_Beng',
    'bs': 'bos_Latn',
    'ca': 'cat_Latn',
    'cs': 'ces_Latn',
    'cy': 'cym_Latn',
    'da': 'dan_Latn',
    'de': 'deu_Latn',
    'el': 'ell_Grek',
    'en': 'eng_Latn',
    'eo': 'epo_Latn',
    'es': 'spa_Latn',
    'et': 'est_Latn',
    'eu': 'eus_Latn',
    'fa': 'pes_Arab',
    'fi': 'fin_Latn',
    'fo': 'fao_Latn',
    'fr': 'fra_Latn',
    'ga': 'gle_Latn',
    'gl': 'glg_Latn',
    'gu': 'guj_Gujr',
    'ha': 'hau_Latn',
    'he': 'heb_Hebr',
    'hi': 'hin_Deva',
    'hr': 'hrv_Latn',
    'ht': 'hat_Latn',
    'hu': 'hun_Latn',
    'hy': 'hye_Armn',
    'tk': 'tuk_Latn',
    'id': 'ind_Latn',
    'ig': 'ibo_Latn',
    'is': 'isl_Latn',
    'it': 'ita_Latn',
    'ja': 'jpn_Jpan',
    'jv': 'jav_Latn',
    'ka': 'kat_Geor',
    'kk': 'kaz_Cyrl',
    'km': 'khm_Khmr',
    'kn': 'kan_Knda',
    'ko': 'kor_Hang',
    'ku': 'kmr_Latn', # Kurdish (Northern)
    'ky': 'kir_Cyrl',
    'lb': 'ltz_Latn',
    'lg': 'lug_Latn',
    'lo': 'lao_Laoo',
    'lt': 'lit_Latn',
    'lv': 'lav_Latn',
    'mg': 'plt_Latn',
    'mk': 'mkd_Cyrl',
    'ml': 'mal_Mlym',
    'mn': 'khk_Cyrl',
    'mr': 'mar_Deva',
    'ms': 'zsm_Latn',
    'mt': 'mlt_Latn',
    'my': 'mya_Mymr',
    'ne': 'npi_Deva',
    'nl': 'nld_Latn',
    'nn': 'nno_Latn',
    'no': 'nob_Latn',
    'ny': 'nya_Latn',
    'or': 'ory_Orya',
    'pa': 'pan_Guru',
    'pl': 'pol_Latn',
    'ps': 'pbt_Arab',
    'pt': 'por_Latn',
    'ro': 'ron_Latn',
    'ru': 'rus_Cyrl',
    'rw': 'kin_Latn',
    'sd': 'snd_Arab',
    'si': 'sin_Sinh',
    'sk': 'slk_Latn',
    'sl': 'slv_Latn',
    'sm': 'smo_Latn',
    'sn': 'sna_Latn',
    'so': 'som_Latn',
    'sq': 'als_Latn', # UPDATED: 'sq' maps to 'als_Latn' (Tosk Albanian) in FLORES-200
    'sr': 'srp_Cyrl',
    'ss': 'ssw_Latn',
    'st': 'sot_Latn',
    'su': 'sun_Latn',
    'sv': 'swe_Latn',
    'sw': 'swh_Latn',
    'ta': 'tam_Taml',
    'te': 'tel_Telu',
    'tg': 'tgk_Cyrl',
    'th': 'tha_Thai',
    'ti': 'tir_Ethi',
    'tl': 'tgl_Latn', # Tagalog
    'tn': 'tsn_Latn',
    'tr': 'tur_Latn',
    'ts': 'tso_Latn',
    'tt': 'tat_Cyrl',
    'ug': 'uig_Arab',
    'uk': 'ukr_Cyrl',
    'ur': 'urd_Arab',
    'uz': 'uzn_Latn',
    'vi': 'vie_Latn',
    'xh': 'xho_Latn',
    'yi': 'ydd_Hebr',
    'yo': 'yor_Latn',
    'zh-cn': 'zho_Hans', # Chinese (Simplified) 
    'zu': 'zul_Latn',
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

    # 1. Get the NLLB code for the TARGET language
    if explicit_target_code:
        target_lang_code = explicit_target_code
    else:
        target_lang_code = TARGET_LANGUAGE_CODE_MAP.get(lang.lower())
    
    if not target_lang_code:
        print(f"❌ No language code found for '{lang}'. Skipping.")
        failed_text = f"[--- TRANSLATION FAILED: UNSUPPORTED LANGUAGE '{lang}' ---]"
        return (lang, chunk_index, failed_text)

    # 2. Prepare the request payload
    payload = {
        "text": chunk_content,
        "target_language_code": target_lang_code,
        "source_language_code": source_nllb_code 
    }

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

async def _translate_text_streaming(
    chunks: List[Document], 
    target_languages: List[str], 
    source_nllb_code: str  # <-- NEW: Receive detected source language
) -> AsyncGenerator[Dict[str, Any], None]:
    """
    Translates all document chunks for all target languages in parallel.
    This function calls the `_translate_text_task` helper to perform the work.
    
    It yields progress updates for the WebSocket connection.
    """
    if not NLLB_SERVER_URL:
        print("❌ FATAL: NLLB_SERVER_URL is not set in your .env file.")
        yield {"type": "error", "message": "Translation server is not configured."}
        return

    total_chunks = len(chunks)
    total_tasks = total_chunks * len(target_languages)
    
    # This dictionary will store the translated chunks in the correct order
    # e.g., translations['Hindi'][0] = "translated chunk 0"
    translations = {lang: [None] * total_chunks for lang in target_languages}
    
    # Set how many requests to send to your GPU server at once.
    # Start with a low number (like 5) and increase it if your server can handle more.
    CONCURRENCY_LIMIT = 2
    semaphore = asyncio.Semaphore(CONCURRENCY_LIMIT)

    # 1. Create a list of all tasks to run
    tasks = []
    for lang in target_languages:
        for chunk_index, chunk in enumerate(chunks):
            tasks.append(
                _translate_text_task(
                    lang, 
                    chunk.page_content, 
                    chunk_index, 
                    semaphore,
                    source_nllb_code  # <-- NEW: Pass code to task
                )
            )

    # 2. Execute tasks in parallel and yield progress as they complete
    completed_tasks = 0
    yield {
        "type": "status", 
        "message": f"Starting {total_tasks} translation tasks..."
    }
    
    for task_future in asyncio.as_completed(tasks):
        # Wait for the *next* task to finish, whichever one it is
        lang, chunk_index, translated_text = await task_future
        
        # Store the result in the correct slot
        translations[lang][chunk_index] = translated_text
        
        # Report progress back to the frontend
        completed_tasks += 1
        progress_percentage = completed_tasks / total_tasks
        yield {
            "type": "progress", 
            "status": "Translating...", 
            "value": progress_percentage, 
            "message": f"Completed {completed_tasks}/{total_tasks} tasks"
        }
        
    # 3. All tasks are done. Send the final results.
    yield {"type": "status", "message": "All tasks complete. Assembling translations..."}
    
    # Send the final dictionary of chunk lists
    yield {"type": "complete", "translations": translations}

async def _translate_batch_texts(
    texts: List[str],
    source_lang_code: str,
    target_lang_code: str
) -> List[str]:
    """
    Bridge function called by the ReplicaTranslator to translate a list of paragraphs/cells.
    """
    semaphore = asyncio.Semaphore(10) # Higher concurrency for small cells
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
                
                detected_code = detect_language_fasttext(text_for_detection_cleaned)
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
                target_code = TARGET_LANGUAGE_CODE_MAP.get(target_lang.lower())
                if not target_code:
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
                detected_code = detect_language_fasttext(text_content[:500]) 
                source_nllb_code = detected_code
                yield {"type": "status", "message": f"Detected language: {detected_code}"}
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
