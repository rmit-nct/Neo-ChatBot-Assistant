"""Run the real migration and retrieval SQL on an isolated, ephemeral PostgreSQL instance."""

import argparse
import asyncio
import json
import shutil
import subprocess
from pathlib import Path
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from app.core.config import REPO_ROOT
from app.services import ingestion, llm
from app.services.local_encoder import QuestionEncoder
from scripts.prepare_faq import prepare

RUNNER = REPO_ROOT / "backend/tests/pgvector/run.mjs"


def local_vector(vector: list[float]) -> list[float]:
    """Preserve cosine distances in this test only. Never persist a padded vector to Supabase."""
    if len(vector) != 384:
        raise ValueError("Expected the local 384-dimensional encoder.")
    return vector + [0.0] * (1536 - len(vector))


def run_sql(documents, chunks, queries):
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Install Node to run the isolated test.")
    data = {"documents": documents, "chunks": chunks, "queries": queries}
    process = subprocess.run(
        [node, str(RUNNER)],
        input=json.dumps(data).encode(),
        capture_output=True,
        timeout=90,
        check=False,
    )
    if process.returncode:
        raise RuntimeError("Database test failed. Check the npm install in tests/pgvector.")
    return json.loads(process.stdout)


async def build_index(encoder, title, files, *, questions_only):
    docs, chunks = [], []
    store = AsyncMock()
    store.upsert_chunks.side_effect = chunks.extend

    async def embed(texts):
        if questions_only:
            texts = [text.splitlines()[1] for text in texts]
        return [local_vector(v) for v in encoder.encode(texts)]

    # The parser, batching and row construction are the same ones used by admin uploads.
    with patch.object(llm, "embed", embed):
        for category, data in files.items():
            uid = str(uuid4())
            docs.append({"id": uid, "title": title, "category": category})
            await ingestion.ingest_document(uid, category + ".md", data, store=store)
    return docs, chunks


def run(csv: Path, probes: Path):
    title, files, _ = prepare(csv)
    cases = [json.loads(line) for line in probes.read_text(encoding="utf-8").splitlines()]
    cases = [c for c in cases if c["expected"] is not None]
    if not cases:
        raise ValueError("No known-source questions to score.")
    encoder = QuestionEncoder()
    queries = [local_vector(v) for v in encoder.encode([c["question"] for c in cases])]
    for questions_only in (False, True):
        docs, chunks = asyncio.run(
            build_index(encoder, title, files, questions_only=questions_only)
        )
        ranked = run_sql(docs, chunks, queries)
        print("Question only" if questions_only else "Heading, question and answer")
        print(f"Indexed {len(chunks)} passages from {len(docs)} documents in memory.")
        for k in (1, 5):
            hits = sum(
                case["expected"] in matches[:k] for case, matches in zip(cases, ranked, strict=True)
            )
            print(f"Correct source and language in top {k}: {hits}/{len(cases)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--probes", type=Path, default=REPO_ROOT / "eval/local_faq_probes.jsonl")
    args = parser.parse_args()
    run(args.csv, args.probes)
