from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ExplainRequest(BaseModel):
    topic_id: int
    level: Literal["beginner", "intermediate", "advanced"] = "beginner"


class SummaryRequest(BaseModel):
    course_id: int
    topic_id: int | None = None


class PracticeRequest(BaseModel):
    course_id: int
    topic_id: int | None = None
    count: int = Field(default=5, ge=3, le=10)


class EvaluateRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    model_answer: str = Field(default="", max_length=3000)
    student_answer: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    created_at: datetime


class ChatExchangeOut(BaseModel):
    user: ChatMessageOut
    assistant: ChatMessageOut