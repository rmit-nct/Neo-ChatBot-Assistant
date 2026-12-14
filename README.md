# NEO Chat-Bot Assistant

A public AI chatbot for the NCT Hub website that answers questions about the club: what NCT is,
club history, the current Executive Board (EB), departments, previous projects, and bonding activities
and events. Anyone can use it without logging in. Answers come from a small club knowledge base using
retrieval-augmented generation (RAG) and always cite their source.

> **Private demo** · [Run NEO locally](docs/local-demo.md) to try bilingual search with a
> local FAQ file and no provider key. See [hosted setup](docs/rag.md) for the separate RAG pipeline.

## Table of contents

- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Environment variables (.env)](#environment-variables-env)
- [Setup: OpenRouter](#setup-openrouter)
- [Setup: Supabase](#setup-supabase)
- [Setup: Backend](#setup-backend)
- [Setup: Frontend](#setup-frontend)
- [Hosted deployment](#hosted-deployment)
- [Library dependencies](#library-dependencies)
- [Team contribution](#team-contribution)
- [Extra features](#extra-features)

## Architecture

```
Browser (React)  ──HTTP──▶  FastAPI backend  ──▶  Supabase Postgres + pgvector (documents, chunks, feedback)
  no login                   rate limit           Supabase Storage (original files)
  no secrets                 RAG pipeline   ──▶  OpenRouter API (chat model + embedding model)
```

- The visitor's browser only talks to the FastAPI backend. It never sees any API key.
- **Chat**: rate limit → embed question → `match_chunks` in pgvector → send top passages + question to
  the chat model via OpenRouter → answer with citations, or "I don't know, please contact the club fanpage".
- **Admin upload**: store original in Supabase Storage → split into chunks → embed via OpenRouter → save in Postgres.
- Admins sign in with Supabase Auth. Visitors have no account; conversations stay in the browser only.

The final diagram and UI screenshots live in [`docs/`](docs/).

## Repository structure

```
.
├── backend/                 # Python 3.12, FastAPI, Pydantic (uv, Ruff, pytest)
│   ├── app/
│   │   ├── main.py          # FastAPI app, CORS, routers
│   │   ├── core/config.py   # Settings loaded from .env
│   │   ├── api/routes/      # health, chat, feedback, admin
│   │   ├── schemas/         # Pydantic request/response models
│   │   └── services/        # llm.py (OpenRouter), rag.py, supabase_client.py
│   ├── tests/
│   └── pyproject.toml
├── frontend/                # TypeScript, React, Vite, Tailwind, shadcn/ui (Bun, Biome, Vitest)
│   ├── src/
│   │   ├── components/ui/   # shadcn/ui components
│   │   ├── features/chat/   # visitor chat page
│   │   ├── features/admin/  # admin pages
│   │   └── lib/             # api client, utils
│   └── package.json
├── supabase/
│   ├── config.jsonc         # local Supabase config
│   ├── migrations/          # SQL migrations (pgvector, tables, match_chunks)
│   └── seed.sql
├── docs/                    # architecture diagram, API spec, screenshots
├── eval/                    # evaluation set (20 club + 5 off-topic questions) and scores
├── .env.example             # template for .env (copy, never commit .env)
└── .github/workflows/ci.yml # lint + tests for backend and frontend
```

## Prerequisites

- [uv](https://docs.astral.sh/uv/) (installs Python 3.12 automatically)
- [Bun](https://bun.sh/) 1.x
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and Docker (for local Supabase), or a hosted Supabase project
- An [OpenRouter](https://openrouter.ai/) account

## Environment variables (.env)

```bash
cp .env.example .env
```

`.env` lives in the repository root, is read by the backend only, and is git-ignored.

| Variable | Required | Description |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | yes | OpenRouter API key (`sk-or-v1-...`) |
| `OPENROUTER_BASE_URL` | no | Defaults to `https://openrouter.ai/api/v1` |
| `OPENROUTER_ALLOW_PAID` | no | Defaults to false. Enable only for budgeted paid models. |
| `OPENROUTER_STRUCTURED_OUTPUTS` | no | Request a strict JSON schema from compatible providers. Defaults to true. |
| `RAG_PUBLIC_FAQ_PREVIEWS` | no | Reveal full matched FAQ passages in the hosted UI. Defaults to false. |
| `OPENROUTER_CHAT_MODEL` | no | Defaults to `openrouter/free` for development |
| `OPENROUTER_EMBEDDING_MODEL` | no | Defaults to `nvidia/nemotron-3.5-embed-1b:free` |
| `EMBEDDING_DIMENSIONS` | no | 1536, matching the deployed pgvector schema |
| `RAG_TOP_K` | no | Maximum number of matching passages, initially 5 |
| `RAG_MIN_SIMILARITY` | no | Initial minimum similarity of 0.35, pending QA evaluation |
| `SUPABASE_URL` | yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | yes | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Service-role key (server only, bypasses RLS) |
| `SUPABASE_STORAGE_BUCKET` | no | Defaults to `documents` |
| `CORS_ORIGINS` | no | JSON list of allowed frontend origins |
| `RATE_LIMIT_REQUESTS` / `RATE_LIMIT_WINDOW_SECONDS` | no | Per-IP limit, default 20 per 600 s |

The frontend has its own `frontend/.env.example` with only `VITE_API_URL`. Anything prefixed with
`VITE_` is shipped to the browser, so never put a secret there.

## Setup: OpenRouter

1. Sign in at [openrouter.ai](https://openrouter.ai/) and create a key at **Keys**.
2. Set the key in the server's ignored `.env`. For development, use the free models in
   `.env.example` and only public, non-personal test data. The free chat router can vary by request.
3. For paid testing, set a credit limit on the key, add credits, select the models and set
   `OPENROUTER_ALLOW_PAID=true`. Restart the backend when settings change.
4. Changing only the chat model leaves the index usable. When the embedding model changes,
   re-embed **all** documents before serving queries. Equal vector lengths do not make two models
   compatible. The [Nemotron 1B model](https://huggingface.co/nvidia/Nemotron-3.5-Embed-1B-BF16)
   uses query and passage prefixes. We truncate and normalize its output to 1536 dimensions.

## Setup: Supabase

**Local**

```bash
supabase start          # starts Postgres, Auth, Storage in Docker
supabase db reset       # applies supabase/migrations and seed.sql
supabase status         # prints API URL, anon key and service_role key for .env
```

**Hosted**

1. Create a project at [supabase.com](https://supabase.com/).
2. `supabase link --project-ref <your-project-ref>` then `supabase db push` to apply migrations.
3. Copy URL, anon key and service-role key from **Project Settings → API** into `.env`.
4. Create admin users in **Authentication → Users**, then add each user's id to `public.admins`.

## Setup: Backend

```bash
cd backend
uv sync                                  # create .venv and install dependencies
uv run uvicorn app.main:app --reload     # http://localhost:8000, docs at /docs
uv run pytest                            # tests
uv run ruff check . && uv run ruff format .
```

## Setup: Frontend

```bash
cd frontend
bun install
bun run dev        # http://localhost:5173 (proxies /api to the backend on :8000)
bun run test       # Vitest
bun run lint       # Biome
bun run build
```

Add shadcn/ui components with `bunx shadcn@latest add <component>`.

## Hosted deployment

_TODO: fill in once the hosting choice is made (e.g. backend on Render/Railway/Fly.io, frontend on
Vercel/Netlify, Supabase hosted). Set the same `.env` values as secrets in the hosting dashboard and
`VITE_API_URL` to the backend URL for the frontend build._

## Library dependencies

**Backend**: FastAPI, Uvicorn, Pydantic / pydantic-settings, OpenAI Python SDK (pointed at OpenRouter),
supabase-py. Dev: Ruff, pytest, httpx. See `backend/pyproject.toml`.

**Frontend**: React, Vite, Tailwind CSS, shadcn/ui (class-variance-authority, clsx, tailwind-merge,
lucide-react). Dev: Biome, Vitest, Testing Library, jsdom. See `frontend/package.json`.

**Database**: Supabase Postgres with the `pgvector` extension, Supabase Storage and Auth.

## Team contribution

| Name | GitHub account | Role in the project |
| --- | --- | --- |
| Đặng Minh Tâm | _@..._ | Project Leader |
| Trương Kiếm Minh | @kiemminh000 | Backend – RAG & AI |
| Trần Vĩnh Trọng | _@..._ | _TBD_ |
| Nguyễn Ngọc Quang Đăng | _@..._ | _TBD_ |
| Nguyễn Khánh Nguyên | @s4197203 | Frontend Chat UI |

The RAG contribution covers model configuration, the [API contract](docs/api.md), document
ingestion, bilingual retrieval, source citations and [evaluation](eval/README.md).

## Extra features

- The chat API handles English and Vietnamese. To override automatic language detection,
  include `"language":"vi"` or `"language":"en"` in the chat request.
- The [local demo](docs/local-demo.md) returns stored answers and can suggest more specific
  questions for ambiguous requests. It omits admin and feedback controls.
- A Discord bot using the same backend is an optional future feature.
