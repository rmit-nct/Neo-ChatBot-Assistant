# RAG verification · 12 December 2026

Trương Kiếm Minh · Backend – RAG & AI

## Scope and evidence

The local chatbot searches bilingual FAQ entries and returns the selected answer verbatim.
The hosted service uses OpenRouter embeddings, Supabase retrieval and a generated answer.
The two systems have different models. These results only describe the paths named below.

| Assigned task | Verified | Outstanding |
| --- | --- | --- |
| 1.4 · Configuration | Server reads the external team file. Supabase accepted a read-only 1,536-dimensional query. Paid calls disabled locally. | Team OpenRouter key, provider credit limit and live synthetic probe |
| 2.3 · API spec | [Chat, feedback, admin KB and dashboard contract](../docs/api.md) | Dashboard proposals need agreement with the API owner |
| 3.2 · Ingestion | Seven FAQ documents, 74 passages, two excluded fallback entries. Tested the real SQL migration locally. | Approved upload through the hosted Storage and embedding services |
| 3.3 · Retrieval and chat | [Private browser demo](../docs/local-demo.md), source previews, unsupported queries, refusal tests and isolated SQL retrieval | Generated answers using the hosted index |
| 6.2 · Evaluation | Developer pilot and held-back questions below. Compared indexing strategies and revised prompt guidance. | Independent team questions, live scoring and final tuning |
| 7.1 · English and Vietnamese | Matched source language and localized responses in the local demo | Check generated replies in both languages |

The shared database contained no documents or chunks during the read-only check. Its
documents bucket was private. No shared rows or objects were created, changed or deleted.

## Developer pilot

The [practice cases](rag_pilot.csv) include 14 English and six Vietnamese club questions
plus five unrelated prompts. None of the questions was a verbatim source question after
normalization. The source of truth was the supplied Sem C 2026 CSV, kept outside Git.

| Run | Exact cited club answers | Out-of-scope behavior |
| --- | ---: | --- |
| Initial | 19/20 | 5/5 withheld answers but used the general missing-information message |
| After tuning | 20/20 | 5/5 explicit scope refusals |

The question about Neo League season two in Vietnamese initially selected the next edition.
The matcher now recognizes written and numeric season references in both languages.
Unrecognized editions cannot silently become a different season. The hosted prompt also
requires evidence from the requested semester, edition or role. Its effect on generation
has not been measured.

The pilot checks matching source ID, language, title, answer text and excerpt. These
questions guided corrections. Do not report this result as general chatbot accuracy.

## Held-back direct-answer check

The separate [34-case set](local_faq_holdout.jsonl) yielded 16 correct direct answers
out of 24 supported questions. Eight received no direct answer and none received a wrong
source. The follow-up feature, added after the first run, offered a correct choice in
seven of those eight cases. All 10 unsupported questions received no direct factual answer.
Five also received related questions. This test does not measure whether a visitor chooses
the right suggestion.

## Isolated database comparison

[PGlite](https://github.com/electric-sql/pglite) ran the repository migration and pgvector in
memory with small substitutes for Supabase Auth and Storage catalog objects. The test checked
the private bucket declaration, repeat upserts, row counts, ranking, similarity cutoff,
citation fields and cascade deletion. It did not test hosted file transfer or Auth.

The test used the local multilingual E5 encoder. It appended zeros to its 384-dimensional
vectors for compatibility with the test database. This preserves cosine similarity within
the local set. **Never mix local and hosted vectors in a persistent index.**

| Input to the local encoder | Development top 1 / top 5 | Tuning top 1 / top 5 | Held-back top 1 / top 5 |
| --- | --- | --- | --- |
| Section, question and answer | 31/40 · 39/40 | 26/30 · 29/30 | 20/24 · 23/24 |
| Question alone | 32/40 · 38/40 | 26/30 · 30/30 | 20/24 · 23/24 |

A hit requires both the expected FAQ ID and language. Only supported cases count here.
These are raw retrieval results before the chatbot's confidence checks. Keep the full FAQ
as one passage and retrieve five candidates for the first hosted trial. Retune with the
deployed model before drawing conclusions about production ranking.

## Reproduce locally

Follow [local setup](../docs/local-demo.md), then run from `backend`. The npm command
only installs the isolated test dependencies. The other commands use local data and models.

```powershell
npm.cmd ci --prefix tests/pgvector --ignore-scripts --no-audit --no-fund
.\.venv\Scripts\python.exe -m scripts.run_pilot "D:/nct_chatbot_knowledge.csv"
.\.venv\Scripts\python.exe -m scripts.check_pgvector "D:/nct_chatbot_knowledge.csv"
.\.venv\Scripts\python.exe -m scripts.check_pgvector "D:/nct_chatbot_knowledge.csv" --probes ../eval/local_faq_validation.jsonl
.\.venv\Scripts\python.exe -m scripts.check_pgvector "D:/nct_chatbot_knowledge.csv" --probes ../eval/local_faq_holdout.jsonl
```

Use [the live review workflow](README.md) with the independent team set after approval.
Keep transcripts private. Record the actual providers, model settings, index version and
human review outcomes separately from this pilot.
