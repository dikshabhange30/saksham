from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, func
from app.db.database import Base


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String(100), nullable=False)
    phone = Column(String(20), nullable=False)
    relationship_label = Column(String(50), nullable=True)
    is_primary = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class SOSAlertLog(Base):
    __tablename__ = "sos_alert_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    message = Column(String(350), nullable=False)
    contacts_notified_count = Column(Integer, default=0, nullable=False)
    status = Column(String(30), default="triggered", nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)