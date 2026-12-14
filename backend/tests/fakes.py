"""In-memory stand-in for KnowledgeBaseStore, so admin tests need no Supabase."""

from datetime import UTC, datetime
from typing import Any

ADMIN_TOKEN = "admin-token"
USER_TOKEN = "plain-user-token"
ADMIN_ID = "11111111-1111-1111-1111-111111111111"
USER_ID = "22222222-2222-2222-2222-222222222222"


class FakeStore:
    def __init__(self) -> None:
        self.users = {
            ADMIN_TOKEN: {"id": ADMIN_ID, "email": "admin@example.com"},
            USER_TOKEN: {"id": USER_ID, "email": "user@example.com"},
        }
        self.admins = {ADMIN_ID: {"id": ADMIN_ID, "full_name": "Test Admin"}}
        self.documents: dict[str, dict[str, Any]] = {}
        self.chunk_counts: dict[str, int] = {}
        self.files: dict[str, bytes] = {}

    async def user_from_token(self, token: str) -> dict[str, Any] | None:
        return self.users.get(token)

    async def get_admin(self, user_id: str) -> dict[str, Any] | None:
        return self.admins.get(user_id)

    async def list_documents(self, category: str | None = None) -> list[dict[str, Any]]:
        docs = [self._out(d) for d in self.documents.values()]
        return [d for d in docs if category is None or d["category"] == category]

    async def get_document(self, document_id: str) -> dict[str, Any] | None:
        doc = self.documents.get(document_id)
        return self._out(doc) if doc else None

    async def create_document(self, row: dict[str, Any]) -> None:
        now = datetime.now(UTC)
        self.documents[row["id"]] = {**row, "created_at": now, "updated_at": now}

    async def update_document(self, document_id: str, fields: dict[str, Any]) -> None:
        self.documents[document_id].update(fields, updated_at=datetime.now(UTC))

    async def delete_document(self, document_id: str) -> None:
        self.documents.pop(document_id)
        self.chunk_counts.pop(document_id, None)

    async def trim_chunks(self, document_id: str, count: int) -> None:
        self.chunk_counts[document_id] = min(self.chunk_counts[document_id], count)

    async def upload_file(self, path: str, data: bytes, content_type: str) -> None:
        self.files[path] = data

    async def remove_file(self, path: str) -> None:
        self.files.pop(path, None)

    async def signed_url(self, path: str, expires_in: int = 300) -> str:
        return f"https://storage.test/{path}?expires={expires_in}"

    def _out(self, doc: dict[str, Any]) -> dict[str, Any]:
        return {**doc, "chunk_count": self.chunk_counts.get(doc["id"], 0)}


class FakeIngestor:
    """Records calls and pretends every file becomes 3 chunks."""

    def __init__(self, store: FakeStore) -> None:
        self.store = store
        self.calls: list[tuple[str, str, bytes]] = []
        self.fail = False

    async def __call__(self, document_id: str, filename: str, data: bytes) -> int:
        self.calls.append((document_id, filename, data))
        if self.fail:
            raise RuntimeError("embedding service down")
        self.store.chunk_counts[document_id] = 3
        return 3
