import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv('MONGO_URI')
DB_NAME = os.getenv('DB_NAME','tb-project')

#collections
client = None
mongo_db = None
user_collection = None
chats_collection = None
messages_collection = None
user_chats_collection = None
db_connected = False
generated_images_collection = None
translations_collection = None
vector_store_collection = None

audiobooks_collection = None
#plagiarism related collections
plagiarism_hashes_collection = None
#Grammarly related collections
grammar_cache_collection = None
grammar_documents_collection = None

#quiz related collections can be added here
quizzes_collection = None 
quiz_attempts_collection = None

async def init_db():
    global mongo_db, user_collection,chats_collection,messages_collection,user_chats_collection,generated_images_collection,vector_store_collection,translations_collection,quizzes_collection,quiz_attempts_collection
    global db_connected ,plagiarism_hashes_collection,grammar_cache_collection,grammar_documents_collection ,audiobooks_collection
    try:
        client = AsyncIOMotorClient(MONGO_URI)
        await client.admin.command('ping')
        
        db_connected = True

        mongo_db = client[DB_NAME]
        user_collection = mongo_db['users']
        chats_collection = mongo_db['chats']
        messages_collection = mongo_db['messages']
        user_chats_collection = mongo_db['user_chats']
        generated_images_collection = mongo_db["generated_images"]
        vector_store_collection = mongo_db["temp_vector_store"]
        translations_collection = mongo_db["translation_history"]
        #quiz
        quizzes_collection = mongo_db["quizzes"]
        quiz_attempts_collection = mongo_db["quiz_attempts"]
        #blogs audio
        audiobooks_collection = mongo_db["audiobooks"]

        #Plagiarism collection
        plagiarism_hashes_collection = mongo_db["sentence_hashes"]
        #Grammar collection
        grammar_cache_collection = mongo_db["grammar_cache"]
        grammar_documents_collection = mongo_db["grammar_documents"]
        

        await user_collection.create_index("email", unique=True, partialFilterExpression={"email": {"$exists": True}})
        await user_collection.create_index("username", unique=True, partialFilterExpression={"username": {"$exists": True}})
        await grammar_cache_collection.create_index("document_id")
        
    
        print("✅ MongoDB Grammar Documents & Persistent Cache Collections ready.")

        print("✅ MongoDB connection successful")
        return db_connected
    
    except Exception as e:
        print(f"❌ MongoDB init failed: {e}")
        db_connected = False
        return db_connected
    
async def close_db_connection():
    global client
    if client:
        client.close()
        print("✅ MongoDB connection closed")