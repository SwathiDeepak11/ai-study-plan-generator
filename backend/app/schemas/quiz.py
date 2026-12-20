from datetime import datetime

from pydantic import BaseModel, Field


class QuizGenerate(BaseModel):
    topic_id: int | None = None
    count: int = Field(default=5, ge=3, le=15)


class QuestionTakeOut(BaseModel):
    id: int
    question: str
    options: list[str]


class QuizTakeOut(BaseModel):
    id: int
    course_id: int
    title: str
    questions: list[QuestionTakeOut]


class QuizListItem(BaseModel):
    id: int
    title: str
    question_count: int
    attempts: int
    best_percent: int | None
    created_at: datetime


class AnswerIn(BaseModel):
    question_id: int
    selected_index: int = Field(ge=0, le=3)


class SubmitRequest(BaseModel):
    answers: list[AnswerIn]


class QuestionResult(BaseModel):
    question_id: int
    question: str
    options: list[str]
    selected_index: int | None
    correct_index: int
    is_correct: bool
    explanation: str


class AttemptOut(BaseModel):
    attempt_id: int
    quiz_id: int
    quiz_title: str
    course_id: int
    score: int
    total: int
    percent: int
    taken_at: datetime
    results: list[QuestionResult]


class AttemptListItem(BaseModel):
    attempt_id: int
    quiz_id: int
    quiz_title: str
    score: int
    total: int
    percent: int
    taken_at: datetime