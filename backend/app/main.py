from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import admin, chat, feedback, health
from app.core.config import get_settings
from app.services.rate_limit import ChatLimiter


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="NEO Chat-Bot Assistant API", version="0.1.0")
    app.state.chat_limit = ChatLimiter(
        settings.rate_limit_requests, settings.rate_limit_window_seconds
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(chat.router, prefix="/api")
    app.include_router(feedback.router, prefix="/api")
    app.include_router(admin.router, prefix="/api/admin")
    return app


app = create_app()
