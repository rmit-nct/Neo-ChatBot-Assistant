from fastapi import APIRouter

from app.schemas.chat import ChatRequest, ChatResponse
from app.services import rag

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    # TODO(Backend RAG): apply per-IP rate limit before answering.
    return await rag.answer(request)
