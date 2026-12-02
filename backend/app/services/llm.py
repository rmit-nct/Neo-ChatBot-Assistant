"""OpenRouter client (OpenAI-compatible). Server-side only: the key never reaches the browser."""

from functools import lru_cache

from openai import AsyncOpenAI

from app.core.config import get_settings


@lru_cache
def get_client() -> AsyncOpenAI:
    settings = get_settings()
    if not settings.openrouter_api_key:
        raise RuntimeError("OPENROUTER_API_KEY is not set. Copy .env.example to .env.")
    return AsyncOpenAI(api_key=settings.openrouter_api_key, base_url=settings.openrouter_base_url)


async def embed(texts: list[str]) -> list[list[float]]:
    settings = get_settings()
    result = await get_client().embeddings.create(
        model=settings.openrouter_embedding_model, input=texts
    )
    return [item.embedding for item in result.data]


async def complete(messages: list[dict[str, str]]) -> str:
    settings = get_settings()
    result = await get_client().chat.completions.create(
        model=settings.openrouter_chat_model, messages=messages
    )
    return result.choices[0].message.content or ""
