"""App settings, read from environment variables / the repo-root .env file.

Never hard-code secrets here. Every secret comes from .env (see .env.example).
"""

from functools import lru_cache
from pathlib import Path

from dotenv import dotenv_values
from pydantic import Field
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
    neo_team_env_file: str = ""
    cors_origins: list[str] = ["http://localhost:5173"]

    # OpenRouter (OpenAI-compatible). Only the backend ever uses this key.
    openrouter_api_key: str = Field("", repr=False)
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_allow_paid: bool = False
    openrouter_structured_outputs: bool = True
    openrouter_chat_model: str = "openrouter/free"
    openrouter_embedding_model: str = "nvidia/nemotron-3.5-embed-1b:free"
    embedding_dimensions: int = 1536
    rag_top_k: int = Field(5, ge=1, le=10)
    rag_min_similarity: float = Field(0.35, ge=0.0, le=1.0)
    rag_public_faq_previews: bool = False

    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = Field("", repr=False)
    supabase_service_role_key: str = Field("", repr=False)
    supabase_storage_bucket: str = "documents"

    # Rate limit for anonymous visitors (per IP)
    rate_limit_requests: int = Field(20, ge=1)
    rate_limit_window_seconds: int = Field(600, ge=1)

    def with_team_credentials(self):
        """Opt in to a separate team file without inheriting model or billing choices."""
        if not self.neo_team_env_file:
            return self
        path = Path(self.neo_team_env_file)
        if not path.is_absolute() or not path.is_file():
            raise ValueError("NEO_TEAM_ENV_FILE must point to an existing absolute path.")
        values = dotenv_values(path, encoding="utf-8-sig", interpolate=False)
        # Treat the project URL and its keys as one unit. Never mix projects.
        url = (values.get("SUPABASE_URL") or "").strip().rstrip("/")
        key = (values.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
        if not url or not key:
            raise ValueError("Team file needs the Supabase project URL and service key.")
        selected = self.model_copy(
            update={
                "supabase_url": url,
                "supabase_service_role_key": key,
                "supabase_anon_key": values.get("SUPABASE_ANON_KEY") or "",
                "supabase_storage_bucket": values.get("SUPABASE_STORAGE_BUCKET") or "documents",
            }
        )
        if not selected.openrouter_api_key and values.get("OPENROUTER_API_KEY"):
            if selected.openrouter_base_url.rstrip("/") != "https://openrouter.ai/api/v1":
                raise ValueError("Use the official endpoint with a shared OpenRouter key.")
            selected.openrouter_api_key = values["OPENROUTER_API_KEY"]
        return selected


@lru_cache
def get_settings() -> Settings:
    return Settings().with_team_credentials()
