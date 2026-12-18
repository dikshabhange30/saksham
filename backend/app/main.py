from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db
from app.api.v1 import auth, users
from app.api.v1 import auth, users, assistant
from app.api.v1 import auth, users, assistant, visual, ocr, currency, communication, emergency, reminders

app = FastAPI(
    title="SAKSHAM API",
    description="AI-Powered Universal Assistive Web Application Backend",
    version="1.0.0",
)

# Allow our React frontend (Vite dev server) to communicate with this backend
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Register API routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(assistant.router)
app.include_router(visual.router)
app.include_router(ocr.router)
app.include_router(currency.router)
app.include_router(communication.router)
app.include_router(emergency.router)
app.include_router(reminders.router)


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