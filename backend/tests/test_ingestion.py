import asyncio
import json
from unittest.mock import AsyncMock

import httpx
import pytest
from postgrest import AsyncPostgrestClient

from app.main import app
from app.services import ingestion, llm
from app.services.kb_store import KnowledgeBaseStore, get_store
from tests.fakes import ADMIN_TOKEN, FakeStore


def test_upload_indexes_each_section_on_the_same_document(client, monkeypatch):
    store = FakeStore()
    captured = []

    async def insert(rows):
        captured.extend(rows)
        store.chunk_counts[rows[0]["document_id"]] = len(rows)

    store.upsert_chunks = insert
    embed = AsyncMock(return_value=[[1.0] * 1536, [2.0] * 1536])
    monkeypatch.setattr(llm, "embed", embed)
    monkeypatch.setitem(app.dependency_overrides, get_store, lambda: store)
    response = client.post(
        "/api/admin/documents",
        headers={"Authorization": f"Bearer {ADMIN_TOKEN}"},
        data={"title": "Club", "category": "about"},
        files={"file": ("club.md", b"# Name\nA\n## History\nB", "text/markdown")},
    )
    assert response.status_code == 201
    doc = response.json()
    assert doc["chunk_count"] == 2
    assert store.files[doc["source_path"]].startswith(b"# Name")
    assert {r["document_id"] for r in captured} == {doc["id"]}
    assert [
        (r["chunk_index"], r["section"], r["content"], r["embedding"][0]) for r in captured
    ] == [(0, "Name", "A", 1), (1, "History", "B", 2)]
    embed.assert_awaited_once_with(["Name\nA", "History\nB"])


def test_late_provider_failure_writes_no_partial_index(monkeypatch):
    store = AsyncMock()
    monkeypatch.setattr(ingestion, "BATCH_SIZE", 1)
    monkeypatch.setattr(
        llm, "embed", AsyncMock(side_effect=[[[1.0] * 1536], llm.ModelUnavailable()])
    )
    with pytest.raises(llm.ModelUnavailable):
        asyncio.run(ingestion.ingest_document("id", "a.md", b"# One\nA\n# Two\nB", store=store))
    store.upsert_chunks.assert_not_awaited()


def test_supabase_upsert_and_trim_use_the_document_and_index():
    rows = [{"document_id": "id", "chunk_index": i, "embedding": [1.0] * 1536} for i in range(2)]

    def respond(request):
        assert request.url.path == "/chunks"
        assert "return=minimal" in request.headers["Prefer"]
        if request.method == "DELETE":
            assert request.url.params["document_id"] == "eq.id"
            assert request.url.params["chunk_index"] == "gte.2"
            return httpx.Response(204)
        assert request.method == "POST"
        assert request.url.params["on_conflict"] == "document_id,chunk_index"
        assert "resolution=merge-duplicates" in request.headers["Prefer"]
        assert json.loads(request.content) == rows
        return httpx.Response(201)

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as http:
            db = AsyncPostgrestClient("https://example.invalid", http_client=http)
            store = KnowledgeBaseStore(db, "documents")
            await store.upsert_chunks(rows)
            await store.trim_chunks("id", 2)

    asyncio.run(run())
