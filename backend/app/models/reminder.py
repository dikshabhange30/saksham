from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, func
from app.db.database import Base


class Reminder(Base):
    __tablename__ = "reminders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = Column(String(120), nullable=False)
    category = Column(String(30), default="daily", nullable=False)  # medication | appointment | daily | other
    scheduled_time = Column(String(5), nullable=False)  # 24-hour HH:MM e.g. "08:30"
    recurrence = Column(String(20), default="daily", nullable=False)  # daily | weekdays | once
    notes = Column(String(250), nullable=True)
    is_completed = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )