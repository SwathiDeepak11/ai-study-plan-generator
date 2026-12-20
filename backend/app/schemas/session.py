from datetime import date, datetime

from pydantic import BaseModel, Field


class SessionStart(BaseModel):
    course_id: int
    topic_id: int | None = None


class SessionEnd(BaseModel):
    notes: str = Field(default="", max_length=2000)


class ManualSession(BaseModel):
    course_id: int
    topic_id: int | None = None
    minutes: int = Field(ge=1, le=720)
    study_date: date | None = None
    notes: str = Field(default="", max_length=2000)


class SessionOut(BaseModel):
    id: int
    course_id: int
    course_title: str
    topic_id: int | None
    topic_title: str | None
    started_at: datetime
    ended_at: datetime | None
    minutes: int
    notes: str