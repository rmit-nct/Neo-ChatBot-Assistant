"""Conservative question matching for a small, bilingual FAQ. Answers are never generated."""

import math
import re
import unicodedata
from dataclasses import dataclass
from typing import Protocol
from uuid import NAMESPACE_URL, uuid5

from app.schemas.chat import ChatRequest, ChatResponse, Citation
from app.services.passages import parse_document
from app.services.rag import FALLBACK_ANSWER, FALLBACK_VI, OFF_TOPIC, OFF_TOPIC_VI, detect_language


class Encoder(Protocol):
    def encode(self, questions: list[str]) -> list[list[float]]: ...


def fold(text: str) -> str:
    text = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    return " ".join(
        re.findall(r"[a-z0-9]+", "".join(c for c in text if not unicodedata.combining(c)))
    )


# Group common paraphrases of club vocabulary. The source record decides the answer.
TOPICS = {
    "name": r"stand for|full name|acronym|viet tat|name|letters",
    "founded": r"founded|established|formed|start(?:ed)?|beg[ai]n|thanh lap|ra doi",
    "location": r"based|located|location|campus|o dau|dia diem|co so",
    "slogan": r"slogan|motto|khau hieu",
    "culture": r"culture|life|van hoa",
    "achievement": r"achiev(?:ed|ements?)|won|awards?|thanh tich",
    "size": r"big|large|size|how many members|number of members|bao nhieu thanh vien",
    "events": r"activities|events?|hoat dong|su kien",
    "workshop": r"workshops?",
    "company": r"compan(?:y|ies)|business(?:es)?|industry|corporate|doanh nghiep|cong ty",
    "partner": r"partners?|doi tac",
    "visit": r"visits?|trips?|tham quan",
    "sponsor": r"sponsor(?:s|ed|ship)?|backed|tai tro",
    "tech": r"tech(?:nolog(?:y|ies))?|cong nghe",
    "project": r"projects?|du an",
    "built": r"built|past|previous|examples?|da lam|cu",
    "team": r"teams?|departments?|divisions?|phong ban|ban",
    "join": r"join(?:ing)?|sign up|apply|become a member|register|tham gia|dang ky|gia nhap",
    "code": r"cod(?:e|ed|ing)|programming|lap trinh",
    "experience": r"experience|knowledge|skills?|kinh nghiem|biet",
    "need": r"need|required|requirement|can biet",
    "fee": r"fees?|costs?|price|pay|(?:hoi )?phi|bao nhieu tien",
    "benefits": r"benefits?|advantages?|perks?|why should|duoc gi",
    "contact": r"contact|reach|get in touch|email(?: address)?|lien he|lien lac",
    "website": r"web ?site|trang web",
    "president": r"president|leads|chu nhiem",
    "season1": r"season (?:one|1)|first season|mua (?:(?:thu )?(?:1|mot|nhat)|dau tien)",
    "season2": r"season (?:two|2)|second season|mua (?:thu )?(?:2|hai)",
    "next": r"next|tiep theo|sap toi",
}
PHRASES = re.compile(r"\b(?:" + "|".join(f"(?P<{k}>{v})" for k, v in TOPICS.items()) + r")\b")
STOP = set(
    """
nct club clb rmit the a an of at to for in or it its what who why how when where is are was does
do has have and which can i me my any this that your you we our please about there did would like
s members member membership get from show could something anything still some more information
year many much tell mean run choose with organise organize organized kind
first current currently attend use students student things see explain
find on available link learn major semester take part now different
la gi cua cho o co nao nhung minh toi em duoc cach the nao de nay mot cac toi muon vay khong
khi thi nhu ve voi bao nhieu thanh vien lam the nao sao nam xem chua va to chuc
xin thuong ke ten vai ma vao
""".split()  # noqa: SIM905
)


def terms(text: str) -> set[str]:
    # Disambiguate the Vietnamese pronoun "bạn" before folding accents ("ban" = team).
    text = re.sub(r"\bbạn\b", "", unicodedata.normalize("NFC", text), flags=re.I)
    key = re.sub(r"\b(cau lac bo|cum tu|hien nay|hien tai|gioi thieu|thong tin)\b", " ", fold(text))
    key = re.sub(r"\bthu phi\b", "phi", key)
    words = set(PHRASES.sub(lambda m: m.lastgroup, key).split()) - STOP
    if "created" in words:
        words.remove("created")
        words.add("built" if "project" in words else "founded")
    if "join" in words and "location" in words:
        words.discard("location")
    if "team" in words:
        words.discard("join")
    if "tech" in words:
        words.discard("project")
    if "league" in words:
        words.discard("events")
    return words


@dataclass(frozen=True)
class Entry:
    language: str
    section: str
    question: str
    answer: str
    document_id: str


@dataclass(frozen=True)
class Match:
    number: str | None = None
    related: tuple[str, ...] = ()


def missing_answer(question: str, language: str) -> str:
    """Use a scope reminder for unrelated questions, a contact route for club unknowns."""
    club_reference = re.search(
        r"\b(nct|neo|club|clb|cau lac bo|members?|membership|meeting|eb|board|thanh vien|hop)\b",
        fold(question),
    )
    club_topic = terms(question).intersection(TOPICS) - {"next", "name", "need", "experience"}
    if club_reference or club_topic:
        return FALLBACK_VI if language == "vi" else FALLBACK_ANSWER
    return OFF_TOPIC_VI if language == "vi" else OFF_TOPIC


class FaqSearch:
    def __init__(self, title: str, documents: dict[str, bytes], encoder: Encoder):
        self.title = title
        self.encoder = encoder
        self.pairs: dict[str, dict[str, Entry]] = {}
        self.exact = {}
        for category, data in documents.items():
            doc_id = str(uuid5(NAMESPACE_URL, f"neo:faq:{title}/{category}"))
            for passage in parse_document(category + ".md", data):
                number, language = passage.section.split()[0].split("-")
                question, answer = passage.content.split("\n", 1)
                key = fold(question)
                if not key or self.exact.setdefault(key, number) != number:
                    raise ValueError("Ambiguous normalized FAQ question.")
                self.pairs.setdefault(number, {})[language] = Entry(
                    language, passage.section, question, answer, doc_id
                )
        questions = [(n, row.question) for n, pair in self.pairs.items() for row in pair.values()]
        vectors = encoder.encode([q for _, q in questions])
        self.rows = [(n, terms(q), v) for (n, q), v in zip(questions, vectors, strict=True)]

    def match(self, question: str) -> Match:
        key = fold(question)
        if not key or len(key.split()) > 45:
            return Match()
        if key in self.exact:
            return Match(self.exact[key])
        if re.search(r"\b(?:vice president|pho chu nhiem|password|mat khau|phone number)\b", key):
            return Match()
        if re.fullmatch(
            r"(?:(?:could|can) you )?(?:about|tell me about|introduce|gioi thieu(?: ve)?) "
            r"(?:clb |the club )?nct",
            key,
        ):
            return Match(self.exact.get("what is nct"))
        words = terms(question)
        if not words:
            return Match()
        # Never reinterpret an unrecognized season number as a request for the next one.
        if "league" in words and words & {"season", "mua"} and "next" not in words:
            return Match()
        # A date of founding cannot identify a founder. A general description of
        # events cannot establish a venue, a schedule or how to contact a speaker.
        if "founded" in words and re.search(r"\b(who|ai)\b", key):
            return Match()
        if words & {"workshop", "events", "visit"} and re.search(
            r"\b(when|where|which day|time|venue|o dau|khi nao|may gio)\b", key
        ):
            return Match()
        # Short generic questions often omit the club's name. Resolve the reference
        # only for the embedding. Preserve the original terms for rejecting other subjects.
        context = question
        if "nct" not in key.split():
            context = re.sub(r"\b(the club|clb|câu lạc bộ)\b", "NCT", question, flags=re.I)
        (vector,) = self.encoder.encode([context])
        scores = {}
        related = {}
        for number, anchors, embedding in self.rows:
            if {"next", "season1", "season2"} & (words - anchors):
                continue
            common = words & anchors
            if not common:
                continue
            coverage = len(common) / len(words)
            similarity = math.sumprod(vector, embedding)
            if similarity >= 0.80 and coverage >= 0.25:
                # Lower-confidence matches may offer questions, never automatic answers.
                related[number] = max(related.get(number, 0), similarity + 0.06 * coverage)
            # Allow a generic category alongside a strongly matching named project.
            if coverage <= 0.5 and not (similarity >= 0.90 and words - anchors == {"project"}):
                continue
            if similarity < 0.76:
                continue
            lexical = 2 * len(common) / (len(words) + len(anchors))
            score = similarity + 0.10 * coverage + 0.08 * lexical
            if words == anchors:
                score += 0.025
            scores[number] = max(scores.get(number, 0), score)

        ranked = sorted(scores, key=scores.get, reverse=True)
        if (
            ranked
            and scores[ranked[0]] >= 0.90
            and (len(ranked) == 1 or scores[ranked[0]] - scores[ranked[1]] >= 0.012)
        ):
            return Match(ranked[0])
        choices = sorted(related, key=related.get, reverse=True)
        return Match(related=tuple(choices[:2]))

    def answer(self, request: ChatRequest) -> ChatResponse:
        lang = request.language or detect_language(request.question)
        match = self.match(request.question)
        if match.related:
            return ChatResponse(
                answer=(
                    "Mình chưa chắc bạn đang hỏi về điều gì. Bạn muốn xem câu hỏi nào dưới đây?"
                    if lang == "vi"
                    else "I’m not sure which answer fits. Did you mean one of these?"
                ),
                suggestions=[self.pairs[n][lang].question for n in match.related],
            )
        if not match.number:
            return ChatResponse(answer=missing_answer(request.question, lang))
        entry = self.pairs[match.number][lang]
        citation = Citation(
            document_id=entry.document_id,
            title=self.title,
            section=entry.section,
            excerpt=f"{entry.question}\n{entry.answer}",
        )
        return ChatResponse(answer=entry.answer, citations=[citation])
