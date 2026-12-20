from datetime import time

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import StudyPlan, StudySession, User
from app.routers.courses import get_owned_course
from app.services.calendar_service import build_plan_calendar, build_sessions_calendar

router = APIRouter(prefix="/api/calendar", tags=["Calendar export"])


def _ics(content: str, filename: str) -> Response:
    return Response(
        content=content,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/plan/{course_id}.ics")
def export_plan(
    course_id: int, start_time: str = "18:00", db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    try:
        hour, minute = (int(part) for part in start_time.split(":"))
        start_at = time(hour, minute)
    except ValueError:
        raise HTTPException(400, "start_time must look like 18:00.")
    plan = db.scalar(select(StudyPlan).where(StudyPlan.course_id == course_id))
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No study plan yet. Generate one first.")
    return _ics(build_plan_calendar(course.title, plan.days, start_at), f"study-plan-{course_id}.ics")


@router.get("/sessions.ics")
def export_sessions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    sessions = db.scalars(
        select(StudySession)
        .where(StudySession.user_id == user.id, StudySession.ended_at.is_not(None))
        .order_by(StudySession.started_at)
    ).all()
    if not sessions:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You have no finished study sessions yet.")
    return _ics(build_sessions_calendar(sessions), "study-sessions.ics")