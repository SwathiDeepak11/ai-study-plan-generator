from collections import defaultdict
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.deps import get_current_user
from app.models import Course, StudySession, User

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


def calculate_streaks(days: set[date], today: date) -> tuple[int, int]:
    """Returns (current streak, longest streak) from the set of days you studied."""
    current = 0
    cursor = today if today in days else today - timedelta(days=1)
    while cursor in days:
        current += 1
        cursor -= timedelta(days=1)

    longest = run = 0
    previous = None
    for day in sorted(days):
        run = run + 1 if previous and day - previous == timedelta(days=1) else 1
        longest = max(longest, run)
        previous = day
    return current, longest


@router.get("/summary")
def summary(tz_offset: int = 0, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """tz_offset = your minutes ahead of UTC (India is 330). It makes 'today' match your clock."""
    offset = timedelta(minutes=max(-840, min(840, tz_offset)))
    today = (utcnow() + offset).date()

    sessions = db.scalars(
        select(StudySession).where(StudySession.user_id == user.id, StudySession.ended_at.is_not(None))
    ).all()
    per_day: dict[date, int] = defaultdict(int)
    per_course: dict[int, int] = defaultdict(int)
    for session in sessions:
        per_day[(session.started_at + offset).date()] += session.minutes
        per_course[session.course_id] += session.minutes

    current, longest = calculate_streaks({d for d, minutes in per_day.items() if minutes > 0}, today)

    courses = db.scalars(select(Course).where(Course.user_id == user.id).order_by(Course.title)).all()
    course_rows = []
    for course in courses:
        total = len(course.topics)
        done = sum(1 for topic in course.topics if topic.is_completed)
        course_rows.append(
            {
                "course_id": course.id,
                "title": course.title,
                "total_topics": total,
                "completed_topics": done,
                "percent": round(100 * done / total) if total else 0,
                "minutes": per_course.get(course.id, 0),
            }
        )

    return {
        "total_minutes": sum(per_day.values()),
        "today_minutes": per_day.get(today, 0),
        "week_minutes": sum(per_day.get(today - timedelta(days=i), 0) for i in range(7)),
        "sessions_count": len(sessions),
        "current_streak": current,
        "longest_streak": longest,
        "daily": [
            {"date": (today - timedelta(days=i)).isoformat(), "minutes": per_day.get(today - timedelta(days=i), 0)}
            for i in range(13, -1, -1)
        ],
        "courses": course_rows,
    }