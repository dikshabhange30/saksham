import re
from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

TIME_24H_PATTERN = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

ReminderCategory = Literal["medication", "appointment", "daily", "other"]
ReminderRecurrence = Literal["daily", "weekdays", "once"]


class ReminderCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    category: ReminderCategory = "daily"
    scheduled_time: str = Field(..., description="24-hour time in HH:MM format, e.g., 08:30 or 20:00")
    recurrence: ReminderRecurrence = "daily"
    notes: Optional[str] = Field(default=None, max_length=250)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Reminder title must be at least 2 characters.")
        return cleaned

    @field_validator("scheduled_time")
    @classmethod
    def validate_time(cls, value: str) -> str:
        cleaned = value.strip()
        if not TIME_24H_PATTERN.match(cleaned):
            raise ValueError("scheduled_time must be in 24-hour HH:MM format (e.g., 08:30 or 21:15).")
        return cleaned


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=120)
    category: Optional[ReminderCategory] = None
    scheduled_time: Optional[str] = None
    recurrence: Optional[ReminderRecurrence] = None
    notes: Optional[str] = Field(default=None, max_length=250)
    is_completed: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Reminder title must be at least 2 characters.")
        return cleaned

    @field_validator("scheduled_time")
    @classmethod
    def validate_time(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not TIME_24H_PATTERN.match(cleaned):
            raise ValueError("scheduled_time must be in 24-hour HH:MM format (e.g., 08:30 or 21:15).")
        return cleaned


class ReminderResponse(BaseModel):
    id: int
    title: str
    category: ReminderCategory
    scheduled_time: str
    recurrence: ReminderRecurrence
    notes: Optional[str] = None
    is_completed: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)