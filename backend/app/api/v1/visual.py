from typing import Optional
from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.visual import VisualDescribeResponse
from app.services.visual_service import describe_uploaded_scene

router = APIRouter(prefix="/api/v1/visual", tags=["Visual Assistance"])


@router.post("/describe", response_model=VisualDescribeResponse)
async def describe_scene(
    image: UploadFile = File(...),
    question: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await image.read()
    return describe_uploaded_scene(
        raw_bytes=raw_bytes,
        question=question,
        current_user=current_user,
        db=db,
    )