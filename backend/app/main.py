from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db
from app.api.v1 import auth, users

app = FastAPI(
    title="SAKSHAM API",
    description="AI-Powered Universal Assistive Web Application Backend",
    version="1.0.0",
)

# Register API routers
app.include_router(auth.router)
app.include_router(users.router)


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