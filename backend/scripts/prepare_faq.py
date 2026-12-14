"""Validate the bilingual NCT CSV offline. Export admin-ready Markdown only on request."""

import argparse
import csv
import re
from collections import defaultdict
from pathlib import Path

from app.services.passages import Passage, parse_document

CATEGORIES = {
    "about": "about",
    "mission": "about",
    "workshops": "events",
    "industry": "about",
    "projects": "projects",
    "neo_league": "events",
    "achievements": "history",
    "culture": "about",
    "membership": "joining",
    "contact": "about",
}
# The brochure groups founding date, departments and president under broader topics.
BROCHURE_TOPICS = {"003": "history", "035": "departments", "037": "eb"}
FIELDS = {"id", "category", "language", "question", "answer", "source"}


def prepare(path: Path) -> tuple[str, dict[str, bytes], int]:
    grouped = defaultdict(list)
    pairs = defaultdict(dict)
    sources = set()
    skipped = 0
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file, strict=True)
        if set(reader.fieldnames or []) != FIELDS or len(reader.fieldnames) != len(FIELDS):
            raise ValueError("Expected the six NCT FAQ columns.")
        for row in reader:
            if None in row or any(not (value or "").strip() for value in row.values()):
                raise ValueError(f"Missing or extra field on line {reader.line_num}.")
            row = {k: v.strip() for k, v in row.items()}
            lang, topic = row["language"], row["category"]
            match = re.fullmatch(r"([0-9]+)-(en|vi)", row["id"])
            if not match or match[2] != lang or lang in pairs[match[1]]:
                raise ValueError(f"Invalid or duplicate language ID on line {reader.line_num}.")
            number = match[1]
            pairs[number][lang] = topic
            sources.add(row["source"])
            if topic == "fallback":
                skipped += 1
                continue
            if topic not in CATEGORIES:
                raise ValueError(f"Unmapped category on line {reader.line_num}.")
            category = CATEGORIES[topic]
            if row["source"] == "NCT Brochure Sem C 2026":
                category = BROCHURE_TOPICS.get(number, category)
            body = "\n".join(" ".join(row[key].splitlines()) for key in ("question", "answer"))
            grouped[category].append(Passage(f"{row['id']} / {topic}", body))

    if len(sources) != 1 or not grouped:
        raise ValueError("Provide one nonempty brochure per file.")
    if any(pair.get("en") != pair.get("vi") for pair in pairs.values()):
        raise ValueError("Each English entry needs a matching Vietnamese entry and category.")

    documents = {}
    for category, passages in grouped.items():
        content = "\n\n".join(f"## {p.section}\n\n{p.content}" for p in passages).encode()
        if parse_document(f"{category}.md", content) != passages:
            raise ValueError(f"An entry in {category} cannot be indexed as one intact passage.")
        documents[category] = content
    return sources.pop(), documents, skipped


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--out", type=Path, help="New local directory outside the repository")
    args = parser.parse_args()
    try:
        _, documents, skipped = prepare(args.csv)
        counts = {k: len(parse_document(k + ".md", data)) for k, data in documents.items()}
        for category, count in sorted(counts.items()):
            print(f"{category}.md  {count} passages")
        print(f"{sum(counts.values())} searchable entries, {skipped} fallbacks excluded.")
        if args.out:
            if args.out.resolve().is_relative_to(Path(__file__).resolve().parents[2]):
                parser.error("Choose a new private directory outside this repository.")
            args.out.mkdir()
            for category, data in documents.items():
                (args.out / f"{category}.md").write_bytes(data)
            print("Local files created. No uploads.")
        else:
            print("Dry run. No files written or uploaded.")
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
