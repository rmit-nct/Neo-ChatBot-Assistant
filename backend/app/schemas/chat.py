from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, PositiveInt


class ChatMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    # Conversation lives in the visitor's browser only; the client may send recent turns.
    history: list[ChatMessage] = []


class Citation(BaseModel):
    document_id: str
    title: str
    section: str | None = None
    url: str | None = None


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation] = []


class Decision(BaseModel):
    """Internal chat model response. Source numbers refer only to the supplied passages."""

    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)

    status: Literal["answered", "unknown", "off_topic"]
    answer: str = Field(default="", max_length=2000)
    sources: list[PositiveInt] = Field(default_factory=list, max_length=10)

    @classmethod
    def provider_format(cls) -> dict:
        # Strict endpoints require all properties. Keep accepting shorter abstentions locally.
        schema = cls.model_json_schema()
        schema["required"] = list(schema["properties"])
        for prop in schema["properties"].values():
            prop.pop("default", None)
        return {
            "type": "json_schema",
            "json_schema": {"name": "club_answer", "strict": True, "schema": schema},
        }
