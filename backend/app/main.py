from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api.routes import admin, chat, feedback, health
from app.core.config import get_settings
from app.services.faq_search import FaqSearch
from app.services.rate_limit import ChatLimiter


def create_app(*, faq: FaqSearch | None = None) -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="NEO Chat-Bot Assistant API", version="0.1.0")
    app.state.faq = faq
    app.state.chat_limit = ChatLimiter(
        settings.rate_limit_requests, settings.rate_limit_window_seconds
    )

    app.include_router(health.router)
    app.include_router(chat.router, prefix="/api")
    if faq is not None:
        app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
        return app

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(feedback.router, prefix="/api")
    app.include_router(admin.router, prefix="/api/admin")
    return app


app = create_app()
