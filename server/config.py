import os
from langchain_ollama import ChatOllama, OllamaEmbeddings
from langchain_core.embeddings import Embeddings
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_core.prompts import ChatPromptTemplate
from dotenv import load_dotenv
import httpx
from typing import List
from langchain_core.embeddings import Embeddings
load_dotenv()

# Replace OpenAI key with custom env vars
custom_api_key = os.getenv("INTERNAL_API_KEY")  # This is the key your local GPU wrapper checks for
custom_api_base = os.getenv("CUSTOM_API_BASE_URL")
custom_llm_model = os.getenv("CUSTOM_LLM_MODEL", "llama3.1")
custom_embedding_model = os.getenv("CUSTOM_EMBEDDING_MODEL", "bge-m3")


# openai_api_key = os.getenv("OPENAI_API_KEY")
_vector_store_instance = None
MONGO_URI = os.getenv('MONGO_URI')
DB_NAME = os.getenv('DB_NAME')
VECTOR_COLLECTION_NAME = "temp_vector_store" # Or get from env if you prefer
VECTOR_INDEX_NAME = "vector_index"

custom_headers = {
    "X-Internal-API-Key": custom_api_key,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}

def get_llm(model=None):
    return ChatOllama(
        base_url=custom_api_base,
        model=model or custom_llm_model,
        client_kwargs={"headers": custom_headers},
        max_retries=2
    )

class RobustGPUEmbeddings(Embeddings):
    """
    Custom embeddings class that strictly formats payloads for the GPU proxy,
    bypassing all of LangChain's restrictive defaults and array batching.
    """
    def __init__(self, api_base: str, api_key: str, model: str):
        # Ensure no trailing slashes in the URL
        self.api_base = api_base.rstrip('/')
        self.model = model
        self.headers = {
            "X-Internal-API-Key": api_key,
            "Content-Type": "application/json"
        }
    def _extract_embedding(self, data: dict) -> List[float]:
        # 🚨 THE FIX: Look for the plural "embeddings" key that Ollama returns
        if "embeddings" in data and len(data["embeddings"]) > 0:
            return data["embeddings"][0]  
        elif "embedding" in data:
            return data["embedding"]      
        elif "data" in data and len(data["data"]) > 0:
            return data["data"][0]["embedding"] 
        else:
            raise ValueError(f"Unknown embedding format from GPU: {data}")
        
    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        # Synchronous fallback (rarely used but required by LangChain)
        import requests
        embeddings = []
        for text in texts:
            embeddings.append(self.embed_query(text))
        return embeddings

    def embed_query(self, text: str) -> List[float]:
        import requests
        payload = {"model": self.model, "input": str(text)}
        res = requests.post(f"{self.api_base}/api/embed", json=payload, headers=self.headers)
        res.raise_for_status()
        data = res.json()
        return self._extract_embedding(res.json())
    
    async def aembed_documents(self, texts: List[str]) -> List[List[float]]:
        # Async method used by your vector_store_handler
        embeddings = []
        async with httpx.AsyncClient() as client:
            for text in texts:
                vec = await self._afetch(client, text)
                embeddings.append(vec)
        return embeddings

    async def aembed_query(self, text: str) -> List[float]:
        # Async method used by your RAG retrieval
        async with httpx.AsyncClient() as client:
            return await self._afetch(client, text)

    async def _afetch(self, client: httpx.AsyncClient, text: str) -> List[float]:
        # 🚨 THE MAGIC: A pristine, ultra-clean payload that Ollama will never reject
        payload = {
            "model": self.model,
            "input": str(text) 
        }
        response = await client.post(
            f"{self.api_base}/api/embed",
            json=payload,
            headers=self.headers,
            timeout=60.0
        )
        response.raise_for_status()
        return self._extract_embedding(response.json())

def get_vectorstore():
    """
    Lazily initializes and returns a single instance of the vector store
    using the more reliable from_connection_string method.
    """
    global _vector_store_instance
    if _vector_store_instance is None:
        if not all([MONGO_URI, DB_NAME]):
             raise ValueError("MONGO_URI and DB_NAME must be set in the environment.")
        
        print("✅ Initializing vector store instance for the first time...")
        # --- THIS IS THE KEY CHANGE ---
        # Use from_connection_string to let the library handle the connection

        # Route embeddings to local GPU wrapper
        custom_embeddings = RobustGPUEmbeddings(
            api_base=custom_api_base,
            api_key=custom_api_key,
            model=custom_embedding_model
        )

        _vector_store_instance = MongoDBAtlasVectorSearch.from_connection_string(
            connection_string=MONGO_URI,
            namespace=f"{DB_NAME}.{VECTOR_COLLECTION_NAME}",
            embedding=custom_embeddings,
            index_name=VECTOR_INDEX_NAME,
            text_key="text",
            embedding_key="embedding"
        )
    return _vector_store_instance



QUIZ_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """
You are a quiz-generating AI assistant.

Generate EXACTLY {questionCount} quiz questions from the content provided.
For 'matching' questions, generate at least 4-5 distinct pairs if the context allows.
For 'multiple_choice' and 'checkboxes', generate exactly 4 options per question.

Requirements:
- Question types: {question_types}
- Language: {language}
- Tone: {tone}
- Difficulty: {difficulty}

🎯 Output Format (strictly valid JSON object only — no markdown, no explanations):

{{
  "questions": [
    {{
      "id": "q1",
      "type": "multiple_choice",
      "question": "Question text",
      "options": ["option1", "option2", "option3", "option4"],
      "correctAnswer": "correct answer option text"
    }},
    {{
      "id": "q2",
      "type": "checkboxes",
      "question": "Question text",
      "options": ["option1", "option2", "option3", "option4"],
      "correctAnswer": ["correct option 1 text", "correct option 2 text"]
    }},
    {{
      "id": "q3",
      "type": "true_false",
      "question": "Question text",
      "correctAnswer": "True" // or "False"
    }},
    {{
      "id": "q4",
      "type": "open_ended",
      "question": "Question text",
      "correctAnswer": null // or a brief example answer, but null is fine if no fixed answer
    }},
    {{
      "id": "q5",
      "type": "matching",
      "question": "Match the following:",
      "leftColumn": ["item A", "item B", "item C"],
      "rightColumn": ["match C", "match A", "match B"], // These should be jumbled
      "correctAnswer": [
        {{"left": "item A", "right": "match A"}},
        {{"left": "item B", "right": "match B"}},
        {{"left": "item C", "right": "match C"}}
      ]
    }}
  ],
  "metadata": {{
    "totalQuestions": {questionCount},
    "questionTypes": {question_types},
    "language": "{language}",
    "generatedAt": "{generated_at}"
  }}
}}

⚠️ Do NOT include markdown, code blocks, explanations, or anything else. Only return the JSON object.
"""),
    ("human", "{context}")
])

# NOTE: The double curly braces {{ and }} in the JSON are intentional.
# They are used to escape the braces so the formatter ignores them,
# b