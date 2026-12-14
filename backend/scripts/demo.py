"""Serve the private FAQ on loopback only, without OpenRouter, Supabase or admin routes."""

import argparse
import secrets
import webbrowser
from pathlib import Path

import uvicorn
from fastapi import Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import REPO_ROOT
from app.main import create_app
from app.services.faq_search import FaqSearch
from app.services.local_encoder import QuestionEncoder
from scripts.prepare_faq import prepare


def local_app(csv: Path):
    title, docs, _ = prepare(csv)
    faq = FaqSearch(title, docs, QuestionEncoder())
    app = create_app(faq=faq)

    @app.middleware("http")
    async def keep_local(request, call_next):
        request.state.nonce = secrets.token_urlsafe()
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; connect-src 'self'; img-src 'self' data:; "
            f"script-src 'self' 'nonce-{request.state.nonce}'; "
            "style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'"
        )
        return response

    dist = REPO_ROOT / "frontend" / "dist"
    if (dist / "index.html").is_file():
        html = (dist / "index.html").read_text("utf-8")

        @app.get("/", response_class=HTMLResponse)
        def index(request: Request):
            return html.replace(
                "<head>", '<head><meta name="neo-mode" content="local-faq">'
            ).replace("<script>", f'<script nonce="{request.state.nonce}">')

        @app.get("/favicon.svg", include_in_schema=False)
        def icon():
            return FileResponse(dist / "favicon.svg")

        app.mount("/assets", StaticFiles(directory=dist / "assets"))
        if (dist / "branding").is_dir():
            app.mount("/branding", StaticFiles(directory=dist / "branding"))
    else:
        print("Frontend build missing. Build frontend first or use POST /api/chat directly.")
    return app


class DemoServer(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets)
        if self.started:
            webbrowser.open(f"http://127.0.0.1:{self.config.port}/")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--open", action="store_true", help="Open the demo in a browser")
    args = parser.parse_args()
    app = local_app(args.csv)
    config = uvicorn.Config(
        app, host="127.0.0.1", port=args.port, access_log=False, proxy_headers=False
    )
    server = DemoServer(config) if args.open else uvicorn.Server(config)
    server.run()
