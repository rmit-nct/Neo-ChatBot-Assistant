# RAG backend checklist

For a laptop demonstration with a real search model and no hosted services, follow
[the private demo guide](local-demo.md). Keep the hosted index separate.

## Gantt 3.2 · Prepare club FAQ data

Run these commands separately from `backend` after `uv sync --locked`. The first is a local
dry run and requires no API key. The second writes Markdown files to a **new**, private
directory outside the checkout. Neither command contacts Supabase or a model.

```powershell
uv run python -m scripts.prepare_faq "D:/nct_chatbot_knowledge.csv"
uv run python -m scripts.prepare_faq "D:/nct_chatbot_knowledge.csv" --out "D:/neo-faq-preview"
```

The CSV needs one source, six fields (`id,category,language,question,answer,source`) and
matching `-en` and `-vi` IDs. Review the topic mapping in `scripts/prepare_faq.py` if
IDs change. Each heading preserves the original ID and category. The script checks that
the actual uploader will parse each pair of question and answer as one intact passage.
The two fallback entries are instructions for missing information, so exclude them from search.

For the Sem C 2026 brochure, expect 74 passages across seven files. The EB entry covers the
president only. The full roster still needs a source. A public brochure URL is optional.
The local demo can show the matching FAQ directly from the CSV.

Before indexing, confirm that the material is approved for disclosure to visitors and model
providers. A live upload sends passages to the embedding provider. Live chat sends a question,
recent turns and retrieved passages to the chat provider. Keep private data out of both.

After approval, upload each file once via the [admin API](api.md#admin-knowledge-base).
Use its filename stem as category, the CSV source as title and the public brochure link
as `source_url` when available. Never use a signed storage URL. Compare the returned
`chunk_count` with the dry run. Do not replace a live document without a backup.
Hosted previews are disabled by default. Enable `RAG_PUBLIC_FAQ_PREVIEWS=true` only
if all uploaded FAQ entries can be shown verbatim to the public.

## Gantt 3.3 · Chat

For local development, the ignored repository-root `.env` can contain just
`NEO_TEAM_ENV_FILE=D:/neo-chatbot.env` and `OPENROUTER_ALLOW_PAID=false`. The application
reads the URL, keys and bucket together from that file. A local `OPENROUTER_API_KEY`
takes precedence over a team key. The team file cannot select a paid model, change
the provider URL or enable public previews. Keep both files out of Git. Remove the
pointer to disconnect the shared project. Restart the backend after settings change.

From `backend`, run `uv run python -m scripts.check_provider` for a configuration check
that prints only status flags. With an authorized key and paid calls disabled,
`uv run python -m scripts.check_provider --live` uses one embedding request and one chat
request for a fictional workshop. It reads no CSV and uses a synthetic in-memory store.
It does not prove that the hosted database or retrieval quality is ready.

The chat client requests a strict schema with required source indices and sets zero
price ceilings in free mode. Availability depends on compatible endpoints. If a specific
model lacks schema support, `OPENROUTER_STRUCTURED_OUTPUTS=false` allows a prompt-only
test. Local validation still applies. The client never retries on a paid model.
See [OpenRouter structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)
and [provider price filters](https://openrouter.ai/docs/guides/routing/provider-selection).

Check the real FAQ file locally from `backend` with the development dependencies installed.

```powershell
uv run python -m scripts.check_faq "D:/nct_chatbot_knowledge.csv"
```

This exercises the admin upload and visitor chat routes in memory. It verifies each
question's document and section. It uses exact question matches and extracts the stored
answer with links masked. It never calls a model or Supabase and cannot measure answer
accuracy or ranking quality. No FAQ content is printed on success.

The [visitor endpoint](api.md#visitor-chat) uses the backend environment. Start from
`.env.example`, apply the team's Supabase settings locally and supply an OpenRouter key
for live calls. Keep paid access disabled. Index passages and questions with the same
embedding model. Rebuild the index before switching embedding models. A change to the
chat model alone does not require re-indexing.

The initial search returns up to five passages above a similarity floor of 0.35.
These are provisional values pending the QA set. The model sees at most the last four
messages, truncated to 500 characters each. The server verifies references against
retrieved metadata. Human review is still needed to check factual support and relevance.

The rate limit defaults to 20 valid questions per client address in a rolling 600 seconds,
including requests during an outage. A 429 includes the wait in seconds. The backend uses
the address supplied by the ASGI server. Configure trusted proxies at deployment. The
limiter keeps only keyed hashes and times in process memory. It resets on restart and
is independent per worker. Use a shared limiter before scaling to multiple workers.
