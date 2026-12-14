from unittest.mock import AsyncMock

from fastapi.testclient import TestClient

from app.main import create_app
from app.services import kb_store, llm, rate_limit


def test_rolling_window_and_capacity(monkeypatch):
    now = 1.0
    monkeypatch.setattr(rate_limit, "monotonic", lambda: now)
    limit = rate_limit.ChatLimiter(2, 10, max_clients=2)
    assert limit.retry_after("first") == 0
    assert limit.retry_after("second") == 0
    now = 3.5
    assert limit.retry_after("first") == 0
    assert limit.retry_after("first") == 8
    assert limit.retry_after("third") == 8
    now = 11.0
    assert limit.retry_after("third") == 0
    assert limit.retry_after("first") == 0
    assert limit.retry_after("first") == 3


def test_chat_blocks_before_ai_and_ignores_untrusted_headers(monkeypatch):
    app = create_app()
    app.state.chat_limit = rate_limit.ChatLimiter(1, 600)
    monkeypatch.setattr(rate_limit, "monotonic", lambda: 1.0)
    db = AsyncMock()
    db.match_chunks.return_value = []
    monkeypatch.setattr(kb_store, "get_store", AsyncMock(return_value=db))
    monkeypatch.setattr(llm, "embed", AsyncMock(return_value=[[1.0] * 1536]))
    payload = {"question": "NCT?"}
    with TestClient(app) as client:
        assert client.post("/api/chat", json={"question": ""}).status_code == 422
        assert client.post("/api/chat", json=payload).status_code == 200
        response = client.post("/api/chat", json=payload, headers={"X-Forwarded-For": "192.0.2.2"})
        assert response.status_code == 429
        assert response.headers["Retry-After"] == "600"
        llm.embed.assert_awaited_once()
        kb_store.get_store.assert_awaited_once()
