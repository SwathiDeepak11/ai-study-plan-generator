from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Course, Flashcard, Notification, StudyPlan, User


def create_reminders(db: Session, user: User, today: date) -> None:
    """Creates today's reminders. Each reminder has a key, so it is created only once per day."""
    wanted = []  # (key, title, message, kind, link)

    plans = db.scalars(select(StudyPlan).join(Course).where(Course.user_id == user.id)).all()
    for plan in plans:
        name = plan.course.title
        link = f"/courses/{plan.course_id}/plan"
        waiting = missed_study = missed_revision = 0
        for day in plan.days:
            for item in day.items:
                if item.is_completed:
                    continue
                if day.study_date == today:
                    waiting += item.minutes
                elif day.study_date < today:
                    if item.kind == "revision":
                        missed_revision += 1
                    else:
                        missed_study += 1
        if waiting:
            wanted.append((f"today:{plan.course_id}:{today}", "Today's study plan", f"{name}: {waiting} minutes of study are waiting for you today.", "today", link))
        if missed_study:
            wanted.append((f"overdue-study:{plan.course_id}:{today}", "Overdue study", f"{name}: {missed_study} study item(s) from earlier days are not finished.", "overdue", link))
        if missed_revision:
            wanted.append((f"overdue-revision:{plan.course_id}:{today}", "Overdue revision", f"{name}: {missed_revision} revision item(s) are overdue.", "overdue", link))

    due = db.execute(
        select(Flashcard.course_id, func.count())
        .where(Flashcard.user_id == user.id, Flashcard.next_review_date <= today)
        .group_by(Flashcard.course_id)
    ).all()
    for course_id, count in due:
        course = db.get(Course, course_id)
        wanted.append((f"cards:{course_id}:{today}", "Flashcards to review", f"{course.title}: {count} flashcard(s) are due today.", "cards", f"/courses/{course_id}/flashcards"))

    if not wanted:
        return
    existing = set(db.scalars(select(Notification.key).where(Notification.user_id == user.id, Notification.key.in_([w[0] for w in wanted]))))
    for key, title, message, kind, link in wanted:
        if key not in existing:
            db.add(Notification(user_id=user.id, key=key, title=title, message=message, kind=kind, link=link))
    db.commit()