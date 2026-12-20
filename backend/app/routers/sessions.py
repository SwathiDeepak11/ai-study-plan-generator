from datetime import datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.deps import get_current_user
from app.models import StudySession, Topic, User
from app.routers.courses import get_owned_course
from app.schemas.session import ManualSession, SessionEnd, SessionOut, SessionStart

router = APIRouter(prefix="/api/sessions", tags=["Study sessions"])


def _out(session: StudySession) -> SessionOut:
    return SessionOut(
        id=session.id,
        course_id=session.course_id,
        course_title=session.course.title,
        topic_id=session.topic_id,
        topic_title=session.topic.title if session.topic else None,
        started_at=session.started_at,
        ended_at=session.ended_at,
        minutes=session.minutes,
        notes=session.notes,
    )


def _owned_session(db: Session, user: User, session_id: int) -> StudySession:
    session = db.get(StudySession, session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Study session not found.")
    return session


def _check_topic(db: Session, course_id: int, topic_id: int | None) -> None:
    if topic_id is None:
        return
    topic = db.get(Topic, topic_id)
    if topic is None or topic.course_id != course_id:
        raise HTTPException(400, "That topic does not belong to this course.")


def _find_active(db: Session, user: User) -> StudySession | None:
    return db.scalar(select(StudySession).where(StudySession.user_id == user.id, StudySession.ended_at.is_(None)))


@router.get("/active", response_model=SessionOut | None)
def active_session(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    session = _find_active(db, user)
    return _out(session) if session else None


@router.post("/start", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def start_session(data: SessionStart, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, data.course_id)
    _check_topic(db, data.course_id, data.topic_id)
    if _find_active(db, user):
        raise HTTPException(status.HTTP_409_CONFLICT, "You already have a session running. End it first.")
    session = StudySession(user_id=user.id, course_id=data.course_id, topic_id=data.topic_id)
    db.add(session)
    db.commit()
    db.refresh(session)
    return _out(session)


@router.post("/{session_id}/end", response_model=SessionOut)
def end_session(
    session_id: int, data: SessionEnd, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    session = _owned_session(db, user, session_id)
    if session.ended_at is not None:
        raise HTTPException(400, "This session has already ended.")
    now = utcnow()
    session.ended_at = now
    session.minutes = max(1, round((now - session.started_at).total_seconds() / 60))
    session.notes = data.notes.strip()
    db.commit()
    db.refresh(session)
    return _out(session)


@router.post("/manual", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def log_session(data: ManualSession, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Logs time you forgot to track."""
    get_owned_course(db, user, data.course_id)
    _check_topic(db, data.course_id, data.topic_id)
    if data.study_date:
        started = datetime.combine(data.study_date, time(12, 0))
    else:
        started = utcnow() - timedelta(minutes=data.minutes)
    session = StudySession(
        user_id=user.id,
        course_id=data.course_id,
        topic_id=data.topic_id,
        started_at=started,
        ended_at=started + timedelta(minutes=data.minutes),
        minutes=data.minutes,
        notes=data.notes.strip(),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return _out(session)


@router.get("", response_model=list[SessionOut])
def list_sessions(
    course_id: int | None = None,
    limit: int = 30,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(StudySession).where(StudySession.user_id == user.id, StudySession.ended_at.is_not(None))
    if course_id is not None:
        query = query.where(StudySession.course_id == course_id)
    sessions = db.scalars(query.order_by(StudySession.started_at.desc()).limit(min(max(limit, 1), 100))).all()
    return [_out(session) for session in sessions]


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.delete(_owned_session(db, user, session_id))
    db.commit()