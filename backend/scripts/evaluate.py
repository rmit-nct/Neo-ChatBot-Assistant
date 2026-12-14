"""Validate team questions, collect free-model answers or score reviewed results."""

import argparse
import asyncio
import csv
import hashlib
from collections import Counter
from pathlib import Path

from pydantic import BaseModel, ConfigDict, ValidationError

from app.core.config import REPO_ROOT, get_settings
from app.schemas.chat import ChatRequest, ChatResponse
from app.services import kb_store, llm, rag

HEADERS = ["id", "question", "expected_answer", "expected_source", "type"]
INTERVAL_SECONDS = 7  # Allow for both embedding and chat in a free-tier run.


class Review(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    case: dict[str, str]
    response: ChatResponse
    correct: bool | None = None
    configuration: str = ""


def load_questions(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file, strict=True)
        if reader.fieldnames != HEADERS:
            raise ValueError("Use the header from eval/questions.csv.")
        cases = []
        ids = set()
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f"Incorrect number of fields on line {reader.line_num}.")
            row = {key: value.strip() for key, value in row.items()}
            if not row["id"] or row["id"] in ids:
                raise ValueError(f"Missing or duplicate ID on line {reader.line_num}.")
            if row["type"] not in {"in_scope", "off_topic"}:
                raise ValueError(f"Invalid case type on line {reader.line_num}.")
            if row["type"] == "in_scope" and not (
                row["expected_answer"] and row["expected_source"]
            ):
                raise ValueError(f"Missing expected answer or source on line {reader.line_num}.")
            ChatRequest(question=row["question"])
            ids.add(row["id"])
            cases.append(row)
    return cases


def private_output(output: Path) -> None:
    if output.resolve().is_relative_to(REPO_ROOT):
        raise ValueError("Choose a private output file outside the repository.")


async def collect(cases, output: Path, *, resume: bool = False) -> None:
    settings = get_settings()
    if settings.openrouter_allow_paid or not settings.openrouter_api_key.strip():
        raise ValueError("Set an OpenRouter key and disable paid models before collection.")
    private_output(output)
    llm.check_model(settings.openrouter_chat_model)
    llm.check_model(settings.openrouter_embedding_model)
    choices = (
        settings.supabase_url,
        settings.openrouter_base_url,
        settings.openrouter_chat_model,
        settings.openrouter_embedding_model,
        settings.openrouter_structured_outputs,
        settings.rag_top_k,
        settings.rag_min_similarity,
    )
    tag = hashlib.sha256(repr(choices).encode()).hexdigest()
    start = 0
    if resume:
        data = output.read_text("utf-8-sig")
        saved = [Review.model_validate_json(line) for line in data.splitlines()]
        start = len(saved)
        if (
            data
            and not data.endswith("\n")
            or [r.case for r in saved] != cases[:start]
            or any(r.configuration != tag for r in saved)
        ):
            raise ValueError("Incomplete line, changed questions or different provider settings.")
        if start == len(cases):
            return
    with output.open("a" if resume else "x", encoding="utf-8") as file:
        store = await kb_store.get_store()
        for index, case in enumerate(cases[start:]):
            if index:
                await asyncio.sleep(INTERVAL_SECONDS)
            request = ChatRequest(question=case["question"])
            response = await rag.answer(request, store)
            review = Review(case=case, response=response, configuration=tag)
            file.write(review.model_dump_json() + "\n")
            file.flush()


def collect_local(cases, faq_path: Path, output: Path) -> None:
    from app.services.faq_search import FaqSearch
    from app.services.local_encoder import QuestionEncoder
    from scripts.prepare_faq import prepare

    private_output(output)
    title, docs, _ = prepare(faq_path)
    search = FaqSearch(title, docs, QuestionEncoder())
    with output.open("x", encoding="utf-8") as file:
        for case in cases:
            answer = search.answer(ChatRequest(question=case["question"]))
            row = Review(case=case, response=answer, configuration="local-faq")
            file.write(row.model_dump_json() + "\n")


def score(cases, path: Path) -> str:
    rows = [Review.model_validate_json(line) for line in path.read_text("utf-8-sig").splitlines()]
    if not cases or [row.case for row in rows] != cases:
        raise ValueError("Incomplete results or questions changed since collection.")
    groups = {"in_scope": [], "off_topic": []}
    for row in rows:
        groups[row.case["type"]].append(row)
    club = groups["in_scope"]
    outside = groups["off_topic"]
    cited = sum(bool(r.response.citations) for r in club)
    refused = sum(
        r.response.answer in (rag.OFF_TOPIC, rag.OFF_TOPIC_VI) and not r.response.citations
        for r in outside
    )
    report = [
        f"Club answers with citations {cited}/{len(club)}",
        f"Explicit off-topic refusals {refused}/{len(outside)}",
    ]
    pending = sum(r.correct is None for r in rows)
    if pending:
        report.append(f"Awaiting human review of {pending} answers. No accuracy score yet.")
    else:
        for name, group in groups.items():
            if group:
                report.append(
                    f"Reviewed {name} passes {sum(r.correct is True for r in group)}/{len(group)}"
                )
        report.append(
            f"Overall reviewed accuracy {sum(r.correct is True for r in rows) / len(rows):.1%}"
        )
    return "\n".join(report)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--questions", type=Path, default=REPO_ROOT / "eval/questions.csv")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--collect-free", type=Path, help="Run live RAG and save private JSONL")
    action.add_argument("--resume-free", type=Path, help="Continue a partial free-provider run")
    action.add_argument(
        "--collect-local",
        type=Path,
        nargs=2,
        metavar=("FAQ_CSV", "OUTPUT_JSONL"),
        help="Run the same questions against the local FAQ encoder",
    )
    action.add_argument("--score", type=Path, help="Score reviewed JSONL offline")
    args = parser.parse_args()
    try:
        cases = load_questions(args.questions)
        counts = Counter(c["type"] for c in cases)
        print(f"QA set: {counts['in_scope']}/20 club, {counts['off_topic']}/5 off-topic.")
        if args.score:
            print(score(cases, args.score))
        elif args.collect_free or args.resume_free or args.collect_local:
            if not cases:
                parser.error("Add QA questions before collecting answers.")
            if args.collect_local:
                collect_local(cases, *args.collect_local)
            else:
                asyncio.run(
                    collect(
                        cases, args.collect_free or args.resume_free, resume=bool(args.resume_free)
                    )
                )
            print("Saved responses for human review.")
        else:
            print("Validation only. No model calls or database requests.")
    except ValidationError:
        parser.error("Invalid question or review data.")
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))
    except Exception:
        parser.error("Collection failed. Check service settings and quota. Results may be partial.")


if __name__ == "__main__":
    main()
