import os
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_core.prompts import ChatPromptTemplate
from dotenv import load_dotenv
load_dotenv()
openai_api_key = os.getenv("OPENAI_API_KEY")
_vector_store_instance = None
MONGO_URI = os.getenv('MONGO_URI')
DB_NAME = os.getenv('DB_NAME')
VECTOR_COLLECTION_NAME = "temp_vector_store" # Or get from env if you prefer
VECTOR_INDEX_NAME = "vector_index"

def get_llm(model="gpt-4o-2024-08-06"):
    return ChatOpenAI(
        api_key=openai_api_key,
        model=model,
    )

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
        _vector_store_instance = MongoDBAtlasVectorSearch.from_connection_string(
            connection_string=MONGO_URI,
            namespace=f"{DB_NAME}.{VECTOR_COLLECTION_NAME}",
            embedding=OpenAIEmbeddings(model="text-embedding-3-small", api_key=openai_api_key),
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