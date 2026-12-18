from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.communication import (
    ISLLexiconEntry,
    QuickPhrasesResponse,
    TextToISLRequest,
    TextToISLResponse,
)
from app.services.communication_service import (
    list_isl_lexicon,
    list_quick_phrases,
    process_text_to_isl,
)

router = APIRouter(prefix="/api/v1/communication", tags=["Communication & ISL"])


@router.post("/text-to-isl", response_model=TextToISLResponse)
def convert_to_isl(
    payload: TextToISLRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return process_text_to_isl(
        text=payload.text,
        current_user=current_user,
        db=db,
    )


@router.get("/isl/lexicon", response_model=list[ISLLexiconEntry])
def get_isl_lexicon(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_isl_lexicon(current_user=current_user, db=db)


@router.get("/quick-phrases", response_model=QuickPhrasesResponse)
def get_quick_phrases(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_quick_phrases(current_user=current_user, db=db)