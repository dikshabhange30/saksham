from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db

app = FastAPI(
    title="SAKSHAM API",
    description="AI-Powered Universal Assistive Web Application Backend",
    version="1.0.0",
)


@app.get("/")
def root():
    return {"message": "Welcome to SAKSHAM — Together Towards Independence"}


@app.get("/api/v1/health")
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "service": "saksham-backend",
        "database": "connected",
    }