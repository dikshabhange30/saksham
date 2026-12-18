from typing import Optional
from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.ocr import OCRExtractResponse
from app.services.ocr_service import process_document_ocr

router = APIRouter(prefix="/api/v1/ocr", tags=["OCR & Read-Aloud"])


@router.post("/extract", response_model=OCRExtractResponse)
async def extract_document_text(
    image: UploadFile = File(...),
    language: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await image.read()
    return process_document_ocr(
        raw_bytes=raw_bytes,
        language=language,
        current_user=current_user,
        db=db,
    )