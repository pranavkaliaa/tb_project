import json
import asyncio
import uuid
from datetime import datetime, timezone
from config import get_llm, QUIZ_PROMPT,get_vectorstore
from typing import List, Dict, Any
from langchain_core.output_parsers import JsonOutputParser

async def generate_quiz_from_content(
    content: str,
    questionCount: int,
    tone: str,
    difficulty: str,
    language: str,
    question_types: List[str]
) -> Dict[str, Any]:
    """
    Generates a quiz by invoking an LLM with the provided content and parameters.
    This function ONLY talks to the LLM.
    """
    if not content or not content.strip():
        raise ValueError("Content for quiz generation cannot be empty.")
    
    print(f"✅ Generating {questionCount} question(s) from a content chunk...")

    llm = get_llm()
    # 1. Initialize the robust JSON parser
    parser = JsonOutputParser()

    # 2. CRITICAL FIX: Convert the Python list to a strict JSON string
    # This prevents Python from injecting single quotes into the prompt
    question_types_str = json.dumps(question_types)

    # 3. Build the modern LCEL chain (Prompt -> LLM -> Parser)
    chain = QUIZ_PROMPT | llm | parser

    try:
        # ainvoke automatically formats the prompt, calls the LLM, and parses the JSON
        quiz_dict = await chain.ainvoke({
            "questionCount": questionCount,
            "question_types": question_types_str, # Use the safe string here
            "language": language,
            "tone": tone,
            "difficulty": difficulty,
            "context": content, 
            "generated_at": datetime.now(timezone.utc).isoformat()
        })
        
        return quiz_dict
        
    except Exception as e:
        print(f"ERROR: LLM JSON Output Parsing failed: {e}")
        # Optionally return a fallback dictionary or re-raise the error so the reducing step can skip it
        return {"questions": []}

async def generate_quiz_with_rag(
    content_id: str,
    question_count: int,
    question_types: List[str],
    language: str,
    tone: str,
    difficulty: str,
) -> Dict[str, Any]:
    """
    Generates a quiz using a RAG approach. It retrieves relevant context for each question
    before asking the LLM to generate it. This is the new core logic.
    """
    print(f"🚀 Starting RAG quiz generation for content_id: {content_id}")

    # 1. Initialize the vector store to perform searches
    vector_store = get_vectorstore()

    # 2. Retrieve relevant document chunks
    # We perform ONE similarity search to find the most relevant and diverse chunks of text
    # from the user's document to base our questions on.
    # We fetch more chunks than needed (k = question_count * 2) to ensure variety.
    print(f"🔍 Searching for relevant chunks with request_id: {content_id}...")
    await asyncio.sleep(4)
    retrieved_docs = await vector_store.asimilarity_search(
        query="Key concepts and important information from the document.",
        k=question_count * 2,
        pre_filter={"request_id": content_id} # IMPORTANT: Filter to only this user's document
    )

    if not retrieved_docs:
        raise ValueError(f"No content found in vector store for request_id: {content_id}")
    
    print(f"✅ Retrieved {len(retrieved_docs)} relevant chunks for quiz generation.")

    # 3. "Map" Step: Create concurrent tasks to generate one question per retrieved chunk
    tasks = []
    for doc in retrieved_docs:
        if len(tasks) >= question_count:
            break  # Stop once we have enough tasks for the desired number of questions

        task = generate_quiz_from_content(
            content=doc.page_content, # Use the text content of the retrieved chunk
            questionCount=2,          # Generate ONE question per chunk
            tone=tone,
            difficulty=difficulty,
            language=language,
            question_types=question_types
        )
        tasks.append(task)
    
    quiz_results_from_chunks = await asyncio.gather(*tasks, return_exceptions=True)

    # 4. "Reduce" Step: Combine the results from all tasks into a single quiz
    all_questions = []
    generated_question_texts = set() # To avoid duplicate questions

    for result in quiz_results_from_chunks:
        if isinstance(result, Exception):
            print(f"⚠️ A task failed during quiz generation: {result}")
            continue

        if result and "questions" in result:
            for question in result["questions"]:
                # Check for and prevent duplicates
                if question['question'] not in generated_question_texts:
                    question['id'] = str(uuid.uuid4())
                    all_questions.append(question)
                    generated_question_texts.add(question['question'])

    final_questions = all_questions[:question_count]

    # 5. Assemble the final quiz object in the required format
    final_quiz = {
      "questions": final_questions,
      "metadata": {
        "totalQuestions": len(final_questions),
        "questionTypes": question_types,
        "language": language,
        "generatedAt": datetime.now(timezone.utc).isoformat()
      }
    }
    
    print(f"✅ RAG quiz generation complete. Generated {len(final_questions)} questions.")
    return final_quiz