from datetime import date

from pydantic import BaseModel, Field


class PlanRequest(BaseModel):
    exam_date: date
    daily_study_hours: float = Field(ge=0.5, le=16)
    start_date: date | None = None
    estimate_with_ai: bool = True


class DayNotesUpdate(BaseModel):
    notes: str = Field(max_length=1000)


class ItemMinutesUpdate(BaseModel):
    minutes: int = Field(ge=5, le=480)


class PlanItemOut(BaseModel):
    id: int
    topic_id: int
    topic_title: str
    unit_name: str
    minutes: int
    kind: str
    is_completed: bool


class PlanDayOut(BaseModel):
    id: int
    date: date
    notes: str
    is_completed: bool
    planned_minutes: int
    items: list[PlanItemOut]


class PlanOut(BaseModel):
    id: int
    course_id: int
    start_date: date
    end_date: date
    daily_minutes: int
    compressed: bool
    total_minutes: int
    completed_minutes: int
    progress_percent: int
    days: list[PlanDayOut]
    warning: str | None = None