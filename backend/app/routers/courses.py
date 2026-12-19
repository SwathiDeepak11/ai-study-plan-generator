from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Course, Topic, User
from app.schemas.course import CourseCreate, CourseDetailOut, CourseOut, CourseUpdate, SyllabusTextIn
from app.schemas.topic import TopicOut
from app.services import ai_service, file_service

router = APIRouter(prefix="/api/courses", tags=["Courses"])


def get_owned_course(db: Session, user: User, course_id: int) -> Course:
    """Finds a course that belongs to the logged-in user, or answers 404."""
    course = db.get(Course, course_id)
    if course is None or course.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Course not found.")
    return course


def _summary(course: Course) -> dict:
    return {
        "id": course.id,
        "title": course.title,
        "description": course.description,
        "exam_date": course.exam_date,
        "daily_study_hours": course.daily_study_hours,
        "created_at": course.created_at,
        "syllabus_chars": len(course.syllabus_text or ""),
        "topic_count": len(course.topics),
        "completed_topics": sum(1 for topic in course.topics if topic.is_completed),
    }


def _detail(course: Course) -> CourseDetailOut:
    return CourseDetailOut(**_summary(course), syllabus_text=course.syllabus_text or "")


@router.get("", response_model=list[CourseOut])
def list_courses(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    courses = db.scalars(select(Course).where(Course.user_id == user.id).order_by(Course.created_at.desc())).all()
    return [_summary(course) for course in courses]


@router.post("", response_model=CourseDetailOut, status_code=status.HTTP_201_CREATED)
def create_course(data: CourseCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    course = Course(user_id=user.id, **data.model_dump())
    db.add(course)
    db.commit()
    db.refresh(course)
    return _detail(course)


@router.get("/{course_id}", response_model=CourseDetailOut)
def read_course(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _detail(get_owned_course(db, user, course_id))


@router.put("/{course_id}", response_model=CourseDetailOut)
def update_course(
    course_id: int, data: CourseUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        if value is None and field != "exam_date":
            continue
        setattr(course, field, value)
    db.commit()
    db.refresh(course)
    return _detail(course)


@router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_course(course_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.delete(get_owned_course(db, user, course_id))
    db.commit()


@router.post("/{course_id}/syllabus/text", response_model=CourseDetailOut)
def save_syllabus_text(
    course_id: int, data: SyllabusTextIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    course = get_owned_course(db, user, course_id)
    course.syllabus_text = data.text.strip()
    db.commit()
    db.refresh(course)
    return _detail(course)


@router.post("/{course_id}/syllabus/upload", response_model=CourseDetailOut)
def upload_syllabus(
    course_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    course = get_owned_course(db, user, course_id)
    course.syllabus_text = file_service.extract_text(file)
    db.commit()
    db.refresh(course)
    return _detail(course)


@router.post("/{course_id}/extract-topics", response_model=list[TopicOut])
def extract_topics(
    course_id: int,
    replace: bool = True,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    course = get_owned_course(db, user, course_id)
    if not (course.syllabus_text or "").strip():
        raise HTTPException(400, "Add the syllabus text or upload a file first.")

    found = ai_service.extract_topics(course.syllabus_text)

    if replace:
        course.topics.clear()
        db.flush()
        next_position = 0
    else:
        next_position = max((topic.position for topic in course.topics), default=-1) + 1

    for offset, item in enumerate(found):
        course.topics.append(Topic(position=next_position + offset, **item))
    db.commit()
    db.refresh(course)
    return course.topics