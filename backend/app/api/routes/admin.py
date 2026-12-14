"""Admin API: everything here needs a Supabase Auth user listed in public.admins.

Knowledge base management (Gantt 3.4):
- GET    /api/admin/me                        who am I (the admin UI uses this after login)
- GET    /api/admin/documents?category=eb     list documents with their chunk count
- POST   /api/admin/documents                 upload a new document (multipart form)
- GET    /api/admin/documents/{id}            one document
- PATCH  /api/admin/documents/{id}            edit title / category / source_url
- PUT    /api/admin/documents/{id}/file       replace the file and re-ingest (e.g. EB update)
- GET    /api/admin/documents/{id}/file       short-lived download link for the original file
- DELETE /api/admin/documents/{id}            delete document, its chunks and its file

TODO(Backend API/DB, Gantt 3.5): flagged answers review, usage dashboard, rate-limit settings.
"""

import logging
import re
from collections.abc import Awaitable, Callable
from functools import partial
from pathlib import Path
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import HttpUrl, TypeAdapter, ValidationError

from app.api.deps import CurrentAdmin, Store, require_admin
from app.schemas.admin import AdminUser, DocumentCategory, DocumentOut, DocumentUpdate, FileLink
from app.services.ingestion import ingest_document

logger = logging.getLogger(__name__)

router = APIRouter(tags=["admin"], dependencies=[Depends(require_admin)])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".md": "text/markdown",
    ".txt": "text/plain",
}
SIGNED_URL_SECONDS = 300

Ingestor = Callable[[str, str, bytes], Awaitable[int]]


def get_ingestor(store: Store) -> Ingestor:
    """Dependency so tests can replace the ingestion pipeline."""
    return partial(ingest_document, store=store)


IngestorDep = Annotated[Ingestor, Depends(get_ingestor)]


@router.get("/me", response_model=AdminUser)
async def me(admin: CurrentAdmin) -> AdminUser:
    return admin


@router.get("/documents", response_model=list[DocumentOut])
async def list_documents(
    store: Store, category: Annotated[DocumentCategory | None, Query()] = None
) -> list[dict]:
    return await store.list_documents(category)


@router.get("/documents/{document_id}", response_model=DocumentOut)
async def get_document(document_id: UUID, store: Store) -> dict:
    return await _get_or_404(store, document_id)


@router.post("/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def create_document(
    admin: CurrentAdmin,
    store: Store,
    ingest: IngestorDep,
    title: Annotated[str, Form(min_length=1, max_length=200)],
    category: Annotated[DocumentCategory, Form()],
    file: Annotated[UploadFile, File()],
    source_url: Annotated[str | None, Form()] = None,
) -> dict:
    filename, data, content_type = await _read_upload(file)
    document_id = str(uuid4())
    path = f"{document_id}/{filename}"

    await store.upload_file(path, data, content_type)
    try:
        await store.create_document(
            {
                "id": document_id,
                "title": title.strip(),
                "category": category,
                "source_path": path,
                "source_url": _parse_url(source_url),
                "created_by": admin.id,
            }
        )
    except Exception:
        await store.remove_file(path)
        raise

    await _ingest(ingest, document_id, filename, data)
    return await _get_or_404(store, document_id)


@router.patch("/documents/{document_id}", response_model=DocumentOut)
async def update_document(document_id: UUID, body: DocumentUpdate, store: Store) -> dict:
    await _get_or_404(store, document_id)
    fields = body.model_dump(exclude_unset=True, mode="json")
    # title and category cannot be cleared, only changed; source_url may be cleared with null
    fields = {k: v for k, v in fields.items() if v is not None or k == "source_url"}
    if not fields:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nothing to update")
    await store.update_document(str(document_id), fields)
    return await _get_or_404(store, document_id)


@router.put("/documents/{document_id}/file", response_model=DocumentOut)
async def replace_file(
    document_id: UUID, store: Store, ingest: IngestorDep, file: Annotated[UploadFile, File()]
) -> dict:
    """Replace a document's file and rebuild its chunks, e.g. when the EB changes."""
    document = await _get_or_404(store, document_id)
    filename, data, content_type = await _read_upload(file)
    doc_id = str(document_id)
    new_path = f"{doc_id}/{filename}"
    old_path = document.get("source_path")
    if new_path == old_path:
        new_path = f"{doc_id}/{uuid4()}/{filename}"

    # Stage the file, leaving the current version available until indexing succeeds.
    await store.upload_file(new_path, data, content_type)
    try:
        count = await ingest(doc_id, filename, data)
    except Exception as exc:
        await _remove_file_quietly(store, new_path)
        logger.warning("Replacement indexing failed for document %s", doc_id)
        raise HTTPException(502, "Indexing failed. Retry the replacement.") from exc
    if count < document["chunk_count"]:
        await store.trim_chunks(doc_id, count)
    await store.update_document(doc_id, {"source_path": new_path})
    if old_path:
        await _remove_file_quietly(store, old_path)
    return await _get_or_404(store, document_id)


@router.get("/documents/{document_id}/file", response_model=FileLink)
async def download_file(document_id: UUID, store: Store) -> FileLink:
    document = await _get_or_404(store, document_id)
    if not document.get("source_path"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This document has no stored file")
    url = await store.signed_url(document["source_path"], SIGNED_URL_SECONDS)
    return FileLink(url=url, expires_in=SIGNED_URL_SECONDS)


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(document_id: UUID, store: Store) -> None:
    document = await _get_or_404(store, document_id)
    await store.delete_document(str(document_id))
    if document.get("source_path"):
        await _remove_file_quietly(store, document["source_path"])


# --- helpers ---------------------------------------------------------------------------------


async def _get_or_404(store: Store, document_id: UUID | str) -> dict:
    document = await store.get_document(str(document_id))
    if document is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return document


def _safe_filename(name: str | None) -> str:
    base = Path(name or "").name
    stem, suffix = Path(base).stem, Path(base).suffix.lower()
    stem = re.sub(r"[^A-Za-z0-9._-]+", "-", stem).strip("-.") or "document"
    return f"{stem[:100]}{suffix}"


async def _read_upload(file: UploadFile) -> tuple[str, bytes, str]:
    """Validate type and size. The content type comes from the extension, not the client."""
    filename = _safe_filename(file.filename)
    content_type = ALLOWED_TYPES.get(Path(filename).suffix)
    if content_type is None:
        allowed = ", ".join(ALLOWED_TYPES)
        raise HTTPException(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, f"Only these file types are allowed: {allowed}"
        )
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "File is larger than 10 MB")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "File is empty")
    return filename, data, content_type


def _parse_url(value: str | None) -> str | None:
    if value is None or not value.strip():
        return None
    try:
        return str(TypeAdapter(HttpUrl).validate_python(value.strip()))
    except ValidationError as exc:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "source_url is not a valid URL"
        ) from exc


async def _ingest(ingest: Ingestor, document_id: str, filename: str, data: bytes) -> None:
    try:
        await ingest(document_id, filename, data)
    except Exception as exc:
        logger.warning("Ingestion failed for document %s", document_id)
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            f"Document {document_id} was saved, but ingestion failed. "
            "Upload the file again with PUT /api/admin/documents/{id}/file.",
        ) from exc


async def _remove_file_quietly(store: Store, path: str) -> None:
    try:
        await store.remove_file(path)
    except Exception:
        logger.warning("Could not remove stored file %s", path, exc_info=True)
