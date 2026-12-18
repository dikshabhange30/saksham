from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.reminder import Reminder
from app.models.user import User
from app.schemas.reminder import ReminderCreate, ReminderResponse, ReminderUpdate

MAX_REMINDERS_PER_USER = 50


def list_reminders(
    current_user: User,
    db: Session,
    category: Optional[str] = None,
    include_completed: bool = True,
) -> list[ReminderResponse]:
    query = db.query(Reminder).filter(Reminder.user_id == current_user.id)

    if category:
        query = query.filter(Reminder.category == category)
    if not include_completed:
        query = query.filter(Reminder.is_completed.is_(False))

    items = query.order_by(
        Reminder.is_completed.asc(),
        Reminder.scheduled_time.asc(),
        Reminder.id.asc(),
    ).all()
    return [ReminderResponse.model_validate(item) for item in items]


def create_reminder(
    payload: ReminderCreate,
    current_user: User,
    db: Session,
) -> ReminderResponse:
    existing_count = (
        db.query(Reminder)
        .filter(Reminder.user_id == current_user.id)
        .count()
    )
    if existing_count >= MAX_REMINDERS_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You can save at most {MAX_REMINDERS_PER_USER} reminders.",
        )

    reminder = Reminder(
        user_id=current_user.id,
        title=payload.title,
        category=payload.category,
        scheduled_time=payload.scheduled_time,
        recurrence=payload.recurrence,
        notes=payload.notes.strip() if payload.notes else None,
        is_completed=False,
    )
    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return ReminderResponse.model_validate(reminder)


def update_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: User,
    db: Session,
) -> ReminderResponse:
    reminder = (
        db.query(Reminder)
        .filter(
            Reminder.id == reminder_id,
            Reminder.user_id == current_user.id,
        )
        .first()
    )
    if not reminder:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if field == "notes" and isinstance(value, str):
            value = value.strip() or None
        setattr(reminder, field, value)

    db.commit()
    db.refresh(reminder)
    return ReminderResponse.model_validate(reminder)


def delete_reminder(
    reminder_id: int,
    current_user: User,
    db: Session,
) -> None:
    reminder = (
        db.query(Reminder)
        .filter(
            Reminder.id == reminder_id,
            Reminder.user_id == current_user.id,
        )
        .first()
    )
    if not reminder:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found.",
        )
    db.delete(reminder)
    db.commit()