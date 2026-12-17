from typing import Optional
from sqlalchemy.orm import Session
from app.ai.vision_service import analyze_scene
from app.models.user import User, UserPreferences
from app.schemas.visual import VisualDescribeResponse
from app.utils.image_validator import validate_and_prepare_image


def describe_uploaded_scene(
    raw_bytes: bytes,
    question: Optional[str],
    current_user: User,
    db: Session,
) -> VisualDescribeResponse:
    # 1. Validate & sanitize image strictly in memory
    clean_bytes, mime_type = validate_and_prepare_image(raw_bytes)

    # 2. Fetch user's preferred UI language from PostgreSQL
    prefs = (
        db.query(UserPreferences)
        .filter(UserPreferences.user_id == current_user.id)
        .first()
    )
    ui_language = prefs.ui_language if prefs else "en"

    # 3. Call isolated Vision AI service
    analysis, engine = analyze_scene(
        image_bytes=clean_bytes,
        mime_type=mime_type,
        ui_language=ui_language,
        question=question,
    )

    return VisualDescribeResponse(
        description=analysis.description,
        objects_detected=analysis.objects_detected,
        safety_note=analysis.safety_note,
        language=ui_language,
        engine=engine,
    )