from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Course, Flashcard, Topic, User
from app.routers.courses import get_owned_course
from app.schemas.flashcard import FlashcardCreate, FlashcardGenerate, FlashcardOut, ReviewRequest
from app.services import ai_service

router = APIRouter(tags=["Flashcards"])


def _owned_card(db: Session, user: User, card_id: int) -> Flashcard:
    card = db.get(Flashcard, card_id)
    if card is None or card.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Flashcard not found.")
    return card


def _check_topic(db: Session, course_id: int, topic_id: int | None) -> Topic | None:
    if topic_id is None:
        return None
    topic = db.get(Topic, topic_id)
    if topic is None or topic.course_id != course_id:
        raise HTTPException(400, "That topic does not belong to this course.")
    return topic


def study_context(course: Course, topic: Topic | None) -> str:
    """The text we give the AI so it writes cards and questions about the right material."""
    if topic:
        return f"Course: {course.title}\nUnit: {topic.unit_name}\nTopic: {topic.title}\n{topic.description}\n\nSyllabus excerpt:\n{course.syllabus_text[:3000]}"
    titles = "; ".join(f"{t.unit_name}: {t.title}" if t.unit_name else t.title for t in course.topics[:40])
    return f"Course: {course.title}\nTopics: {titles}\n\nSyllabus excerpt:\n{course.syllabus_text[:3000]}"


@router.get("/api/courses/{course_id}/flashcards", response_model=list[FlashcardOut])
def list_flashcards(
    course_id: int, due_only: bool = False, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    get_owned_course(db, user, course_id)
    query = select(Flashcard).where(Flashcard.course_id == course_id, Flashcard.user_id == user.id)
    if due_only:
        query = query.where(Flashcard.next_review_date <= date.today())
    return list(db.scalars(query.order_by(Flashcard.next_review_date, Flashcard.id)))


@router.post("/api/courses/{course_id}/flashcards", response_model=FlashcardOut, status_code=status.HTTP_201_CREATED)
def create_flashcard(
    course_id: int, data: FlashcardCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    get_owned_course(db, user, course_id)
    _check_topic(db, course_id, data.topic_id)
    card = Flashcard(user_id=user.id, course_id=course_id, source="manual", **data.model_dump())
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


@router.post(
    "/api/courses/{course_id}/flashcards/generate", response_model=list[FlashcardOut], status_code=status.HTTP_201_CREATED
)
def generate_flashcards(
    course_id: int, data: FlashcardGenerate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    topic = _check_topic(db, course_id, data.topic_id)
    if topic is None and not course.topics and not course.syllabus_text.strip():
        raise HTTPException(400, "Add topics or a syllabus first so the AI knows what to write about.")
    made = ai_service.generate_flashcards(study_context(course, topic), data.count)
    cards = [Flashcard(user_id=user.id, course_id=course_id, topic_id=data.topic_id, source="ai", **item) for item in made]
    db.add_all(cards)
    db.commit()
    for card in cards:
        db.refresh(card)
    return cards


@router.post("/api/flashcards/{card_id}/review", response_model=FlashcardOut)
def review_flashcard(
    card_id: int, data: ReviewRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    """'I knew it' pushes the next review further away. 'I need revision' brings the card back tomorrow."""
    card = _owned_card(db, user, card_id)
    if data.knew_it:
        card.times_known += 1
        card.interval_days = max(2, card.interval_days * 2)
    else:
        card.times_missed += 1
        card.interval_days = 1
    card.next_review_date = date.today() + timedelta(days=card.interval_days)
    db.commit()
    db.refresh(card)
    return card


@router.delete("/api/flashcards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_flashcard(card_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.delete(_owned_card(db, user, card_id))
    db.commit()