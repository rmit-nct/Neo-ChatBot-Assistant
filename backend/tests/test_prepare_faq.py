import sys

import pytest

from app.services.passages import parse_document
from scripts.prepare_faq import main, prepare

HEADER = "id,category,language,question,answer,source\n"
PAIR = (
    '003-en,about,en,"When, exactly?",2020,NCT Brochure Sem C 2026\n'
    "003-vi,about,vi,Khi nào?,2020,NCT Brochure Sem C 2026\n"
)


def test_bilingual_export_preserves_citations_and_skips_fallback(tmp_path, monkeypatch, capsys):
    path = tmp_path / "input.csv"
    path.write_text(
        HEADER + PAIR + PAIR.replace("003", "004").replace("about", "fallback"),
        encoding="utf-8-sig",
    )
    source, docs, skipped = prepare(path)
    assert source == "NCT Brochure Sem C 2026"
    assert list(docs) == ["history"]
    assert skipped == 2
    monkeypatch.setattr(sys, "argv", ["prepare_faq", str(path)])
    main()
    assert list(tmp_path.iterdir()) == [path]
    assert "When" not in capsys.readouterr().out
    out = tmp_path / "preview"
    monkeypatch.setattr(sys, "argv", ["prepare_faq", str(path), "--out", str(out)])
    main()
    passages = parse_document("history.md", (out / "history.md").read_bytes())
    assert passages[0].section == "003-en / about"
    assert passages[0].content == "When, exactly?\n2020"
    assert passages[1].content == "Khi nào?\n2020"
    with pytest.raises(SystemExit):
        main()  # refuse to overwrite an existing directory


@pytest.mark.parametrize(
    "rows",
    [
        PAIR + PAIR,
        PAIR.splitlines()[0],
        PAIR.replace("003-vi", "003-en"),
        PAIR.replace("about", "other"),
        PAIR.replace("2020", ""),
        PAIR.replace("2020", "x" * 1500),
        PAIR.replace("2020", "# heading"),
        PAIR.replace("about", "mission", 1),
    ],
)
def test_rejects_ambiguous_or_split_entries(tmp_path, rows):
    path = tmp_path / "broken.csv"
    path.write_text(HEADER + rows, encoding="utf-8")
    with pytest.raises(ValueError):
        prepare(path)
