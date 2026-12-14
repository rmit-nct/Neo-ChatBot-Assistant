"""Exercise the upload and chat routes offline with exact FAQ matches and simulated AI."""

import argparse
import json
import re
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import create_app
from app.services import kb_store, llm
from app.services.passages import parse_document
from app.services.rag import detect_language
from app.services.rate_limit import ChatLimiter
from scripts.prepare_faq import prepare
from tests.fakes import ADMIN_TOKEN, FakeStore


class OfflineStore(FakeStore):
    def __init__(self):
        super().__init__()
        self.index = {}

    async def upsert_chunks(self, rows):
        for row in rows:
            key = row["embedding"]
            if key in self.index:
                raise ValueError("Duplicate FAQ question in the offline index.")
            doc = self.documents[row["document_id"]]
            self.index[key] = {**row, "title": doc["title"]}
        self.chunk_counts[rows[0]["document_id"]] = len(rows)

    async def match_chunks(self, vector, **kwargs):
        return [self.index[vector]] if vector in self.index else []


async def exact_keys(texts, *, query=False):
    # Use the literal question instead of a vector. Passage input starts with the heading.
    return texts if query else [text.splitlines()[1] for text in texts]


async def extract_answer(messages):
    passage = json.loads(messages[-1]["content"])["sources"][0]["text"]
    answer = passage.split("\n", 1)[1]
    plain = re.sub(r"(?:https?://|www\.)\S+", "[link]", answer, flags=re.I)
    return json.dumps({"status": "answered", "answer": plain, "sources": [1]})


def check(path: Path) -> int:
    title, docs, _ = prepare(path)
    app = create_app()
    store = OfflineStore()
    app.dependency_overrides[kb_store.get_store] = lambda: store
    app.state.chat_limit = ChatLimiter(10_000, 600)
    cases = []
    with (
        patch.object(kb_store, "get_store", AsyncMock(return_value=store)),
        patch.object(llm, "embed", exact_keys),
        patch.object(llm, "complete", extract_answer),
        TestClient(app) as client,
    ):
        for category, data in docs.items():
            filename = f"{category}.md"
            response = client.post(
                "/api/admin/documents",
                headers={"Authorization": f"Bearer {ADMIN_TOKEN}"},
                data={"title": title, "category": category},
                files={"file": (filename, data, "text/markdown")},
            )
            response.raise_for_status()
            doc = response.json()
            passages = parse_document(filename, data)
            if doc["chunk_count"] != len(passages):
                raise ValueError(f"Missing passages in {category}.")
            cases.extend((doc["id"], p) for p in passages)

        for doc_id, passage in cases:
            question = passage.content.splitlines()[0]
            if detect_language(question) != passage.section.split()[0].split("-")[1]:
                raise ValueError(f"Language mismatch for {passage.section}.")
            response = client.post("/api/chat", json={"question": question})
            response.raise_for_status()
            expected = {
                "document_id": doc_id,
                "title": title,
                "section": passage.section,
                "url": None,
            }
            if response.json()["citations"] != [expected]:
                raise ValueError(f"Incorrect or missing citation for {passage.section}.")
    return len(cases)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    count = check(parser.parse_args().csv)
    print(f"Verified {count} FAQ citations using in-memory uploads and exact matches.")
    print("No network calls. This checks integration only, not semantic retrieval or AI quality.")
