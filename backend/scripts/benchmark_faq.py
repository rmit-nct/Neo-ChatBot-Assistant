"""Evaluate local retrieval without uploading club data or modifying the QA set."""

import argparse
import json
from collections import Counter
from pathlib import Path
from statistics import median
from time import perf_counter

from app.core.config import REPO_ROOT
from app.schemas.chat import ChatRequest
from app.services.faq_search import FaqSearch, fold
from app.services.local_encoder import QuestionEncoder
from scripts.prepare_faq import prepare


def evaluate(search: FaqSearch, probes: Path) -> Counter:
    results = Counter()
    times = []
    for line, raw in enumerate(probes.read_text(encoding="utf-8").splitlines(), 1):
        case = json.loads(raw)
        request = ChatRequest(question=case["question"])
        expected = case["expected"]
        if fold(request.question) in search.exact:
            raise ValueError(f"Probe {line} is a verbatim question. Use a different probe.")
        start = perf_counter()
        answer = search.answer(request)
        times.append((perf_counter() - start) * 1000)
        found = answer.citations[0].section.split()[0] if answer.citations else None
        if expected is None:
            outcome = "declined" if found is None else "false_accept"
        elif not found:
            outcome = "missed"
        elif found == expected:
            outcome = "correct"
        else:
            outcome = "wrong_source"
        results[outcome] += 1
        if answer.suggestions:
            if expected is None:
                results["unsupported_suggestions"] += 1
            elif outcome == "missed":
                for suggestion in answer.suggestions:
                    selected = search.answer(ChatRequest(question=suggestion))
                    if selected.citations and selected.citations[0].section.split()[0] == expected:
                        results["recoverable"] += 1
                        break
        if outcome not in {"correct", "declined"}:
            print(f"Probe {line}  expected {expected}, received {found}")
    if not times:
        raise ValueError("No probes supplied.")
    print(f"Median query time {median(times):.1f} ms (excludes loading the model and CSV).")
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--probes", type=Path, default=REPO_ROOT / "eval/local_faq_probes.jsonl")
    args = parser.parse_args()
    title, docs, _ = prepare(args.csv)
    search = FaqSearch(title, docs, QuestionEncoder())
    counts = evaluate(search, args.probes)
    print(
        f"Correct FAQ and language {counts['correct']}, missed {counts['missed']}, "
        f"wrong source {counts['wrong_source']}."
    )
    print(f"Of the misses, {counts['recoverable']} offered the right FAQ as a follow-up.")
    print(
        f"Unsupported with no direct answer {counts['declined']}, "
        f"including {counts['unsupported_suggestions']} with suggestions. "
        f"False accepts {counts['false_accept']}."
    )
