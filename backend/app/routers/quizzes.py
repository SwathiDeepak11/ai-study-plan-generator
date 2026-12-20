from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import AttemptAnswer, Quiz, QuizAttempt, QuizQuestion, User
from app.routers.courses import get_owned_course
from app.routers.flashcards import _check_topic, study_context
from app.schemas.quiz import (
    AttemptListItem,
    AttemptOut,
    QuizGenerate,
    QuizListItem,
    QuizTakeOut,
    SubmitRequest,
)
from app.services import ai_service

router = APIRouter(tags=["Quizzes"])


def _owned_quiz(db: Session, user: User, quiz_id: int) -> Quiz:
    quiz = db.get(Quiz, quiz_id)
    if quiz is None or quiz.course.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quiz not found.")
    return quiz


def _take_out(quiz: Quiz) -> QuizTakeOut:
    # The correct answers are NOT sent here, so a student cannot peek.
    return QuizTakeOut(
        id=quiz.id,
        course_id=quiz.course_id,
        title=quiz.title,
        questions=[{"id": q.id, "question": q.question, "options": q.options} for q in quiz.questions],
    )


def _percent(score: int, total: int) -> int:
    return round(100 * score / total) if total else 0


def _attempt_out(attempt: QuizAttempt) -> AttemptOut:
    chosen = {answer.question_id: answer for answer in attempt.answers}
    results = []
    for question in attempt.quiz.questions:
        answer = chosen.get(question.id)
        results.append(
            {
                "question_id": question.id,
                "question": question.question,
                "options": question.options,
                "selected_index": answer.selected_index if answer else None,
                "correct_index": question.correct_index,
                "is_correct": bool(answer and answer.is_correct),
                "explanation": question.explanation,
            }
        )
    return AttemptOut(
        attempt_id=attempt.id,
        quiz_id=attempt.quiz_id,
        quiz_title=attempt.quiz.title,
        course_id=attempt.quiz.course_id,
        score=attempt.score,
        total=attempt.total,
        percent=_percent(attempt.score, attempt.total),
        taken_at=attempt.taken_at,
        results=results,
    )


@router.get("/api/courses/{course_id}/quizzes", response_model=list[QuizListItem])
def list_quizzes(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    quizzes = db.scalars(select(Quiz).where(Quiz.course_id == course_id).order_by(Quiz.created_at.desc())).all()
    items = []
    for quiz in quizzes:
        mine = [a for a in quiz.attempts if a.user_id == user.id]
        items.append(
            {
                "id": quiz.id,
                "title": quiz.title,
                "question_count": len(quiz.questions),
                "attempts": len(mine),
                "best_percent": max((_percent(a.score, a.total) for a in mine), default=None),
                "created_at": quiz.created_at,
            }
        )
    return items


@router.post("/api/courses/{course_id}/quizzes/generate", response_model=QuizTakeOut, status_code=status.HTTP_201_CREATED)
def generate_quiz(
    course_id: int, data: QuizGenerate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    topic = _check_topic(db, course_id, data.topic_id)
    if topic is None and not course.topics and not course.syllabus_text.strip():
        raise HTTPException(400, "Add topics or a syllabus first so the AI knows what to ask about.")
    made = ai_service.generate_quiz(study_context(course, topic), data.count)
    title = f"{topic.title} quiz" if topic else f"{course.title}: mixed quiz"
    quiz = Quiz(course_id=course_id, topic_id=data.topic_id, title=title[:200])
    quiz.questions = [QuizQuestion(**item) for item in made]
    db.add(quiz)
    db.commit()
    db.refresh(quiz)
    return _take_out(quiz)


@router.get("/api/quizzes/{quiz_id}", response_model=QuizTakeOut)
def read_quiz(quiz_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _take_out(_owned_quiz(db, user, quiz_id))


@router.post("/api/quizzes/{quiz_id}/submit", response_model=AttemptOut)
def submit_quiz(
    quiz_id: int, data: SubmitRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    quiz = _owned_quiz(db, user, quiz_id)
    by_id = {question.id: question for question in quiz.questions}
    attempt = QuizAttempt(quiz_id=quiz.id, user_id=user.id, score=0, total=len(quiz.questions))
    seen = set()
    for answer in data.answers:
        question = by_id.get(answer.question_id)
        if question is None or answer.question_id in seen:
            raise HTTPException(400, "The answers do not match this quiz.")
        seen.add(answer.question_id)
        correct = answer.selected_index == question.correct_index
        attempt.score += 1 if correct else 0
        attempt.answers.append(
            AttemptAnswer(question_id=question.id, selected_index=answer.selected_index, is_correct=correct)
        )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return _attempt_out(attempt)


@router.get("/api/courses/{course_id}/attempts", response_model=list[AttemptListItem])
def quiz_history(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    attempts = db.scalars(
        select(QuizAttempt)
        .join(Quiz)
        .where(Quiz.course_id == course_id, QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.taken_at.desc())
    ).all()
    return [
        {
            "attempt_id": a.id,
            "quiz_id": a.quiz_id,
            "quiz_title": a.quiz.title,
            "score": a.score,
            "total": a.total,
            "percent": _percent(a.score, a.total),
            "taken_at": a.taken_at,
        }
        for a in attempts
    ]


@router.get("/api/attempts/{attempt_id}", response_model=AttemptOut)
def read_attempt(attempt_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    attempt = db.get(QuizAttempt, attempt_id)
    if attempt is None or attempt.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quiz attempt not found.")
    return _attempt_out(attempt)