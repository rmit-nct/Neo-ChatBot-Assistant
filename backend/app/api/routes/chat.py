import httpx
import openai
from fastapi import APIRouter, HTTPException, Request
from postgrest.exceptions import APIError as PostgrestError
from starlette.concurrency import run_in_threadpool

from app.schemas.chat import ChatRequest, ChatResponse
from app.services import kb_store, llm, rag

router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, connection: Request) -> ChatResponse:
    host = connection.client.host if connection.client else "unknown"
    wait = connection.app.state.chat_limit.retry_after(host)
    if wait:
        raise HTTPException(429, "Too many questions.", headers={"Retry-After": str(wait)})
    if connection.app.state.faq is not None:
        return await run_in_threadpool(connection.app.state.faq.answer, request)
    try:
        store = await kb_store.get_store()
        return await rag.answer(request, store)
    except (
        kb_store.StoreUnavailable,
        llm.ModelUnavailable,
        openai.APIError,
        PostgrestError,
        httpx.HTTPError,
        TimeoutError,
    ) as exc:
        raise HTTPException(
            503, "Chat is temporarily unavailable. Please try again later."
        ) from exc
