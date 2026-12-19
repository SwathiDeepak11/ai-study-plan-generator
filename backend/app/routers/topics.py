from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.deps import get_current_user
from app.models import Topic, User
from app.routers.courses import get_owned_course
from app.schemas.topic import CompleteRequest, ReorderRequest, TopicCreate, TopicOut, TopicUpdate

router = APIRouter(tags=["Topics"])


def get_owned_topic(db: Session, user: User, topic_id: int) -> Topic:
    topic = db.get(Topic, topic_id)
    if topic is None or topic.course.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Topic not found.")
    return topic


def _ordered_topics(db: Session, course_id: int) -> list[Topic]:
    return list(db.scalars(select(Topic).where(Topic.course_id == course_id).order_by(Topic.position, Topic.id)))


@router.get("/api/courses/{course_id}/topics", response_model=list[TopicOut])
def list_topics(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    return _ordered_topics(db, course_id)


@router.post("/api/courses/{course_id}/topics", response_model=TopicOut, status_code=status.HTTP_201_CREATED)
def create_topic(
    course_id: int, data: TopicCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    get_owned_course(db, user, course_id)
    existing = _ordered_topics(db, course_id)
    position = existing[-1].position + 1 if existing else 0
    topic = Topic(course_id=course_id, position=position, **data.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return topic


@router.put("/api/courses/{course_id}/topics/reorder", response_model=list[TopicOut])
def reorder_topics(
    course_id: int, data: ReorderRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    get_owned_course(db, user, course_id)
    topics = _ordered_topics(db, course_id)
    if sorted(data.topic_ids) != sorted(topic.id for topic in topics):
        raise HTTPException(400, "The list must contain every topic of this course exactly once.")
    by_id = {topic.id: topic for topic in topics}
    for position, topic_id in enumerate(data.topic_ids):
        by_id[topic_id].position = position
    db.commit()
    return _ordered_topics(db, course_id)


@router.put("/api/topics/{topic_id}", response_model=TopicOut)
def update_topic(
    topic_id: int, data: TopicUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    topic = get_owned_topic(db, user, topic_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(topic, field, value)
    db.commit()
    db.refresh(topic)
    return topic


@router.delete("/api/topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_topic(topic_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    topic = get_owned_topic(db, user, topic_id)
    course_id = topic.course_id
    db.delete(topic)
    db.flush()
    for position, remaining in enumerate(_ordered_topics(db, course_id)):
        remaining.position = position
    db.commit()


@router.patch("/api/topics/{topic_id}/complete", response_model=TopicOut)
def set_topic_completed(
    topic_id: int, data: CompleteRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    topic = get_owned_topic(db, user, topic_id)
    topic.is_completed = data.is_completed
    topic.completed_at = utcnow() if data.is_completed else None
    db.commit()
    db.refresh(topic)
    return topic