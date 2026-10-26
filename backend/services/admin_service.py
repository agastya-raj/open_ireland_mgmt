from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from backend.core.exceptions import AppError
from backend.models.booking import Booking
from backend.models.device import Device
from backend.models.user import User


def approve_booking(db: Session, booking_id: int, admin_user) -> Booking:
    booking = db.get(Booking, booking_id)
    if not booking:
        raise AppError(status_code=404, detail="Booking not found")
    if booking.status != "PENDING":
        raise AppError(status_code=400, detail="Booking is not in PENDING status")
    booking.status = "CONFIRMED"
    db.commit()
    db.refresh(booking)
    return booking


def reject_booking(db: Session, booking_id: int, admin_user) -> Booking:
    booking = db.get(Booking, booking_id)
    if not booking:
        raise AppError(status_code=404, detail="Booking not found")
    if booking.status != "PENDING":
        raise AppError(status_code=400, detail="Booking is not in PENDING status")
    booking.status = "REJECTED"
    db.commit()
    db.refresh(booking)
    return booking


def approve_group(db: Session, grouped_booking_id: str, admin_user) -> int:
    bookings = (
        db.query(Booking)
        .filter(Booking.grouped_booking_id == grouped_booking_id, Booking.status == "PENDING")
        .all()
    )
    if not bookings:
        raise AppError(status_code=404, detail="No pending bookings found for this group")
    for booking in bookings:
        booking.status = "CONFIRMED"
    db.commit()
    return len(bookings)


def reject_group(db: Session, grouped_booking_id: str, admin_user) -> int:
    bookings = (
        db.query(Booking)
        .filter(Booking.grouped_booking_id == grouped_booking_id, Booking.status == "PENDING")
        .all()
    )
    if not bookings:
        raise AppError(status_code=404, detail="No pending bookings found for this group")
    for booking in bookings:
        booking.status = "REJECTED"
    db.commit()
    return len(bookings)


def list_pending_bookings(
    db: Session, limit: int = 50, offset: int = 0
) -> tuple[list[Booking], int]:
    total = db.query(func.count(Booking.id)).filter(Booking.status == "PENDING").scalar()
    bookings = (
        db.query(Booking)
        .options(
            joinedload(Booking.device).joinedload(Device.device_type),
            joinedload(Booking.user),
        )
        .filter(Booking.status == "PENDING")
        .order_by(Booking.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return bookings, total


def get_dashboard_stats(db: Session) -> dict:
    total_devices = db.query(func.count(Device.id)).scalar()
    pending_bookings = db.query(func.count(Booking.id)).filter(Booking.status == "PENDING").scalar()
    active_bookings = db.query(func.count(Booking.id)).filter(Booking.status == "CONFIRMED").scalar()
    total_users = db.query(func.count(User.id)).scalar()

    return {
        "total_devices": total_devices,
        "pending_bookings": pending_bookings,
        "active_bookings": active_bookings,
        "total_users": total_users,
    }


def list_users(
    db: Session, search: str | None = None, limit: int = 50, offset: int = 0
) -> tuple[list[User], int]:
    query = db.query(User)
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            User.username.ilike(search_term) | User.email.ilike(search_term)
        )
    total = query.count()
    users = query.order_by(User.username).offset(offset).limit(limit).all()
    return users, total


def toggle_admin(db: Session, user_id: int, is_admin: bool) -> User:
    user = db.get(User, user_id)
    if not user:
        raise AppError(status_code=404, detail="User not found")
    user.is_admin = is_admin
    db.commit()
    db.refresh(user)
    return user
