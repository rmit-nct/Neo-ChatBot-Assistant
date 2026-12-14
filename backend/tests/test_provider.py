import asyncio
import json

import httpx
import openai
import pytest

from app.core.config import Settings
from app.services import llm
from scripts import check_provider


@pytest.fixture
def settings(monkeypatch):
    config = Settings(
        _env_file=None,
        openrouter_api_key="fake",
        openrouter_allow_paid=False,
        openrouter_base_url="https://openrouter.ai/api/v1",
        openrouter_structured_outputs=True,
        openrouter_chat_model="openrouter/free",
        openrouter_embedding_model=llm.NEMOTRON,
    )
    monkeypatch.setattr(llm, "get_settings", lambda: config)
    monkeypatch.setattr(check_provider, "get_settings", lambda: config)
    return config


@pytest.mark.parametrize("outcome", ["stop", "length", "unavailable"])
def test_sdk_free_probe_on_mock_transport(settings, monkeypatch, outcome):
    calls = []

    def respond(request):
        calls.append(request.url.path)
        body = json.loads(request.content)
        if request.url.path.endswith("/embeddings"):
            assert body["model"] == llm.NEMOTRON
            assert body["input"][0].startswith("query: ")
            return httpx.Response(
                200,
                json={
                    "object": "list",
                    "model": llm.NEMOTRON,
                    "data": [{"object": "embedding", "index": 0, "embedding": [1.0] * 2048}],
                    "usage": {"prompt_tokens": 5, "total_tokens": 5},
                },
            )
        assert body["model"] == "openrouter/free"
        assert body["provider"] == {
            "require_parameters": True,
            "max_price": {"prompt": 0, "completion": 0, "request": 0},
        }
        structured = body["response_format"]["json_schema"]
        assert structured["strict"] is True
        schema = structured["schema"]
        assert schema["additionalProperties"] is False
        assert set(schema["required"]) == {"status", "sources", "answer"}
        assert "default" not in schema["properties"]["answer"]
        if outcome == "unavailable":
            return httpx.Response(503, json={"error": {"message": "offline"}})
        content = json.dumps({"status": "answered", "answer": "Cedar 42", "sources": [1]})
        return httpx.Response(
            200,
            json={
                "id": "example",
                "object": "chat.completion",
                "created": 1,
                "model": "test:free",
                "choices": [
                    {
                        "index": 0,
                        "finish_reason": outcome,
                        "message": {"role": "assistant", "content": content},
                    }
                ],
            },
        )

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as http:
            client = openai.AsyncOpenAI(
                api_key="fake",
                http_client=http,
                max_retries=0,
                base_url="https://example.invalid/api/v1",
            )
            monkeypatch.setattr(llm, "get_client", lambda: client)
            await check_provider.probe()

    if outcome == "stop":
        asyncio.run(run())
    else:
        error = llm.ModelUnavailable if outcome == "length" else openai.APIStatusError
        with pytest.raises(error):
            asyncio.run(run())
    assert calls == ["/api/v1/embeddings", "/api/v1/chat/completions"]


@pytest.mark.parametrize(
    "field,value",
    [
        ("openrouter_allow_paid", True),
        ("openrouter_api_key", ""),
        ("openrouter_chat_model", "paid"),
        ("openrouter_embedding_model", "paid"),
        ("openrouter_base_url", "https://example.invalid"),
    ],
)
def test_probe_prevents_unapproved_requests(settings, monkeypatch, field, value):
    setattr(settings, field, value)
    monkeypatch.setattr(llm, "get_client", lambda: pytest.fail("Unexpected API call"))
    with pytest.raises(llm.ModelUnavailable):
        asyncio.run(check_provider.probe())
