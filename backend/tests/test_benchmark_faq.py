import json
from types import SimpleNamespace

import pytest

from app.schemas.chat import ChatResponse, Citation
from scripts.benchmark_faq import evaluate


def test_benchmark_counts_missing_wrong_language_and_unsupported(tmp_path):
    path = tmp_path / "examples.jsonl"
    expected = ["001-en", "001-vi", "001-en", None, None]
    path.write_text(
        "\n".join(json.dumps({"question": str(i), "expected": x}) for i, x in enumerate(expected))
    )
    citation = Citation(title="Testing", document_id="demo", section="001-en / demo")
    found = ChatResponse(answer="A", citations=[citation])
    missed = ChatResponse(answer="Unknown")
    predictions = [found, found, missed, missed, found]
    search = SimpleNamespace(exact={}, answer=lambda req: predictions[int(req.question)])
    assert evaluate(search, path) == {
        "correct": 1,
        "wrong_source": 1,
        "missed": 1,
        "declined": 1,
        "false_accept": 1,
    }
    search.exact["1"] = "001"
    with pytest.raises(ValueError, match="verbatim"):
        evaluate(search, path)
