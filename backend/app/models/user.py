from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # One-to-one relationship: each user has one preferences row
    preferences = relationship(
        "UserPreferences",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )


class UserPreferences(Base):
    __tablename__ = "user_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)

    # Language settings (en, hi, mr)
    ui_language = Column(String(10), default="en", nullable=False)
    spoken_language = Column(String(10), default="en", nullable=False)

    # Accessibility settings (WCAG 2.2 AA personalization)
    font_size = Column(String(20), default="large", nullable=False)       # normal, large, extra_large
    button_size = Column(String(20), default="large", nullable=False)     # normal, large
    high_contrast = Column(Boolean, default=False, nullable=False)
    simplified_mode = Column(Boolean, default=True, nullable=False)
    read_aloud = Column(Boolean, default=False, nullable=False)

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="preferences")