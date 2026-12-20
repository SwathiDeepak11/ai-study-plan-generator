from datetime import date

from pydantic import BaseModel, ConfigDict, Field


class FlashcardCreate(BaseModel):
    front: str = Field(min_length=1, max_length=1000)
    back: str = Field(min_length=1, max_length=2000)
    topic_id: int | None = None


class FlashcardGenerate(BaseModel):
    topic_id: int | None = None
    count: int = Field(default=8, ge=3, le=15)


class ReviewRequest(BaseModel):
    knew_it: bool


class FlashcardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    course_id: int
    topic_id: int | None
    front: str
    back: str
    source: str
    times_known: int
    times_missed: int
    interval_days: int
    next_review_date: date