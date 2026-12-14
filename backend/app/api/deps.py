"""Shared FastAPI dependencies."""

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.schemas.admin import AdminUser
from app.services.kb_store import KnowledgeBaseStore, get_store

_bearer = HTTPBearer(auto_error=False)

Store = Annotated[KnowledgeBaseStore, Depends(get_store)]


async def require_admin(
    store: Store,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> AdminUser:
    """Allow the request only for a signed-in Supabase user listed in public.admins.

    The admin frontend signs in with supabase-js and sends the session's access token as
    `Authorization: Bearer <access_token>`. The token is checked by Supabase Auth itself.
    """
    if credentials is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = await store.user_from_token(credentials.credentials)
    if user is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    admin = await store.get_admin(user["id"])
    if admin is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account is not an admin")
    return AdminUser(id=user["id"], email=user["email"], full_name=admin.get("full_name"))


CurrentAdmin = Annotated[AdminUser, Depends(require_admin)]
