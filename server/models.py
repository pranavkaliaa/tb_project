from pydantic import BaseModel,EmailStr, Field
from typing import  Optional, List,Union,Dict , Literal , Any
from datetime import datetime


class UserCreate(BaseModel):
    fullName: str
    password: str
    email: EmailStr
    profile_picture_url: Optional[str] = None
    phoneNo: Optional[str] = None
    country: Optional[str] = None
    status: Optional[str] = None


class UserInDB(BaseModel):
    id: str
    fullName: str
    role: str
    email: Optional[str] = None
    profile_picture_url: Optional[str] = None
    phoneNo: Optional[str] = None
    country: Optional[str] = None
    status: Optional[str] = None

class UserUpdate(BaseModel):
    fullName: Optional[str] = None
    email: Optional[str] = None
    country: Optional[str] = None
    phoneNo: Optional[str] = None


class TokenData(BaseModel):
    user_id: Optional[str] = None
    session_key: Optional[str] = None

class ChatCreate(BaseModel):
    title: str = "New Chat"

class MessageRequest(BaseModel):
    content: str

class TableData(BaseModel):
    headers: List[str]
    rows: List[List[str]]

class FileUploadResponse(BaseModel):
    message: str
    content_id: str

class IngestTextRequest(BaseModel):
    text_content: str

class Table(BaseModel):
    """A class to represent a table with headers and rows."""
    headers: List[str] = Field(description="A list of column headers for the table.")
    rows: List[List[str]] = Field(description="A list of rows, where each row is a list of cell values.")


class PasswordChangeRequest(BaseModel):
    old_password: str
    new_password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

#superadmin
class UserSelectionResponse(BaseModel):
    id: str
    fullName: str
    email: EmailStr
    role: str

class UserListResponse(BaseModel):
    id: str
    name: str  # Corresponds to fullName
    email: EmailStr
    role: str
    phoneNo: Optional[str] = None
    avatar: Optional[str] = None # Corresponds to profile_picture_url
    joined: datetime # Corresponds to created_at
    status: Optional[str] = None # e.g., 'active'

class UserAdminUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    country: Optional[str] = None
    phoneNo: Optional[str] = None
    status: Optional[str] = None

class AdminResetPasswordRequest(BaseModel):
    new_password: str

#translation 
class TranslateTextRequest(BaseModel):
    """Request model for translating raw text."""
    content: str = Field(description="The text content to be translated.")
    target_languages: List[str] = Field(description="A list of target language names (e.g., 'Spanish', 'French').")
    output_format: str = Field(description="The desired output file format: 'pdf', 'docx', or 'xlsx'.")

#Quiz Generator 

class AnswerAttempt(BaseModel):
    uniqueId: str # Corresponds to the uniqueId on the frontend
    userAnswer: Union[str, List[str], None]

class QuizSubmissionPayload(BaseModel):
    answers: List[AnswerAttempt]


class QuizPayload(BaseModel):
    content_id: str
    question_types: List[str]
    questions: int
    language: str
    tone: str
    difficulty: str
    questionTimer: int
    certificateOptions: Optional[str] = None
    passingPercentage: Optional[int] = 70
    certificateName: Optional[str] = None
    designation: Optional[str] = None

class QuizMetadataPayload(BaseModel):
    quizName: Optional[str] = None # Added this field

class QuestionItem(BaseModel):
    id: str
    type: str # e.g., "multiple_choice", "checkboxes", "true_false", "matching"
    question: str
    options: Optional[List[str]] = None
    # correctAnswer handles strings (MCQ), lists (checkboxes), or list of dicts (matching)
    correctAnswer: Union[str, List[str], List[Dict[str, str]], None] 
    leftColumn: Optional[List[str]] = None # Specific to matching questions
    rightColumn: Optional[List[str]] = None # Specific to matching questions

class QuizEditRequest(BaseModel):
    questions: List[QuestionItem]
    questionTimer: Optional[int] = None


# Grammar Models

class GrammarSuggestion(BaseModel):
    original_text: str = Field(..., description="The specific exact line, phrase, or sentence containing the error.")
    suggestion: str = Field(..., description="The corrected version of the text.")
    explanation: str = Field(..., description="A short, clear explanation of why this change is suggested.")
    line_type: Literal["red", "blue", "green", "purple"] = Field(
        ..., 
        description="'red' (grammar), 'blue' (clarity/conciseness), 'green' (vocabulary/engagement), 'purple' (tone/delivery)."
    )


class StyleResponse(BaseModel):
    suggestions: List[GrammarSuggestion] = Field(description="List of stylistic improvements. MUST strictly use line_type 'blue', 'green', or 'purple'.")

# --- Plagiarism & AI Detection Models ---
class PlagiarismRequest(BaseModel):
    text: str = Field(..., description="The document text to scan for plagiarism and AI authorship.")

class PlagiarizedSource(BaseModel):
    url: str
    matched_segments: List[str]

class PlagiarismResponse(BaseModel):
    plagiarism_score: float = Field(..., description="Percentage of the text found on the internet.")
    matched_sources: List[PlagiarizedSource] = Field(default_factory=list, description="List of URLs and the text found on them.")

#AI Detection 
class AIDetectionRequest(BaseModel):
    text: str = Field(..., description="The document text to scan for AI authorship.")

class AISentenceResult(BaseModel):
    sentence: str = Field(..., description="The exact sentence text.")
    label: str = Field(..., description="'AI' or 'Human'")
    ai_probability: float = Field(..., description="Percentage probability (0-100) that the sentence is AI-generated.")

class AIDetectionResponse(BaseModel):
    overall_ai_probability: float = Field(..., description="Average AI probability across the entire text.")
    sentences: List[AISentenceResult] = Field(..., description="Granular breakdown of each sentence.")

##Grammarly presistant document 
# --- Document Models ---
class DocumentCreate(BaseModel):
    title: str = Field(..., description="The name of the document shown on the dashboard")
    content: str = Field(default="", description="The initial text content")
    grammar_state: Optional[Dict[str, Any]] = Field(default_factory=lambda: {"locked_ids": [], "previous_texts": []}) 

class DocumentResponse(BaseModel):
    id: str
    title: str
    content: str
    grammar_state: Optional[Dict[str, Any]] = Field(default_factory=lambda: {"locked_ids": [], "previous_texts": []})
    grammar_suggestions: Optional[List[Dict[str, Any]]] = None
    created_at: datetime
    updated_at: datetime

class DocumentUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    grammar_state: Optional[Dict[str, Any]] = None
    grammar_suggestions: Optional[List[Dict[str, Any]]] = None


# --- Audiobook Models ---
class BlogAudiobookCreate(BaseModel):
    title: str
    content: str

class AudiobookAsset(BaseModel):
    voice_name: str
    audio_url: str

class AudiobookLanguage(BaseModel):
    language_code: str
    language_name: str
    voices: List[AudiobookAsset]

class BlogAudiobookResponse(BaseModel):
    id: str
    title: str
    status: str 
    assets: List[AudiobookLanguage] = []
    created_at: datetime