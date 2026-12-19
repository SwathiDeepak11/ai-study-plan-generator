from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine
from . import models
from .routers import auth

app = FastAPI(title="AI Study Plan Generator API", version="0.1.0")
Base.metadata.create_all(bind=engine)

# CORS: allow our React app (running on port 5173) to call this backend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the AI Study Plan Generator API"}


@app.get("/api/health")
def health_check():
    return {"status": "ok", "message": "Backend is running"}