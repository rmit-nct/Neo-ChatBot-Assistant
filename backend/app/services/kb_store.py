"""Data access for admins and the knowledge base (Supabase Postgres + Storage).

Every Supabase call the admin API makes goes through KnowledgeBaseStore, so tests can swap
it for an in-memory fake (see tests/fakes.py). Uses the service-role key: server-side only.
"""

from typing import Any

from supabase import AsyncClient, acreate_client
from supabase_auth.errors import AuthError

from app.core.config import get_settings

DOCUMENT_COLUMNS = (
    "id, title, category, source_path, source_url, created_by, created_at, updated_at"
)


class KnowledgeBaseStore:
    def __init__(self, client: AsyncClient, bucket: str) -> None:
        self._db = client
        self._bucket = bucket

    # --- Auth -------------------------------------------------------------------------------

    async def user_from_token(self, token: str) -> dict[str, Any] | None:
        """Ask Supabase Auth who owns this access token. None if invalid or expired."""
        try:
            response = await self._db.auth.get_user(token)
        except AuthError:
            return None
        if response is None or response.user is None:
            return None
        return {"id": response.user.id, "email": response.user.email}

    async def get_admin(self, user_id: str) -> dict[str, Any] | None:
        result = await self._db.table("admins").select("id, full_name").eq("id", user_id).execute()
        return result.data[0] if result.data else None

    # --- Documents --------------------------------------------------------------------------

    async def list_documents(self, category: str | None = None) -> list[dict[str, Any]]:
        query = self._db.table("documents").select(f"{DOCUMENT_COLUMNS}, chunks(count)")
        if category:
            query = query.eq("category", category)
        result = await query.order("updated_at", desc=True).execute()
        return [_with_chunk_count(row) for row in result.data]

    async def get_document(self, document_id: str) -> dict[str, Any] | None:
        result = (
            await self._db.table("documents")
            .select(f"{DOCUMENT_COLUMNS}, chunks(count)")
            .eq("id", document_id)
            .execute()
        )
        return _with_chunk_count(result.data[0]) if result.data else None

    async def create_document(self, row: dict[str, Any]) -> None:
        await self._db.table("documents").insert(row).execute()

    async def update_document(self, document_id: str, fields: dict[str, Any]) -> None:
        await self._db.table("documents").update(fields).eq("id", document_id).execute()

    async def delete_document(self, document_id: str) -> None:
        # chunks are removed by ON DELETE CASCADE
        await self._db.table("documents").delete().eq("id", document_id).execute()

    async def trim_chunks(self, document_id: str, count: int) -> None:
        await (
            self._db.table("chunks")
            .delete(returning="minimal")
            .eq("document_id", document_id)
            .gte("chunk_index", count)
            .execute()
        )

    async def upsert_chunks(self, rows: list[dict[str, Any]]) -> None:
        await (
            self._db.table("chunks")
            .upsert(rows, on_conflict="document_id,chunk_index", returning="minimal")
            .execute()
        )

    async def match_chunks(
        self, vector: list[float], *, limit: int, min_similarity: float
    ) -> list[dict[str, Any]]:
        params = {
            "query_embedding": vector,
            "match_count": limit,
            "min_similarity": min_similarity,
        }
        result = await self._db.rpc("match_chunks", params).execute()
        return result.data

    # --- Storage ----------------------------------------------------------------------------

    async def upload_file(self, path: str, data: bytes, content_type: str) -> None:
        await self._db.storage.from_(self._bucket).upload(
            path, data, {"content-type": content_type, "upsert": "true"}
        )

    async def remove_file(self, path: str) -> None:
        await self._db.storage.from_(self._bucket).remove([path])

    async def signed_url(self, path: str, expires_in: int = 300) -> str:
        result = await self._db.storage.from_(self._bucket).create_signed_url(path, expires_in)
        return result["signedURL"]


def _with_chunk_count(row: dict[str, Any]) -> dict[str, Any]:
    chunks = row.pop("chunks", None) or [{"count": 0}]
    row["chunk_count"] = chunks[0].get("count", 0)
    return row


_store: KnowledgeBaseStore | None = None


class StoreUnavailable(RuntimeError):
    """The backend has no usable knowledge base configuration."""


async def get_store() -> KnowledgeBaseStore:
    """FastAPI dependency. Creates the async Supabase client once per process."""
    global _store
    if _store is None:
        settings = get_settings()
        if not settings.supabase_url or not settings.supabase_service_role_key:
            raise StoreUnavailable("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set.")
        client = await acreate_client(settings.supabase_url, settings.supabase_service_role_key)
        _store = KnowledgeBaseStore(client, settings.supabase_storage_bucket)
    return _store
