from pydantic import BaseModel, Field


class FeedbackRequest(BaseModel):
    """Anonymous feedback: no name, email or IP is stored."""

    question: str = Field(min_length=1)
    answer: str = Field(min_length=1)
    helpful: bool | None = None
    flagged: bool = False
    comment: str | None = Field(default=None, max_length=1000)
