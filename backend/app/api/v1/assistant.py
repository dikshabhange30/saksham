from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.assistant import AssistantCommandRequest, AssistantCommandResponse
from app.services.assistant_service import process_assistant_command

router = APIRouter(prefix="/api/v1/assistant", tags=["Voice Assistant"])


@router.post("/command", response_model=AssistantCommandResponse)
def run_assistant_command(
    payload: AssistantCommandRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return process_assistant_command(
        text=payload.text,
        current_user=current_user,
        db=db,
    )