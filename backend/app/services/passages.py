"""Extract bounded text passages with stable page or heading labels for citations."""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from docx import Document
from docx.table import Table
from pypdf import PdfReader

MAX_CHARS = 1400
MAX_PASSAGES = 200
HEADING = re.compile(r"^#{1,6}\s+(.+?)\s*$")


@dataclass(frozen=True)
class Passage:
    section: str
    content: str


def _word_lines(data: bytes) -> Iterator[str]:
    with ZipFile(BytesIO(data)) as archive:
        if sum(entry.file_size for entry in archive.infolist()) > 50 * 1024 * 1024:
            raise ValueError("DOCX exceeds the expanded size limit.")
    for block in Document(BytesIO(data)).iter_inner_content():
        if isinstance(block, Table):
            for row in block.rows:
                yield " | ".join(cell.text.strip() for cell in row.cells)
        elif block.style and block.style.name.startswith("Heading"):
            yield "# " + block.text
        else:
            yield block.text


def _sections(filename: str, data: bytes) -> Iterator[tuple[str, str]]:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted or len(reader.pages) > MAX_PASSAGES:
            raise ValueError("Provide an unlocked PDF of up to 200 pages.")
        for number, page in enumerate(reader.pages, 1):
            yield f"Page {number}", page.extract_text()
        return
    if ext == ".docx":
        lines = _word_lines(data)
    elif ext in {".md", ".txt"}:
        lines = iter(data.decode("utf-8-sig").splitlines())
    else:
        raise ValueError("Expected a PDF, DOCX, Markdown or text file.")

    section = "Overview"
    body = []
    for line in lines:
        if ext != ".txt" and (match := HEADING.fullmatch(line)):
            yield section, "\n".join(body)
            section = match[1].strip()[:200]
            body = []
        else:
            body.append(line)
    yield section, "\n".join(body)


def parse_document(filename: str, data: bytes) -> list[Passage]:
    passages = []
    for section, raw in _sections(filename, data):
        text = raw.replace("\x00", "").strip()
        while text:
            if len(passages) >= MAX_PASSAGES:
                raise ValueError("Split the document into smaller files before uploading.")
            end = MAX_CHARS
            if len(text) > MAX_CHARS:
                for separator in ("\n", ". ", " "):
                    boundary = text.rfind(separator, MAX_CHARS // 2, MAX_CHARS)
                    if boundary >= 0:
                        end = boundary + 1
                        break
            passages.append(Passage(section, text[:end].rstrip()))
            text = text[end:].lstrip()
    if not passages:
        raise ValueError("No text found. Scanned documents need OCR before upload.")
    return passages
