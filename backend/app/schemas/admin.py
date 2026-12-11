from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, HttpUrl

# Must match the public.document_category enum in supabase/migrations
DocumentCategory = Literal["about", "history", "eb", "departments", "projects", "events", "joining"]


class AdminUser(BaseModel):
    id: str
    email: str | None = None
    full_name: str | None = None


class DocumentOut(BaseModel):
    id: str
    title: str
    category: DocumentCategory
    source_path: str | None = None
    source_url: str | None = None
    created_by: str | None = None
    created_at: datetime
    updated_at: datetime
    chunk_count: int = 0


class DocumentUpdate(BaseModel):
    """Metadata-only update. To replace the file itself use PUT /documents/{id}/file."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    category: DocumentCategory | None = None
    source_url: HttpUrl | None = None


class FileLink(BaseModel):
    url: str
    expires_in: int
