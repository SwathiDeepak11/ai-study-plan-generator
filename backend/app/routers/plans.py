from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.deps import get_current_user
from app.models import PlanDay, PlanItem, StudyPlan, Topic, User
from app.routers.courses import get_owned_course
from app.schemas.plan import DayNotesUpdate, ItemMinutesUpdate, PlanOut, PlanRequest
from app.schemas.topic import CompleteRequest
from app.services import ai_service
from app.services.plan_service import build_schedule

router = APIRouter(tags=["Study plans"])


def _plan_out(plan: StudyPlan, warning: str | None = None) -> PlanOut:
    total = done = 0
    days = []
    for day in plan.days:
        items = []
        for item in day.items:
            total += item.minutes
            done += item.minutes if item.is_completed else 0
            items.append(
                {
                    "id": item.id,
                    "topic_id": item.topic_id,
                    "topic_title": item.topic.title,
                    "unit_name": item.topic.unit_name,
                    "minutes": item.minutes,
                    "kind": item.kind,
                    "is_completed": item.is_completed,
                }
            )
        days.append(
            {
                "id": day.id,
                "date": day.study_date,
                "notes": day.notes,
                "is_completed": day.is_completed,
                "planned_minutes": sum(item["minutes"] for item in items),
                "items": items,
            }
        )
    return PlanOut(
        id=plan.id,
        course_id=plan.course_id,
        start_date=plan.start_date,
        end_date=plan.end_date,
        daily_minutes=plan.daily_minutes,
        compressed=plan.compressed,
        total_minutes=total,
        completed_minutes=done,
        progress_percent=round(100 * done / total) if total else 0,
        days=days,
        warning=warning,
    )


def _find_plan(db: Session, course_id: int) -> StudyPlan | None:
    return db.scalar(select(StudyPlan).where(StudyPlan.course_id == course_id))


def _sync(db: Session, plan: StudyPlan) -> None:
    """Keeps day and topic completion in step with the plan items."""
    study_flags: dict[int, list[bool]] = {}
    for day in plan.days:
        day.is_completed = bool(day.items) and all(item.is_completed for item in day.items)
        for item in day.items:
            if item.kind == "study":
                study_flags.setdefault(item.topic_id, []).append(item.is_completed)
    for topic_id, flags in study_flags.items():
        topic = db.get(Topic, topic_id)
        finished = all(flags)
        if topic and topic.is_completed != finished:
            topic.is_completed = finished
            topic.completed_at = utcnow() if finished else None


def _owned_day(db: Session, user: User, day_id: int) -> PlanDay:
    day = db.get(PlanDay, day_id)
    if day is None or day.plan.course.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan day not found.")
    return day


def _owned_item(db: Session, user: User, item_id: int) -> PlanItem:
    item = db.get(PlanItem, item_id)
    if item is None or item.day.plan.course.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan item not found.")
    return item


@router.post("/api/courses/{course_id}/plan/generate", response_model=PlanOut)
def generate_plan(
    course_id: int, data: PlanRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    topics = [topic for topic in course.topics if not topic.is_completed]
    if not course.topics:
        raise HTTPException(400, "Add topics to this course before generating a plan.")
    if not topics:
        raise HTTPException(400, "Every topic is already completed. Nothing left to plan.")

    start = data.start_date or date.today()
    if data.exam_date <= start:
        raise HTTPException(400, f"The exam date must be after {start.isoformat()}.")

    warnings: list[str] = []
    if data.estimate_with_ai:
        try:
            estimates = ai_service.estimate_topics(
                [{"id": t.id, "unit": t.unit_name, "title": t.title} for t in topics]
            )
            for topic in topics:
                if topic.id in estimates:
                    topic.difficulty = estimates[topic.id]["difficulty"]
                    topic.estimated_minutes = estimates[topic.id]["minutes"]
        except HTTPException as error:
            warnings.append(f"AI estimates were skipped: {error.detail} Your saved times were used instead.")

    daily_minutes = round(data.daily_study_hours * 60)
    days, compressed, dropped = build_schedule(
        [{"id": t.id, "minutes": t.estimated_minutes, "difficulty": t.difficulty} for t in topics],
        start,
        data.exam_date,
        daily_minutes,
    )
    if compressed:
        warnings.append("There is not enough time for the full study times, so each topic was shortened.")
    if dropped:
        warnings.append(f"{dropped} topic(s) did not fit. Increase your daily hours or move the exam date.")

    course.exam_date = data.exam_date
    course.daily_study_hours = data.daily_study_hours

    old_plan = _find_plan(db, course_id)
    if old_plan:
        db.delete(old_plan)
        db.flush()

    plan = StudyPlan(
        course_id=course_id,
        start_date=start,
        end_date=data.exam_date - timedelta(days=1),
        daily_minutes=daily_minutes,
        compressed=compressed,
    )
    for entry in days:
        day = PlanDay(study_date=entry["date"])
        day.items = [PlanItem(**item) for item in entry["items"]]
        plan.days.append(day)
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return _plan_out(plan, " ".join(warnings) or None)


@router.get("/api/courses/{course_id}/plan", response_model=PlanOut)
def read_plan(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    plan = _find_plan(db, course_id)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No study plan yet.")
    return _plan_out(plan)


@router.delete("/api/courses/{course_id}/plan", status_code=status.HTTP_204_NO_CONTENT)
def delete_plan(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_owned_course(db, user, course_id)
    plan = _find_plan(db, course_id)
    if plan:
        db.delete(plan)
        db.commit()


@router.put("/api/plan-days/{day_id}", response_model=PlanOut)
def update_day_notes(
    day_id: int, data: DayNotesUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    day = _owned_day(db, user, day_id)
    day.notes = data.notes
    db.commit()
    return _plan_out(day.plan)


@router.patch("/api/plan-days/{day_id}/complete", response_model=PlanOut)
def set_day_completed(
    day_id: int, data: CompleteRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    day = _owned_day(db, user, day_id)
    for item in day.items:
        item.is_completed = data.is_completed
    _sync(db, day.plan)
    db.commit()
    return _plan_out(day.plan)


@router.put("/api/plan-items/{item_id}", response_model=PlanOut)
def update_item_minutes(
    item_id: int, data: ItemMinutesUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    item = _owned_item(db, user, item_id)
    item.minutes = data.minutes
    db.commit()
    return _plan_out(item.day.plan)


@router.patch("/api/plan-items/{item_id}/complete", response_model=PlanOut)
def set_item_completed(
    item_id: int, data: CompleteRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    item = _owned_item(db, user, item_id)
    item.is_completed = data.is_completed
    db.flush()
    db.refresh(item.day)
    _sync(db, item.day.plan)
    db.commit()
    return _plan_out(item.day.plan)