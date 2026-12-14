# RAG backend checklist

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
