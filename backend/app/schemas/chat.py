from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    # Conversation lives in the visitor's browser only; the client may send recent turns.
    history: list[ChatMessage] = []


class Citation(BaseModel):
    document_id: str
    title: str
    section: str | None = None
    url: str | None = None


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation] = []
