import uuid
from sqlalchemy import Column, Integer, String, Boolean, Date, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from backend.core.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    start_date = Column(Date, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="PENDING", index=True)
    grouped_booking_id = Column(String(64), nullable=False, index=True, default=lambda: str(uuid.uuid4()))
    is_collaborator = Column(Boolean, nullable=False, default=False)
    collaborators = Column(JSON, nullable=True)  # List of usernames, stored on owner rows only
    comment = Column(Text, nullable=True)
    has_conflict = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    device = relationship("Device", back_populates="bookings")
    user = relationship("User", back_populates="bookings")
