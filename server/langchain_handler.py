import os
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
from datetime import datetime

#translation imports
import tempfile 
import shutil   
import zipfile  
import io       
import asyncio
from openpyxl import Workbook  
from docx import Document as PythonDocxDocument  
from reportlab.lib.pagesizes import letter  
from reportlab.pdfgen import canvas  
from reportlab.lib.utils import simpleSplit  
from reportlab.pdfbase import pdfmetrics  
from reportlab.pdfbase.ttfonts import TTFont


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

#ollama connections
gpu_url = os.getenv("YOUR_GPU_SERVER_URL")
apikey = os.getenv("OLLAMA_API_KEY")
your_headers = {
    "X-API-Key": apikey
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
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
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


#translation core logic

def create_translation_chain() -> Any:
    """Creates a chain specifically for high-quality translation using Ollama."""
    # This prompt instructs the LLM to focus *only* on translation.
    prompt_template = ChatPromptTemplate.from_messages([
        ("system", "You are an expert translator. Translate the following text into {target_language}. Provide ONLY the translation, with no extra commentary, explanations, or conversational phrases like 'Here is the translation:'. Just return the translated text."),
        ("human", "{text}")
    ])
    
    # Use Ollama as specified in the documentation 
    # Make sure "gpt-oss:20b" model is pulled and served via Ollama
    translator_model = ChatOllama(model="gpt-oss:20b", base_url=gpu_url,client_kwargs={"headers":your_headers}, temperature=0.1) 
    
    return prompt_template | translator_model | StrOutputParser()

def _get_document_loader(file_path: str, content_type: str) -> Any:
    """Returns the correct LangChain document loader based on MIME type."""
    if content_type == "application/pdf":
        return PyPDFLoader(file_path) # [cite: 12]
    elif content_type in ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"]:
        return Docx2txtLoader(file_path) # [cite: 11]
    elif content_type in ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"]:
        return UnstructuredExcelLoader(file_path, mode="elements") # [cite: 13]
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

async def _translate_text(text: str, target_languages: List[str]) -> Dict[str, str]:
    """Translates a block of text into multiple languages concurrently."""
    translation_chain = create_translation_chain()
    tasks = []
    
    # Create an async task for each language translation
    for lang in target_languages:
        tasks.append(translation_chain.ainvoke({"text": text, "target_language": lang}))
        
    # Run all translation tasks in parallel
    results = await asyncio.gather(*tasks)
    
    # Return a dictionary like {'Spanish': 'Hola...', 'French': 'Bonjour...'}
    return {lang: result for lang, result in zip(target_languages, results)}

def _save_to_xlsx(translations: Dict[str, str], file_path: str):
    """Saves translations to an Excel file, each language on a new sheet."""
    # [cite: 21]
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

def _save_to_pdf(translations: Dict[str, str], file_path: str):
    """Saves translations to a PDF file, each language on a new page."""
    # NOTE: For multi-language support, you MUST have a font file that
    # supports all the characters (e.g., DejaVuSans.ttf).
    # Download it and place it in your project directory.
    try:
        pdfmetrics.registerFont(TTFont('NotoSansDevanagari-Regular', 'NotoSansDevanagari-Regular.ttf'))
        FONT_NAME = 'NotoSansDevanagari-Regular'
    except:
        print("⚠️ WARNING: NotoSansDevanagari-Regular.ttf not found. Using default Helvetica. Special characters may not render.")
        FONT_NAME = 'Helvetica'

    c = canvas.Canvas(file_path, pagesize=letter)
    width, height = letter
    margin = 50
    text_width = width - 2 * margin
    
    for lang, text in translations.items():
        c.setFont(FONT_NAME, 16)
        c.drawString(margin, height - margin, lang)
        c.setFont(FONT_NAME, 10)
        
        y = height - margin - 30
        for line in text.split('\n'):
            wrapped_lines = simpleSplit(line, FONT_NAME, 10, text_width)
            if not wrapped_lines: wrapped_lines = ['']
            
            for wrap_line in wrapped_lines:
                if y < margin + 20: # Page break
                    c.showPage()
                    c.setFont(FONT_NAME, 16)
                    c.drawString(margin, height - margin, f"{lang} (continued)")
                    c.setFont(FONT_NAME, 10)
                    y = height - margin - 30
                
                c.drawString(margin, y, wrap_line)
                y -= 12
        
        c.showPage() # New page for next language
    c.save()

def _create_zip_archive(files: List[str], zip_path: str) -> str:
    """Creates a zip archive from a list of file paths."""
    # [cite: 48]
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for file in files:
            zipf.write(file, arcname=os.path.basename(file))
    return zip_path

async def run_translation_workflow(
    target_languages: List[str],
    output_format: str,
    text_content: str = None,
    file_path: str = None,
    file_content_type: str = None
) -> str:
    """
    Main orchestrator for the translation process.
    Returns the file path to the final artifact (e.g., 'result.zip', 'result.pdf').
    """
    if not text_content and not file_path:
        raise ValueError("Either text_content or file_path must be provided.")
        
    # 1. Get Source Text
    if text_content:
        source_text = text_content
    else:
        source_text = _load_and_extract_text(file_path, file_content_type)

    # 2. Translate Text
    translations = await _translate_text(source_text, target_languages)
    
    # 3. Format and Save Output
    temp_dir = tempfile.mkdtemp()
    
    try:
        # Case 1: XLSX format (always a single file) [cite: 21]
        if output_format == "xlsx":
            output_file_path = os.path.join(temp_dir, "translation.xlsx")
            _save_to_xlsx(translations, output_file_path)
            return output_file_path

        # Case 2: Single language (always a single file)
        if len(target_languages) == 1:
            file_name = f"translation.{output_format}"
            output_file_path = os.path.join(temp_dir, file_name)
            if output_format == "docx":
                _save_to_docx(translations, output_file_path)
            elif output_format == "pdf":
                _save_to_pdf(translations, output_file_path)
            return output_file_path

        # Case 3: Multiple languages for PDF/DOCX (requires ZIP) [cite: 19, 20]
        else:
            individual_files = []
            for lang, text in translations.items():
                file_name = f"translation_{lang}.{output_format}"
                file_path = os.path.join(temp_dir, file_name)
                
                if output_format == "docx":
                    _save_to_docx({lang: text}, file_path)
                elif output_format == "pdf":
                    _save_to_pdf({lang: text}, file_path)
                
                individual_files.append(file_path)
            
            zip_file_path = os.path.join(temp_dir, "translations.zip")
            _create_zip_archive(individual_files, zip_file_path)
            return zip_file_path # Return path to zip file

    except Exception as e:
        shutil.rmtree(temp_dir)
        print(f"❌ Error during file formatting: {e}")
        raise