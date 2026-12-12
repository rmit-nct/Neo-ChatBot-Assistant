from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.schemas.chat import ChatRequest
from app.services import kb_store, llm
from app.services.faq_search import FaqSearch, terms
from app.services.rag import FALLBACK_ANSWER, FALLBACK_VI, OFF_TOPIC, OFF_TOPIC_VI


class ExampleEncoder:
    def encode(self, questions):
        return [[1.0, 0.0] if "fee" in q else [0.99, 0.141] for q in questions]


def test_creation_date_and_project_examples_are_distinct():
    assert terms("What year was the club created?") == {"founded"}
    assert terms("Which projects have you created?") == {"project", "built"}
    assert terms("Bạn cho mình hỏi về các ban") & {"team"}
    assert "team" not in terms("Bạn cho mình hỏi về NCT")
    assert "join" not in terms("Thành lập vào năm nào?")


@pytest.fixture
def faq():
    docs = {
        "joining": (
            "## 010-en / membership\nIs there a membership fee?\nFree for students.\n"
            "## 010-vi / membership\nCó mất phí không?\nMiễn phí cho sinh viên.\n"
            "## 012-en / membership\nHow to join?\nApply online.\n"
            "## 012-vi / membership\nTham gia thế nào?\nĐăng ký trực tuyến."
        ).encode()
    }
    return FaqSearch("Demo brochure", docs, ExampleEncoder())


def test_local_mode_routes_only_to_local_index(faq, monkeypatch):
    for module, name in [(kb_store, "get_store"), (llm, "embed"), (llm, "complete")]:
        monkeypatch.setattr(module, name, AsyncMock(side_effect=AssertionError("remote call")))
    with TestClient(create_app(faq=faq), base_url="http://localhost") as client:
        res = client.post("/api/chat", json={"question": "How much does membership cost?"})
        assert res.status_code == 200
        assert res.json()["answer"] == "Free for students."
        assert res.json()["citations"][0]["section"] == "010-en / membership"
        assert res.json()["citations"][0]["excerpt"] == (
            "Is there a membership fee?\nFree for students."
        )
        assert client.get("/api/admin/documents").status_code == 404
        assert client.get("/health", headers={"Host": "third-party.example"}).status_code == 400


def test_each_turn_selects_the_matching_answer_and_citation_language(faq):
    history = []
    with TestClient(create_app(faq=faq), base_url="http://localhost") as client:
        for question, expected, lang in [
            ("Is there a membership fee?", "Free for students.", "en"),
            ("Có mất phí không?", "Miễn phí cho sinh viên.", "vi"),
            ("Is there a membership fee?", "Free for students.", "en"),
            ("Co mat phi khong?", "Miễn phí cho sinh viên.", "vi"),
        ]:
            reply = client.post("/api/chat", json={"question": question, "history": history})
            assert reply.status_code == 200
            assert reply.json()["answer"] == expected
            assert reply.json()["citations"][0]["section"] == f"010-{lang} / membership"
            history.append({"role": "user", "content": question})
            history.append({"role": "assistant", "content": expected})


def test_english_question_can_select_paired_translation(faq):
    response = faq.answer(ChatRequest(question="IS THERE A MEMBERSHIP FEE", language="vi"))
    assert response.answer == "Miễn phí cho sinh viên."
    assert response.citations[0].section.startswith("010-vi")
    assert faq.match("co mat phi khong").number == "010"


@pytest.mark.parametrize("question", ["Hi", "What is the WiFi password?", "fee " * 50])
def test_high_score_alone_never_authorizes_a_match(faq, question):
    assert not faq.answer(ChatRequest(question=question)).citations


@pytest.mark.parametrize(
    ("question", "expected"),
    [
        ("Write a poem about rain.", OFF_TOPIC),
        ("Trời mưa không?", OFF_TOPIC_VI),
        ("Which room is the next meeting in?", FALLBACK_ANSWER),
        ("CLB họp ở phòng nào?", FALLBACK_VI),
    ],
)
def test_scope_and_missing_information_have_different_replies(faq, question, expected):
    response = faq.answer(ChatRequest(question=question))
    assert response.answer == expected
    assert not response.citations and not response.suggestions


def test_ambiguous_match_fails_closed():
    docs = {"demo": b"## 001-en / about\nFee for X?\nOne\n## 002-en / about\nFee for Y?\nTwo"}
    search = FaqSearch("Demo", docs, ExampleEncoder())
    reply = search.answer(ChatRequest(question="Is there a fee?"))
    assert not reply.citations
    assert set(reply.suggestions) == {"Fee for X?", "Fee for Y?"}
    clarified = search.answer(ChatRequest(question=reply.suggestions[0]))
    assert clarified.answer == "One"
    assert not clarified.suggestions


@pytest.mark.parametrize("phrase", ["mùa hai", "mùa thứ 2", "mùa thứ hai", "second season"])
def test_season_number_cannot_drift_to_upcoming_edition(phrase):
    docs = {
        "events": (
            "## 001-vi / events\nNeo League mùa 1 là gì?\nFirst\n"
            "## 002-vi / events\nNeo League mùa 2 là gì?\nSecond\n"
            "## 003-vi / events\nNeo League mùa tiếp theo là khi nào?\nNext"
        ).encode()
    }
    faq = FaqSearch("Example", docs, ExampleEncoder())
    assert faq.match(f"Neo League {phrase}").number == "002"
    assert faq.match("Neo League mùa 9").number is None
    assert faq.match("Neo League season twelve").number is None
