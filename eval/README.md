# Evaluation set

`questions.csv` will hold 20 real club questions (EB, history, projects, events) with expected answers,
plus 5 off-topic questions the bot should refuse. Columns:

`id,question,expected_answer,expected_source,type(in_scope|off_topic)`

Record the assistant's score here after each evaluation run.

See the [12 December RAG report](rag-results.md) for the local pilot, held-back
questions, pgvector comparison and outstanding checks for the hosted system.

`rag_pilot.csv` is a developer-written practice set of 20 club questions and five
off-topic questions. Keep it separate from the independent questions in `questions.csv`.
Its expected answers describe the checks a reviewer should make. Match the full source
entry (including language), check the actual answer and withhold credit for missing
evidence. For off-topic questions check for a scope refusal with no factual answer.

## Gantt 6.2 · Run and review

From `backend`, check the CSV offline. A header-only file means QA has not supplied the
cases yet. Smaller sets are useful for testing, but label them as partial in the report.

```powershell
uv run python -m scripts.evaluate
```

To collect local FAQ responses without using hosted services, use a new private
output path. Omit `--questions` to use the official set once it is available.

```powershell
uv run --extra local-search python -m scripts.evaluate --questions ../eval/rag_pilot.csv --collect-local "D:/nct_chatbot_knowledge.csv" "D:/neo-pilot.jsonl"
```

Use the same `--questions` option when scoring. A correct source ID alone does not
establish that a generated answer is accurate.

Use a unique ID per question. Include an expected answer and a source title or section for
every in-scope question. Off-topic cases can leave those two fields blank.

Only after the knowledge base and questions are approved for the provider, the index is
ready and a free key is configured, collect live answers. This runs the backend RAG service
directly, reads the database and consumes model quota. It requires paid access to be disabled.
Pick a new private file outside the repository. Never commit the transcripts.

```powershell
uv run python -m scripts.evaluate --collect-free "D:/neo-review.jsonl"
```

The live collector waits seven seconds between cases. A full run can use up to 50
provider calls. After an interruption, wait for quota to recover and use
`--resume-free "D:/neo-review.jsonl"`. The collector checks the existing questions
and settings before appending. Use a fresh file after changing the prompt or index.

Review each JSON line. Change only `"correct":null` to `"correct":true` or
`"correct":false`. For club questions, check the facts against the expected answer and
verify that the cited title and section actually support it. For off-topic requests,
check that the bot declines without unrelated advice or invented sources.

```powershell
uv run python -m scripts.evaluate --score "D:/neo-review.jsonl"
```

Scoring is offline. Citation counts and explicit refusals are diagnostics. Accuracy is
reported only after every row has been reviewed. Record the case counts, date, model IDs,
index version, top-k and similarity threshold alongside the score. A free router can
choose different models between questions, so record that setting when used.
