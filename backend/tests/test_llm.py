import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.core.config import Settings
from app.services import llm


@pytest.fixture
def provider(monkeypatch):
    settings = Settings(
        _env_file=None,
        openrouter_embedding_model=llm.NEMOTRON,
        openrouter_chat_model="openrouter/free",
        openrouter_allow_paid=False,
    )
    client = AsyncMock()
    monkeypatch.setattr(llm, "get_settings", lambda: settings)
    monkeypatch.setattr(llm, "get_client", lambda: client)
    return settings, client


def test_paid_models_require_opt_in(provider):
    settings, client = provider
    settings.openrouter_embedding_model = "openai/text-embedding-3-small"
    settings.openrouter_chat_model = "example/paid"
    with pytest.raises(llm.ModelUnavailable):
        asyncio.run(llm.embed(["example"]))
    with pytest.raises(llm.ModelUnavailable):
        asyncio.run(llm.complete([]))
    client.embeddings.create.assert_not_awaited()
    client.chat.completions.create.assert_not_awaited()


def test_nemotron_orders_and_normalizes_the_retained_dimensions(provider):
    _, client = provider
    client.embeddings.create.return_value.data = [
        SimpleNamespace(index=1, embedding=[0, 1] + [0] * 2046),
        SimpleNamespace(index=0, embedding=[3, 4] + [0] * 1534 + [9] * 512),
    ]
    first, second = asyncio.run(llm.embed(["A", "B"]))
    assert client.embeddings.create.call_args.kwargs["input"] == ["passage: A", "passage: B"]
    assert first == [0.6, 0.8] + [0] * 1534
    assert second == [0, 1] + [0] * 1534
    client.embeddings.create.return_value.data = [SimpleNamespace(index=0, embedding=first)]
    asyncio.run(llm.embed(["A?"], query=True))
    assert client.embeddings.create.call_args.kwargs["input"] == ["query: A?"]


@pytest.mark.parametrize("vector", [[], [0] * 1536, [float("nan")] * 1536, [1] * 1024])
def test_unusable_embeddings_are_rejected(provider, vector):
    _, client = provider
    client.embeddings.create.return_value.data = [SimpleNamespace(index=0, embedding=vector)]
    with pytest.raises(llm.ModelUnavailable):
        asyncio.run(llm.embed(["A"]))


def test_partial_batch_is_rejected(provider):
    _, client = provider
    client.embeddings.create.return_value.data = [SimpleNamespace(index=0, embedding=[1] * 1536)]
    with pytest.raises(llm.ModelUnavailable):
        asyncio.run(llm.embed(["A", "B"]))
