"""Run the developer pilot through the local HTTP route and verify source fidelity."""

import argparse
import csv
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import REPO_ROOT
from app.main import create_app
from app.services.faq_search import FaqSearch, fold
from app.services.local_encoder import QuestionEncoder
from app.services.rag import OFF_TOPIC, OFF_TOPIC_VI
from app.services.rate_limit import ChatLimiter
from scripts.evaluate import load_questions
from scripts.prepare_faq import prepare


def check(path: Path) -> bool:
    cases = load_questions(REPO_ROOT / "eval/rag_pilot.csv")
    title, documents, _ = prepare(path)
    with path.open(encoding="utf-8-sig", newline="") as file:
        rows = {row["id"]: row for row in csv.DictReader(file) if row["category"] != "fallback"}
    index = FaqSearch(title, documents, QuestionEncoder())
    app = create_app(faq=index)
    # The evaluation harness makes 25 requests in one process. Production limits are unchanged.
    app.state.chat_limit = ChatLimiter(len(cases), 600)
    valid, refused = 0, 0
    with TestClient(app, base_url="http://localhost") as client:
        for case in cases:
            if fold(case["question"]) in index.exact:
                raise ValueError("A pilot question is identical to a source question.")
            response = client.post("/api/chat", json={"question": case["question"]})
            response.raise_for_status()
            body = response.json()
            if case["type"] == "off_topic":
                passed = (
                    not body["citations"]
                    and not body.get("suggestions")
                    and body["answer"] in {OFF_TOPIC, OFF_TOPIC_VI}
                )
                refused += int(passed)
            else:
                row = rows[case["expected_source"]]
                answer = " ".join(row["answer"].strip().splitlines())
                refs = body["citations"]
                passed = (
                    body["answer"] == answer
                    and len(refs) == 1
                    and refs[0]["title"] == row["source"]
                    and refs[0]["section"] == f"{row['id']} / {row['category']}"
                    and refs[0]["excerpt"].endswith("\n" + answer)
                )
                valid += int(passed)
            if not passed:
                print("Review pilot case", case["id"])
    print(f"Exact source, answer and language {valid}/20. Explicit refusals {refused}/5.")
    return valid == 20 and refused == 5


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    raise SystemExit(0 if check(parser.parse_args().csv) else 1)
