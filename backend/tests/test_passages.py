from io import BytesIO

import pytest
from docx import Document
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.services.passages import MAX_CHARS, Passage, parse_document


def test_markdown_preserves_sections_and_unicode_across_splits():
    text = "Hội viên " * 220
    data = ("\ufeff# First\n\n" + text + "\n## Next\nAnswer.").encode()
    passages = parse_document("club.MD", data)
    assert [p.section for p in passages] == ["First", "First", "Next"]
    assert all(0 < len(p.content) <= MAX_CHARS for p in passages)
    assert " ".join(p.content for p in passages[:-1]) == text.strip()


def test_plain_text_keeps_hashes_and_splits_unbroken_text():
    assert parse_document("a.txt", b"# Test") == [Passage("Overview", "# Test")]
    chunks = parse_document("a.txt", b"a" * (MAX_CHARS + 7))
    assert [len(p.content) for p in chunks] == [MAX_CHARS, 7]


def test_word_heading_and_table():
    document = Document()
    document.add_heading("Board", level=1)
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Role"
    table.cell(0, 1).text = "Name"
    data = BytesIO()
    document.save(data)
    assert parse_document("a.docx", data.getvalue()) == [Passage("Board", "Role | Name")]


def test_pdf_keeps_original_page_number_after_blank_page():
    writer = PdfWriter()
    writer.add_blank_page(200, 200)
    page = writer.add_blank_page(200, 200)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
    )
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 10 10 Td (Club facts) Tj ET")
    page[NameObject("/Contents")] = stream
    data = BytesIO()
    writer.write(data)
    assert parse_document("a.pdf", data.getvalue()) == [Passage("Page 2", "Club facts")]


@pytest.mark.parametrize(
    ("name", "data"),
    [("a.md", b"# Header"), ("a.exe", b"abc"), ("a.txt", b" \x00"), ("a.txt", b"\xff")],
)
def test_no_empty_or_unsupported_documents(name, data):
    with pytest.raises(ValueError):
        parse_document(name, data)
