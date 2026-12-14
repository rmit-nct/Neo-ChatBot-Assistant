import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.core.config import Settings
from app.schemas.chat import ChatResponse, Citation
from app.services import kb_store, rag
from scripts import evaluate

HEADER = ",".join(evaluate.HEADERS) + "\n"
CLUB = "1,What is this?,A demo,Handbook,in_scope\n"
OTHER = "2,Write fiction,,,off_topic\n"


def test_review_requires_every_original_question_and_a_human_verdict(tmp_path, monkeypatch):
    path = tmp_path / "questions.csv"
    path.write_text(HEADER + CLUB + OTHER)
    cases = evaluate.load_questions(path)
    results = tmp_path / "results.jsonl"
    settings = Settings(_env_file=None, openrouter_allow_paid=False, openrouter_api_key="test")
    monkeypatch.setattr(evaluate, "INTERVAL_SECONDS", 0)
    monkeypatch.setattr(evaluate, "get_settings", lambda: settings)
    monkeypatch.setattr(kb_store, "get_store", AsyncMock())
    responses = [
        ChatResponse(answer="A demo.", citations=[Citation(document_id="d", title="Handbook")]),
        ChatResponse(answer=rag.OFF_TOPIC),
    ]
    monkeypatch.setattr(rag, "answer", AsyncMock(side_effect=responses))
    asyncio.run(evaluate.collect(cases, results))
    report = evaluate.score(cases, results)
    assert "citations 1/1" in report
    assert "refusals 1/1" in report
    assert "No accuracy score" in report
    with pytest.raises(FileExistsError):
        asyncio.run(evaluate.collect(cases, results))
    with pytest.raises(ValueError):
        evaluate.score(cases[::-1], results)
    rows = [json.loads(line) for line in results.read_text("utf-8").splitlines()]
    rows[0]["correct"], rows[1]["correct"] = False, True
    results.write_text("\n".join(json.dumps(r) for r in rows), encoding="utf-8")
    assert "accuracy 50.0%" in evaluate.score(cases, results)


def test_resume_skips_saved_answers_and_refuses_mixed_runs(tmp_path, monkeypatch):
    path = tmp_path / "questions.csv"
    path.write_text(HEADER + CLUB + OTHER)
    cases = evaluate.load_questions(path)
    output = tmp_path / "resume.jsonl"
    config = Settings(_env_file=None, openrouter_allow_paid=False, openrouter_api_key="fake-key")
    monkeypatch.setattr(evaluate, "get_settings", lambda: config)
    monkeypatch.setattr(evaluate, "INTERVAL_SECONDS", 0)
    monkeypatch.setattr(kb_store, "get_store", AsyncMock())
    answer = AsyncMock(
        side_effect=[
            ChatResponse(answer="First"),
            TimeoutError(),
            ChatResponse(answer=rag.OFF_TOPIC),
        ]
    )
    monkeypatch.setattr(rag, "answer", answer)
    with pytest.raises(TimeoutError):
        asyncio.run(evaluate.collect(cases, output))
    before = output.read_bytes()
    assert b"fake-key" not in before
    with pytest.raises(ValueError):
        asyncio.run(evaluate.collect(cases[::-1], output, resume=True))
    original = config.rag_top_k
    config.rag_top_k = 7
    with pytest.raises(ValueError):
        asyncio.run(evaluate.collect(cases, output, resume=True))
    config.rag_top_k = original
    assert output.read_bytes() == before
    asyncio.run(evaluate.collect(cases, output, resume=True))
    asyncio.run(evaluate.collect(cases, output, resume=True))
    assert answer.await_count == 3
    assert output.read_bytes().startswith(before)
    assert len(output.read_text().splitlines()) == 2


@pytest.mark.parametrize("key,paid", [("", False), ("test", True)])
def test_live_collection_blocked_before_access(tmp_path, key, paid, monkeypatch):
    settings = SimpleNamespace(openrouter_allow_paid=paid, openrouter_api_key=key)
    monkeypatch.setattr(evaluate, "get_settings", lambda: settings)
    monkeypatch.setattr(kb_store, "get_store", AsyncMock())
    with pytest.raises(ValueError):
        asyncio.run(evaluate.collect([], tmp_path / "out.jsonl"))
    kb_store.get_store.assert_not_awaited()


@pytest.mark.parametrize("body", [CLUB + CLUB, "1,Demo?,A,,in_scope", "2,Demo?,,,other"])
def test_invalid_qa_cases(tmp_path, body):
    path = tmp_path / "questions.csv"
    path.write_text(HEADER + body)
    with pytest.raises(ValueError):
        evaluate.load_questions(path)
