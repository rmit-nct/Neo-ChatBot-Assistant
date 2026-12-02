"""App settings, read from environment variables / the repo-root .env file.

Never hard-code secrets here. Every secret comes from .env (see .env.example).
"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> repo root is three levels up from backend/
REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(REPO_ROOT / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    app_env: str = "development"
    cors_origins: list[str] = ["http://localhost:5173"]

    # OpenRouter (OpenAI-compatible). Only the backend ever uses this key.
    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_chat_model: str = ""
    openrouter_embedding_model: str = "openai/text-embedding-3-small"
    embedding_dimensions: int = 1536

    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "documents"

    # Rate limit for anonymous visitors (per IP)
    rate_limit_requests: int = 20
    rate_limit_window_seconds: int = 600


@lru_cache
def get_settings() -> Settings:
    return Settings()
