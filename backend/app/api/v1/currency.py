from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.currency import CurrencyRecognizeResponse
from app.services.currency_service import process_currency_recognition

router = APIRouter(prefix="/api/v1/currency", tags=["Indian Currency Recognition"])


@router.post("/recognize", response_model=CurrencyRecognizeResponse)
async def recognize_currency(
    image: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await image.read()
    return process_currency_recognition(
        raw_bytes=raw_bytes,
        current_user=current_user,
        db=db,
    )