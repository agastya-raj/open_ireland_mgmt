from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from backend.core.database import Base


class Device(Base):
    __tablename__ = "devices"

    id = Column(Integer, primary_key=True, index=True)
    oi_id = Column(String(50), unique=True, nullable=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    device_type_id = Column(Integer, ForeignKey("device_types.id"), nullable=False, index=True)
    manufacturer_id = Column(Integer, ForeignKey("manufacturers.id"), nullable=True, index=True)
    model = Column(String(100), nullable=True)
    serial_number = Column(String(100), unique=True, nullable=True, index=True)
    status = Column(String(50), nullable=False, default="ACTIVE", index=True)
    site_id = Column(Integer, ForeignKey("sites.id"), nullable=True, index=True)
    rack = Column(String(50), nullable=True)
    u_position = Column(Integer, nullable=True)
    hostname = Column(String(100), nullable=True)
    mgmt_ip = Column(String(50), nullable=True)
    polatis_name = Column(String(100), nullable=True, index=True)
    polatis_port_range = Column(String(100), nullable=True)
    owner_group = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime,
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    updated_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    # Relationships
    device_type = relationship("DeviceType", back_populates="devices")
    manufacturer = relationship("Manufacturer", back_populates="devices")
    site = relationship("Site", back_populates="devices")
    device_tags = relationship("DeviceTag", back_populates="device", cascade="all, delete-orphan")
    history_entries = relationship("DeviceHistory", back_populates="device", cascade="all, delete-orphan")
    attachments = relationship("DeviceAttachment", back_populates="device", cascade="all, delete-orphan")
    bookings = relationship("Booking", back_populates="device")
    created_by = relationship("User", foreign_keys=[created_by_id])
    updated_by = relationship("User", foreign_keys=[updated_by_id])


class DeviceTag(Base):
    __tablename__ = "device_tags"

    device_id = Column(Integer, ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True, index=True)
    tag_id = Column(Integer, ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True, index=True)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    device = relationship("Device", back_populates="device_tags")
    tag = relationship("Tag", back_populates="device_tags")
