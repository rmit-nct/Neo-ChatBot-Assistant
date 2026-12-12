from scripts.check_faq import check


def test_offline_end_to_end(tmp_path):
    csv = tmp_path / "input.csv"
    csv.write_text(
        "id,category,language,question,answer,source\n"
        "001-en,about,en,What is this?,A demo https://example.org/,Sample\n"
        "001-vi,about,vi,Đây là gì?,Bản mẫu.,Sample\n",
        encoding="utf-8",
    )
    assert check(csv) == 2
