from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, PositiveInt, field_validator


class ChatMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    question: str = Field(min_length=1, max_length=1000)
    language: Literal["en", "vi"] | None = None
    # Conversation lives in the visitor's browser only; the client may send recent turns.
    history: list[ChatMessage] = Field(default_factory=list)

    @field_validator("history", mode="before")
    @classmethod
    def recent_history(cls, value):
        return value[-4:] if isinstance(value, list) else value


class Citation(BaseModel):
    document_id: str
    title: str
    section: str | None = None
    url: str | None = None
    excerpt: str | None = Field(
        default=None, max_length=1400, exclude_if=lambda value: value is None
    )


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list, max_length=2, exclude_if=lambda v: not v)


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
