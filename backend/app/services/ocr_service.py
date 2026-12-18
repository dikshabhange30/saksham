from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.ai.ocr_service import extract_text_from_image
from app.models.user import User, UserPreferences
from app.schemas.ocr import OCRExtractResponse
from app.utils.image_validator import validate_and_prepare_image

ALLOWED_OCR_LANGUAGES = {"en", "hi", "mr", "auto"}


def process_document_ocr(
    raw_bytes: bytes,
    language: Optional[str],
    current_user: User,
    db: Session,
) -> OCRExtractResponse:
    # 1. Reuse our secure in-memory image validator
    clean_bytes, mime_type = validate_and_prepare_image(raw_bytes)

    # 2. Pick explicit OCR language or fall back to user's saved UI language
    if language:
        chosen_lang = language.strip().lower()
        if chosen_lang not in ALLOWED_OCR_LANGUAGES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported OCR language. Choose 'en', 'hi', 'mr', or 'auto'.",
            )
    else:
        prefs = (
            db.query(UserPreferences)
            .filter(UserPreferences.user_id == current_user.id)
            .first()
        )
        chosen_lang = prefs.ui_language if prefs else "en"

    # 3. Run OCR extraction pipeline
    result = extract_text_from_image(
        image_bytes=clean_bytes,
        mime_type=mime_type,
        language=chosen_lang,
    )

    return OCRExtractResponse(
        extracted_text=result["extracted_text"],
        language=chosen_lang,
        confidence=result["confidence"],
        is_blurry=result["is_blurry"],
        low_confidence=result["low_confidence"],
        warning_message=result["warning_message"],
        engine=result["engine"],
    )