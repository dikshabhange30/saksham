from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.reminder import (
    ReminderCategory,
    ReminderCreate,
    ReminderResponse,
    ReminderUpdate,
)
from app.services.reminder_service import (
    create_reminder,
    delete_reminder,
    list_reminders,
    update_reminder,
)

router = APIRouter(prefix="/api/v1/reminders", tags=["Daily Reminders & Routines"])


@router.get("", response_model=list[ReminderResponse])
def get_reminders(
    category: Optional[ReminderCategory] = Query(default=None),
    include_completed: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_reminders(
        current_user=current_user,
        db=db,
        category=category,
        include_completed=include_completed,
    )


@router.post(
    "",
    response_model=ReminderResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_reminder(payload=payload, current_user=current_user, db=db)


@router.patch("/{reminder_id}", response_model=ReminderResponse)
def edit_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_reminder(
        reminder_id=reminder_id,
        payload=payload,
        current_user=current_user,
        db=db,
    )


@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    delete_reminder(reminder_id=reminder_id, current_user=current_user, db=db)
    return None