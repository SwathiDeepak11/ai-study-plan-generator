from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TopicCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    unit_name: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=2000)
    difficulty: int = Field(default=3, ge=1, le=5)
    estimated_minutes: int = Field(default=60, ge=5, le=600)


class TopicUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    unit_name: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    difficulty: int | None = Field(default=None, ge=1, le=5)
    estimated_minutes: int | None = Field(default=None, ge=5, le=600)


class TopicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_id: int
    unit_name: str
    title: str
    description: str
    position: int
    difficulty: int
    estimated_minutes: int
    is_completed: bool
    completed_at: datetime | None


class ReorderRequest(BaseModel):
    topic_ids: list[int]


class CompleteRequest(BaseModel):
    is_completed: bool