"""Ingestion: turn an uploaded file into embedded chunks in public.chunks.

TODO(Backend RAG, Gantt 3.2): implement ingest_document():
1. extract text from `data` (pdf / docx / md / txt, by `filename` extension)
2. split into chunks (keep a `section` heading per chunk for citations)
3. embed with llm.embed() (EMBEDDING_DIMENSIONS must match vector(1536))
4. insert rows into public.chunks: document_id, chunk_index, section, content, embedding

The admin API (routes/admin.py) calls this after saving the document and its file, and deletes
the document's old chunks first when a file is replaced, so this function only has to insert.
"""

import logging

logger = logging.getLogger(__name__)


async def ingest_document(document_id: str, filename: str, data: bytes) -> int:
    """Chunk, embed and store a document. Returns the number of chunks written."""
    logger.warning("Ingestion not implemented yet: %s (%s) has no chunks", filename, document_id)
    return 0
