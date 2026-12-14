# NEO Chat-Bot Assistant

A bilingual (English / Vietnamese) AI assistant for the **RMIT Neo Culture Tech (NCT)** website.
Visitors ask about the club in plain language: what NCT is, its history, the Executive Board,
departments, past projects, events and how to join. NEO answers from the club's own knowledge base
and cites the source for every answer. No login is needed.

NEO uses retrieval-augmented generation (RAG). It retrieves the most relevant passages from the club
documents and asks a language model to answer **only** from those passages. When the documents do not
contain the answer, NEO says so and points the visitor to the club's fanpage instead of guessing.

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Loading the knowledge base](#loading-the-knowledge-base)
- [Development](#development)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Hosted deployment](#hosted-deployment)
- [Library dependencies](#library-dependencies)
- [Team contribution](#team-contribution)
- [Extra features](#extra-features)
- [Security](#security)

## Features

| Area | Capability | Status |
| --- | --- | --- |
| Visitor chat | Grounded answers with source citations, in English and Vietnamese | Done |
| Visitor chat | Refuses questions the documents do not cover instead of guessing | Done |
| Visitor chat | Per-IP rate limiting (default 20 questions per 10 minutes) | Done |
| Admin API | Supabase Auth sign-in, restricted to accounts in `public.admins` | Done |
| Admin API | Upload, list, rename, replace and delete knowledge documents (PDF, DOCX, Markdown, TXT, max 10 MB) | Done |
| Admin API | Automatic chunking and embedding on upload; replacing a file re-indexes it | Done |
| Admin UI | Sign-in, documents, EB, flagged answers and dashboard pages | In progress (wiring to the API) |
| Feedback | Visitors rate answers; admins review flagged answers | In progress |
| Offline demo | Laptop FAQ demo with a local search model, no API key or Supabase | Done |

## Architecture

```
┌──────────────┐  HTTPS   ┌─────────────────────────┐      ┌──────────────────────────────┐
│ Browser      │ ───────▶ │ FastAPI backend         │ ───▶ │ Supabase                     │
│ React SPA    │          │  • rate limit           │      │  • Postgres + pgvector       │
│ no secrets   │          │  • RAG pipeline         │      │  • Storage (original files)  │
│ no login     │          │  • admin API (JWT)      │      │  • Auth (admins only)        │
└──────────────┘          └───────────┬─────────────┘      └──────────────────────────────┘
                                      │
                                      ▼
                          ┌─────────────────────────┐
                          │ OpenRouter              │
                          │  chat + embedding model │
                          └─────────────────────────┘
```

**Visitor question:** rate limit → embed the question → `match_chunks` (cosine similarity in pgvector)
→ send the top passages and the question to the chat model → return the answer with citations, or a
polite "I don't know" when nothing relevant is found.

**Admin upload:** verify the admin's Supabase JWT → store the original file in a private Storage bucket
→ split it into passages → embed each passage → save the passages and vectors in Postgres.

The browser only ever talks to the backend. All API keys stay on the server, and every table is
protected by row-level security.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | TypeScript, React, Vite, Tailwind CSS v4, shadcn/ui · Bun, Biome, Vitest |
| Backend | Python 3.12, FastAPI, Pydantic · uv, Ruff, pytest |
| Database | Supabase Postgres with pgvector (1536-dim vectors, HNSW index), Storage, Auth |
| AI | OpenRouter (OpenAI-compatible API) for the chat and embedding models |
| CI | GitHub Actions: lint, format check, tests and build on every push and pull request |

## Quick start

### Prerequisites

- [uv](https://docs.astral.sh/uv/) (installs Python 3.12 for you)
- [Bun](https://bun.sh/) 1.x
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and
  [Docker Desktop](https://www.docker.com/products/docker-desktop/) for a local database
- An [OpenRouter](https://openrouter.ai/) API key

### Run locally

```bash
# 1. Configuration
cp .env.example .env                # then fill in the values (see Configuration)

# 2. Database: Postgres, Auth and Storage in Docker
supabase start                      # first run applies supabase/migrations
supabase status                     # copy the API URL and keys into .env

# 3. Backend: http://localhost:8000 (interactive API docs at /docs)
cd backend
uv sync
uv run uvicorn app.main:app --reload

# 4. Frontend, in a second terminal: http://localhost:5173
cd frontend
bun install
bun run dev                         # proxies /api to the backend on :8000
```

Check that the backend is up with `curl http://localhost:8000/health`. The chat answers questions
only after the knowledge base is loaded (see [Loading the knowledge base](#loading-the-knowledge-base)).

## Configuration

All backend settings come from `.env` in the repository root. The file is git-ignored; never commit it.
Team members can ask the project leader for the shared development file.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | yes | | OpenRouter API key |
| `OPENROUTER_CHAT_MODEL` | no | `openrouter/free` | Chat model |
| `OPENROUTER_EMBEDDING_MODEL` | no | `nvidia/nemotron-3.5-embed-1b:free` | Embedding model |
| `OPENROUTER_ALLOW_PAID` | no | `false` | Allow non-free models; enable only with a budgeted key |
| `OPENROUTER_STRUCTURED_OUTPUTS` | no | `true` | Ask the provider for a strict JSON schema |
| `OPENROUTER_BASE_URL` | no | `https://openrouter.ai/api/v1` | API endpoint |
| `EMBEDDING_DIMENSIONS` | no | `1536` | Must match the pgvector column |
| `RAG_TOP_K` | no | `5` | Maximum passages sent to the chat model |
| `RAG_MIN_SIMILARITY` | no | `0.35` | Minimum cosine similarity for a passage to count |
| `RAG_PUBLIC_FAQ_PREVIEWS` | no | `false` | Show full matched passages to visitors |
| `SUPABASE_URL` | yes | | Supabase project URL |
| `SUPABASE_ANON_KEY` | yes | | Public (anon / publishable) key |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | | Service-role (secret) key. **Server only:** it bypasses RLS |
| `SUPABASE_STORAGE_BUCKET` | no | `documents` | Bucket for uploaded originals |
| `CORS_ORIGINS` | no | `["http://localhost:5173"]` | JSON list of allowed frontend origins |
| `RATE_LIMIT_REQUESTS` | no | `20` | Questions allowed per IP per window |
| `RATE_LIMIT_WINDOW_SECONDS` | no | `600` | Rate-limit window |

The frontend reads only `VITE_API_URL` (see `frontend/.env.example`). Every `VITE_` variable is shipped
to the browser, so never put a secret there.

> [!IMPORTANT]
> Changing the **chat** model is safe at any time. Changing the **embedding** model makes every stored
> vector incompatible, even if the length is the same. Re-upload all documents after such a change.

## Loading the knowledge base

The club FAQ is maintained as a bilingual CSV (`id, category, language, question, answer, source`).
Convert it into one Markdown document per category, then upload each one through the admin API.

```bash
cd backend

# 1. Validate the CSV and export Markdown to a folder outside the repository
uv run python -m scripts.prepare_faq path/to/nct_chatbot_knowledge.csv --out ../../neo-faq

# 2. Create an admin account (prints a temporary password)
uv run python -m scripts.add_admins "you@rmit.edu.vn:Your Name"
```

3. Sign in with Supabase Auth to get an access token, then upload each file with
   `POST /api/admin/documents` (fields `title`, `category`, `file`). The category is the file name,
   for example `about` or `joining`. See the [admin API guide](docs/api-admin.md) for examples.

The Semester C 2026 brochure produces 74 passages in seven documents. Upload only material approved for
public disclosure: passages are sent to the model provider. Use `--env ../.env.hosted` with `add_admins`
to target the hosted project.

## Development

```bash
# Backend (from backend/)
uv run pytest                       # tests
uv run ruff check .                 # lint
uv run ruff format .                # format

# Frontend (from frontend/)
bun run test                        # Vitest
bun run lint                        # Biome
bun run build                       # type-check and production build
```

CI runs the same checks on every pull request; keep them green before asking for a review.

**Workflow**

- Branch from `main` with a descriptive name, for example `feat/feedback-api` or `fix/chat-citations`.
- Open a pull request using the [template](.github/pull_request_template.md) and request a review.
- Database changes go in a new file under `supabase/migrations/`; never edit a migration that has
  already been applied to the hosted project.

## Project structure

```
.
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app factory, CORS, routers
│   │   ├── core/config.py       # settings loaded from .env
│   │   ├── api/routes/          # health, chat, feedback, admin
│   │   ├── api/deps.py          # admin authentication dependency
│   │   ├── schemas/             # request and response models
│   │   └── services/            # llm, rag, ingestion, kb_store, rate_limit, faq_search
│   ├── scripts/                 # add_admins, prepare_faq, evaluate, demo, …
│   └── tests/
├── frontend/
│   └── src/
│       ├── features/chat/       # visitor chat, citations, suggested questions
│       ├── pages/admin/         # login, documents, EB, flags, dashboard
│       ├── i18n/                # English and Vietnamese strings
│       └── lib/                 # API client and utilities
├── supabase/
│   ├── migrations/              # schema: tables, pgvector, match_chunks, RLS, storage
│   └── config.jsonc
├── docs/                        # API references, RAG guide, wireframes
├── eval/                        # question sets and evaluation results
└── .github/                     # CI workflow and pull request template
```

## Documentation

| Document | Contents |
| --- | --- |
| [docs/api.md](docs/api.md) | Chat, feedback and dashboard API contract |
| [docs/api-admin.md](docs/api-admin.md) | Admin authentication and document management |
| [docs/rag.md](docs/rag.md) | RAG pipeline checklist and data preparation |
| [docs/local-demo.md](docs/local-demo.md) | Offline laptop demo |
| [eval/README.md](eval/README.md) | Evaluation method and results |

## Hosted deployment

The database runs on hosted Supabase; migrations are applied with `supabase link` and `supabase db push`.
Hosting for the backend and frontend is still to be decided (task 8.1). When it is chosen:

- Set the backend variables from [Configuration](#configuration) as secrets in the hosting dashboard.
- Build the frontend with `VITE_API_URL` pointing at the backend.
- Add the frontend's URL to `CORS_ORIGINS`.
- Behind a reverse proxy, start Uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy IP>` so rate
  limiting sees the real visitor IP.

## Library dependencies

**Backend:** FastAPI, Uvicorn, Pydantic and pydantic-settings, OpenAI Python SDK (pointed at OpenRouter),
supabase-py, python-multipart, pypdf and python-docx (document parsing), python-dotenv. Development: Ruff, pytest, httpx.
See [backend/pyproject.toml](backend/pyproject.toml).

**Frontend:** React, React Router, Vite, Tailwind CSS, shadcn/ui (class-variance-authority, clsx,
tailwind-merge, lucide-react). Development: Biome, Vitest, Testing Library, jsdom.
See [frontend/package.json](frontend/package.json).

**Database:** Supabase Postgres with the `pgvector` extension, Supabase Storage and Supabase Auth.

## Team contribution

| Name | GitHub | Role |
| --- | --- | --- |
| Đặng Minh Tâm | [@Mtammmm](https://github.com/Mtammmm) | Project leader · Backend: API, database and admin |
| Trương Kiếm Minh | [@kiemminh000](https://github.com/kiemminh000) | Backend: RAG and AI |
| Nguyễn Khánh Nguyên | [@s4197203](https://github.com/s4197203) | Frontend: chat UI |
| Nguyễn Ngọc Quang Đăng | _TBD_ | Frontend: admin UI |
| Trần Vĩnh Trọng | _TBD_ | _TBD_ |

## Extra features

- **Bilingual answers.** NEO replies in the visitor's language. Add `"language": "vi"` or `"language": "en"`
  to a chat request to override detection.
- **Offline demo.** The [local demo](docs/local-demo.md) serves the FAQ with a small on-device search
  model, suggests clearer questions for ambiguous ones, and needs no API key or internet connection.
- **Planned:** a Discord bot that uses the same backend.

## Security

- Secrets live only in the server's `.env` or the hosting provider's secret store, never in the repository
  or in `VITE_` variables.
- The service-role key bypasses row-level security. Share it privately with backend developers only.
- Visitors are anonymous. Conversations stay in the browser and are not stored on the server.
- Report a vulnerability privately to the project leader rather than in a public issue.
