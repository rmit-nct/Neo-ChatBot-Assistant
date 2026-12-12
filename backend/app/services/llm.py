"""OpenRouter client (OpenAI-compatible). Server-side only: the key never reaches the browser."""

import math
from functools import lru_cache

from openai import AsyncOpenAI

from app.core.config import get_settings
from app.schemas.chat import Decision

NEMOTRON = "nvidia/nemotron-3.5-embed-1b:free"


class ModelUnavailable(RuntimeError):
    """The selected model cannot safely serve this request."""


def check_model(model: str) -> None:
    free = model == "openrouter/free" or model.endswith(":free")
    if not model or (not free and not get_settings().openrouter_allow_paid):
        raise ModelUnavailable("Select a free model or explicitly enable paid usage.")


@lru_cache
def get_client() -> AsyncOpenAI:
    settings = get_settings()
    if not settings.openrouter_api_key:
        raise ModelUnavailable("OPENROUTER_API_KEY is not set.")
    return AsyncOpenAI(
        api_key=settings.openrouter_api_key,
        base_url=settings.openrouter_base_url,
        timeout=30.0,
        max_retries=0,
    )


async def embed(texts: list[str], *, query: bool = False) -> list[list[float]]:
    if not texts:
        return []
    settings = get_settings()
    model = settings.openrouter_embedding_model
    check_model(model)
    if model == NEMOTRON:
        prefix = "query: " if query else "passage: "
        texts = [prefix + text for text in texts]
    result = await get_client().embeddings.create(model=model, input=texts, encoding_format="float")
    items = sorted(result.data, key=lambda item: item.index)
    if [item.index for item in items] != list(range(len(texts))):
        raise ModelUnavailable("Embedding response did not match the input batch.")

    vectors = []
    for item in items:
        vector = item.embedding
        size = settings.embedding_dimensions
        # This model supports truncation followed by L2 normalization.
        if model == NEMOTRON:
            vector = vector[:size]
        if len(vector) != size or size != 1536:
            raise ModelUnavailable("Embedding dimensions do not match the database.")
        norm = math.hypot(*vector)
        if not math.isfinite(norm) or not norm:
            raise ModelUnavailable("Invalid embedding.")
        vectors.append([value / norm for value in vector] if model == NEMOTRON else vector)
    return vectors


async def complete(messages: list[dict[str, str]]) -> str:
    settings = get_settings()
    check_model(settings.openrouter_chat_model)
    provider = {}
    options = {}
    if not settings.openrouter_allow_paid:
        provider["max_price"] = {"prompt": 0, "completion": 0, "request": 0}
    if settings.openrouter_structured_outputs:
        provider["require_parameters"] = True
        options["response_format"] = Decision.provider_format()
    result = await get_client().chat.completions.create(
        model=settings.openrouter_chat_model,
        messages=messages,
        max_tokens=500,
        temperature=0,
        extra_body={"provider": provider},
        **options,
    )
    if not result.choices or result.choices[0].finish_reason != "stop":
        raise ModelUnavailable("No complete chat response returned.")
    return result.choices[0].message.content or ""
