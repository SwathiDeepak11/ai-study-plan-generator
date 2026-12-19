from datetime import date, datetime

from pydantic import BaseModel, Field


class CourseCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=2000)
    exam_date: date | None = None
    daily_study_hours: float = Field(default=2.0, ge=0.5, le=16)
    syllabus_text: str = Field(default="", max_length=60000)


class CourseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    exam_date: date | None = None
    daily_study_hours: float | None = Field(default=None, ge=0.5, le=16)


class SyllabusTextIn(BaseModel):
    text: str = Field(max_length=60000)


class CourseOut(BaseModel):
    id: int
    title: str
    description: str
    exam_date: date | None
    daily_study_hours: float
    created_at: datetime
    syllabus_chars: int
    topic_count: int
    completed_topics: int


class CourseDetailOut(CourseOut):
    syllabus_text: str