from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.deps import get_current_user
from app.models import (
    AttemptAnswer,
    ChatMessage,
    Course,
    Flashcard,
    PlanDay,
    PlanItem,
    Quiz,
    QuizAttempt,
    QuizQuestion,
    StudyPlan,
    User,
)
from app.routers.courses import get_owned_course
from app.routers.flashcards import _check_topic, study_context
from app.routers.topics import get_owned_topic
from app.schemas.ai import (
    ChatExchangeOut,
    ChatMessageOut,
    ChatRequest,
    EvaluateRequest,
    ExplainRequest,
    PracticeRequest,
    SummaryRequest,
)
from app.services import ai_tools
from app.services.weak_topics import rank_weak_topics

router = APIRouter(tags=["AI tools"])


@router.post("/api/ai/explain")
def explain(data: ExplainRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    topic = get_owned_topic(db, user, data.topic_id)
    return ai_tools.explain_topic(study_context(topic.course, topic), data.level)


@router.post("/api/ai/summary")
def summary(data: SummaryRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    course = get_owned_course(db, user, data.course_id)
    topic = _check_topic(db, course.id, data.topic_id)
    return ai_tools.summarize(study_context(course, topic))


@router.post("/api/ai/questions")
def practice_questions(data: PracticeRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    course = get_owned_course(db, user, data.course_id)
    topic = _check_topic(db, course.id, data.topic_id)
    return ai_tools.practice_questions(study_context(course, topic), data.count)


@router.post("/api/ai/evaluate")
def evaluate(data: EvaluateRequest, user: User = Depends(get_current_user)):
    return ai_tools.evaluate_answer(data.question, data.model_answer, data.student_answer)


@router.post("/api/courses/{course_id}/analysis")
def analysis(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    course = get_owned_course(db, user, course_id)
    if not course.topics and not course.syllabus_text.strip():
        raise HTTPException(400, "Add topics or a syllabus first so the AI has something to analyse.")
    return ai_tools.analyze_syllabus(study_context(course, None))


def _weak_topics(db: Session, user: User, course: Course, tz_offset: int) -> list[dict]:
    today = (utcnow() + timedelta(minutes=max(-840, min(840, tz_offset)))).date()

    quiz_rows = db.execute(
        select(
            Quiz.topic_id,
            func.count(AttemptAnswer.id),
            func.sum(case((AttemptAnswer.is_correct.is_(False), 1), else_=0)),
        )
        .join(QuizQuestion, QuizQuestion.quiz_id == Quiz.id)
        .join(AttemptAnswer, AttemptAnswer.question_id == QuizQuestion.id)
        .join(QuizAttempt, QuizAttempt.id == AttemptAnswer.attempt_id)
        .where(Quiz.course_id == course.id, Quiz.topic_id.is_not(None), QuizAttempt.user_id == user.id)
        .group_by(Quiz.topic_id)
    ).all()
    quiz_stats = {topic_id: (int(wrong or 0), int(total)) for topic_id, total, wrong in quiz_rows}

    card_rows = db.execute(
        select(
            Flashcard.topic_id,
            func.sum(Flashcard.times_missed),
            func.sum(Flashcard.times_known + Flashcard.times_missed),
        )
        .where(Flashcard.course_id == course.id, Flashcard.user_id == user.id, Flashcard.topic_id.is_not(None))
        .group_by(Flashcard.topic_id)
    ).all()
    card_stats = {topic_id: (int(missed or 0), int(seen or 0)) for topic_id, missed, seen in card_rows}

    overdue = set(
        db.scalars(
            select(PlanItem.topic_id)
            .join(PlanDay, PlanDay.id == PlanItem.plan_day_id)
            .join(StudyPlan, StudyPlan.id == PlanDay.plan_id)
            .where(
                StudyPlan.course_id == course.id,
                PlanDay.study_date < today,
                PlanItem.is_completed.is_(False),
                PlanItem.kind == "study",
            )
        )
    )
    return rank_weak_topics(course.topics, quiz_stats, card_stats, overdue)


@router.get("/api/courses/{course_id}/weak-topics")
def weak_topics(
    course_id: int, tz_offset: int = 0, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    return _weak_topics(db, user, course, tz_offset)


@router.post("/api/courses/{course_id}/recommendations")
def recommendations(
    course_id: int, tz_offset: int = 0, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    weak = _weak_topics(db, user, course, tz_offset)[:5]
    if not weak:
        raise HTTPException(400, "No weak topics yet. Take a quiz or review some flashcards first, then try again.")
    done = sum(1 for topic in course.topics if topic.is_completed)
    lines = [f"Course: {course.title}", f"Topics completed: {done} of {len(course.topics)}"]
    if course.exam_date:
        lines.append(f"Exam date: {course.exam_date.isoformat()}")
    for row in weak:
        lines.append(f"- {row['title']} ({row['score_percent']}% weak): {'; '.join(row['reasons'])}")
    return {"weak_topics": weak, **ai_tools.revision_advice("\n".join(lines))}


def _history(db: Session, user: User, course_id: int, limit: int) -> list[ChatMessage]:
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.user_id == user.id, ChatMessage.course_id == course_id)
        .order_by(ChatMessage.id.desc())
        .limit(limit)
    ).all()
    return list(reversed(rows))


@router.get("/api/courses/{course_id}/chat", response_model=list[ChatMessageOut])
def chat_history(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    return _history(db, user, course_id, 50)


@router.post("/api/courses/{course_id}/chat", response_model=ChatExchangeOut)
def chat(course_id: int, data: ChatRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    course = get_owned_course(db, user, course_id)
    recent = [(m.role, m.content) for m in _history(db, user, course_id, 6)]
    message = data.message.strip()
    reply = ai_tools.chat_reply(study_context(course, None), recent, message)  # may raise, nothing is saved then
    user_message = ChatMessage(user_id=user.id, course_id=course_id, role="user", content=message)
    assistant_message = ChatMessage(user_id=user.id, course_id=course_id, role="assistant", content=reply)
    db.add_all([user_message, assistant_message])
    db.commit()
    db.refresh(user_message)
    db.refresh(assistant_message)
    return {"user": user_message, "assistant": assistant_message}


@router.delete("/api/courses/{course_id}/chat", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    for message in _history(db, user, course_id, 10000):
        db.delete(message)
    db.commit()