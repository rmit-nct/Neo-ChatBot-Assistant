"""Index the document saved by the admin API. Never store a partial embedding batch."""

import asyncio
from itertools import batched

from app.services import llm
from app.services.kb_store import KnowledgeBaseStore, get_store
from app.services.passages import parse_document

BATCH_SIZE = 16


async def ingest_document(
    document_id: str, filename: str, data: bytes, *, store: KnowledgeBaseStore | None = None
) -> int:
    passages = await asyncio.to_thread(parse_document, filename, data)
    if store is None:
        store = await get_store()
    rows = []
    for batch in batched(passages, BATCH_SIZE):
        vectors = await llm.embed([f"{p.section}\n{p.content}" for p in batch])
        for passage, vector in zip(batch, vectors, strict=True):
            rows.append(
                {
                    "document_id": document_id,
                    "chunk_index": len(rows),
                    "section": passage.section,
                    "content": passage.content,
                    "embedding": vector,
                }
            )
    # One PostgREST request gives all rows the same database transaction.
    await store.upsert_chunks(rows)
    return len(rows)
