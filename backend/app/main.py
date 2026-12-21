from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (this import registers the tables)
from app.config import settings
from app.database import Base, engine
from app.routers import ai, analytics, auth, calendar_export, courses, flashcards, notifications, plans, quizzes, sessions, topics

Base.metadata.create_all(bind=engine)

app = FastAPI(title="AI Study Plan Generator API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(topics.router)
app.include_router(plans.router)
app.include_router(ai.router)
app.include_router(notifications.router)
app.include_router(calendar_export.router)
app.include_router(quizzes.router)
app.include_router(sessions.router)
app.include_router(analytics.router)
app.include_router(flashcards.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the AI Study Plan Generator API"}


@app.get("/api/health")
def health_check():
    return {"status": "ok", "message": "Backend is running"}