"""Retrieval-augmented generation. Placeholder until the RAG pipeline is built.

Planned flow (Backend RAG):
1. embed the question with llm.embed()
2. call the `match_chunks` SQL function (supabase/migrations) to get the top-k chunks
3. build a prompt that only allows answers from those chunks, in-scope club topics only
4. llm.complete() -> answer + citations; "I don't know" if nothing relevant is found
"""

from app.schemas.chat import ChatRequest, ChatResponse

FALLBACK_ANSWER = "Sorry, I don't know the answer to that yet. Please contact the NCT club fanpage."


async def answer(request: ChatRequest) -> ChatResponse:
    return ChatResponse(answer=FALLBACK_ANSWER, citations=[])
