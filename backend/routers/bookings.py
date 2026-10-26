from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, BackgroundTasks
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, get_current_user
from backend.core.discord import send_booking_notification
from backend.models.user import User
from backend.schemas.booking import (
    BookingCreateRequest,
    BookingCreateResult,
    BookingResponse,
    BookingWeekResponse,
    FavoriteCreate,
    FavoriteResponse,
)
from backend.services import booking_service, notification_service

router = APIRouter()


def _get_monday(d: date) -> date:
    return d - timedelta(days=d.weekday())


@router.post("", response_model=BookingCreateResult)
def create_bookings(
    body: BookingCreateRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = booking_service.create_bookings(db, user, body)

    # Collect all collaborator names for notification
    all_collabs: set[str] = set()
    for slot in body.bookings:
        for c in slot.collaborators:
            if c != user.username:
                all_collabs.add(c)

    # Get the created bookings for notification
    from backend.models.booking import Booking
    from sqlalchemy.orm import joinedload
    from backend.models.device import Device

    created = (
        db.query(Booking)
        .options(joinedload(Booking.device).joinedload(Device.device_type), joinedload(Booking.user))
        .filter(Booking.grouped_booking_id == result.grouped_booking_id)
        .all()
    )

    msg = notification_service.build_booking_notification(user, created, sorted(all_collabs))
    background_tasks.add_task(send_booking_notification, msg)

    return result


@router.get("/week", response_model=BookingWeekResponse)
def get_week_bookings(
    week_start: date | None = Query(default=None),
    schedulable_only: bool = Query(default=True),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if week_start is None:
        week_start = _get_monday(date.today())
    return booking_service.get_week_bookings(db, week_start, schedulable_only)


@router.get("/range", response_model=BookingWeekResponse)
def get_range_bookings(
    start_date: date = Query(...),
    end_date: date = Query(...),
    schedulable_only: bool = Query(default=True),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    from backend.core.exceptions import AppError

    if end_date < start_date:
        raise AppError(
            "end_date must be >= start_date",
            status_code=400,
            error_code="INVALID_DATE_RANGE",
        )
    if (end_date - start_date).days > 90:
        raise AppError(
            "Date range cannot exceed 90 days",
            status_code=400,
            error_code="RANGE_TOO_LARGE",
        )
    return booking_service.get_range_bookings(db, start_date, end_date, schedulable_only)


@router.put("/{booking_id}/cancel")
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    booking_service.cancel_booking(db, booking_id, user)
    return {"message": "Booking cancelled"}


@router.put("/group/{grouped_booking_id}/cancel")
def cancel_group(
    grouped_booking_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    count = booking_service.cancel_group(db, grouped_booking_id, user)
    return {"message": f"Cancelled {count} booking(s)"}


@router.get("/my", response_model=list[BookingResponse])
def get_my_bookings(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return booking_service.get_user_bookings(db, user)


# --- Favorites ---


@router.get("/favorites", response_model=list[FavoriteResponse])
def get_favorites(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return booking_service.get_user_favorites(db, user)


@router.post("/favorites", response_model=FavoriteResponse, status_code=201)
def create_favorite(
    body: FavoriteCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return booking_service.create_favorite(db, user, body)


@router.delete("/favorites/{favorite_id}")
def delete_favorite(
    favorite_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    booking_service.delete_favorite(db, favorite_id, user)
    return {"message": "Favorite deleted"}
