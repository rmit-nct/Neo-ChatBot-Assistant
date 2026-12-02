"""Admin endpoints (Supabase Auth required). Stubs only for now.

TODO(Backend API/DB):
- verify the Supabase JWT and check the user is in public.admins
- document CRUD + upload (Storage -> chunk -> embed -> pgvector)
- flagged answers review, usage dashboard, rate-limit settings
"""

from fastapi import APIRouter, HTTPException, status

router = APIRouter(tags=["admin"])


@router.get("/documents")
async def list_documents() -> list[dict]:
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail="Not implemented yet")
