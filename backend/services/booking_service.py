import uuid
from datetime import date, timedelta

from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_

from backend.core.exceptions import AppError
from backend.models.booking import Booking
from backend.models.booking_favorite import BookingFavorite
from backend.models.device import Device
from backend.models.device_type import DeviceType
from backend.models.user import User
from backend.schemas.booking import (
    BookingCreateRequest,
    BookingCreateResult,
    BookingResponse,
    BookingDeviceInfo,
    BookingUserInfo,
    BookingWeekResponse,
    BookingWeekDevice,
    AccessCheckResponse,
    FavoriteCreate,
    FavoriteResponse,
    FavoriteDeviceInfo,
)


def _booking_to_response(b: Booking) -> BookingResponse:
    return BookingResponse(
        id=b.id,
        device=BookingDeviceInfo(
            id=b.device.id,
            name=b.device.name,
            device_type=b.device.device_type.name,
        ),
        user=BookingUserInfo(id=b.user.id, username=b.user.username),
        start_date=b.start_date,
        status=b.status,
        grouped_booking_id=b.grouped_booking_id,
        is_collaborator=b.is_collaborator,
        collaborators=b.collaborators,
        comment=b.comment,
        has_conflict=b.has_conflict,
        created_at=b.created_at,
    )


def create_bookings(
    db: Session,
    user: User,
    request: BookingCreateRequest,
) -> BookingCreateResult:
    grouped_id = str(uuid.uuid4())
    created: list[Booking] = []
    conflicts: list[dict] = []

    for slot in request.bookings:
        device = db.get(Device, slot.device_id)
        if not device:
            raise AppError(
                f"Device {slot.device_id} not found",
                status_code=404,
                error_code="DEVICE_NOT_FOUND",
            )

        # Resolve collaborator usernames
        collab_users: list[User] = []
        collab_names = [c for c in slot.collaborators if c != user.username]
        for cname in collab_names:
            cu = db.query(User).filter(User.username == cname).first()
            if not cu:
                raise AppError(
                    f"Collaborator '{cname}' not found",
                    status_code=404,
                    error_code="COLLABORATOR_NOT_FOUND",
                )
            collab_users.append(cu)

        for d in slot.dates:
            # Check for conflicts: other users with active bookings on same device+date
            existing = (
                db.query(Booking)
                .filter(
                    Booking.device_id == slot.device_id,
                    Booking.start_date == d,
                    Booking.status.in_(["PENDING", "CONFIRMED"]),
                    Booking.user_id != user.id,
                    Booking.is_collaborator == False,  # noqa: E712
                )
                .all()
            )
            has_conflict = len(existing) > 0

            if has_conflict:
                conflict_users = [b.user.username for b in existing]
                conflicts.append({
                    "device_id": slot.device_id,
                    "device_name": device.name,
                    "date": str(d),
                    "booked_by": conflict_users,
                })

            # Create owner booking
            owner_booking = Booking(
                device_id=slot.device_id,
                user_id=user.id,
                start_date=d,
                status="PENDING",
                grouped_booking_id=grouped_id,
                is_collaborator=False,
                collaborators=collab_names if collab_names else None,
                comment=request.comment,
                has_conflict=has_conflict,
            )
            db.add(owner_booking)
            created.append(owner_booking)

            # Create collaborator bookings
            for cu in collab_users:
                collab_booking = Booking(
                    device_id=slot.device_id,
                    user_id=cu.id,
                    start_date=d,
                    status="PENDING",
                    grouped_booking_id=grouped_id,
                    is_collaborator=True,
                    collaborators=None,
                    comment=request.comment,
                    has_conflict=has_conflict,
                )
                db.add(collab_booking)
                created.append(collab_booking)

    db.commit()
    for b in created:
        db.refresh(b)

    return BookingCreateResult(
        message=f"Created {len(created)} booking(s)",
        count=len(created),
        grouped_booking_id=grouped_id,
        conflicts=conflicts,
    )


def cancel_booking(db: Session, booking_id: int, user: User) -> None:
    booking = (
        db.query(Booking)
        .options(joinedload(Booking.device))
        .filter(Booking.id == booking_id)
        .first()
    )
    if not booking:
        raise AppError("Booking not found", status_code=404, error_code="BOOKING_NOT_FOUND")

    if booking.user_id != user.id and not user.is_admin:
        raise AppError("Not authorized to cancel this booking", status_code=403, error_code="FORBIDDEN")

    if booking.status in ("CANCELLED", "EXPIRED"):
        raise AppError("Booking already cancelled or expired", status_code=400, error_code="ALREADY_CANCELLED")

    if booking.is_collaborator:
        # Collaborator can only cancel their own row
        booking.status = "CANCELLED"
    else:
        # Owner cancels: also cancel collaborator rows for same group+device+date
        booking.status = "CANCELLED"
        collab_bookings = (
            db.query(Booking)
            .filter(
                Booking.grouped_booking_id == booking.grouped_booking_id,
                Booking.device_id == booking.device_id,
                Booking.start_date == booking.start_date,
                Booking.is_collaborator == True,  # noqa: E712
                Booking.status.in_(["PENDING", "CONFIRMED"]),
            )
            .all()
        )
        for cb in collab_bookings:
            cb.status = "CANCELLED"

    db.commit()


def cancel_group(db: Session, grouped_booking_id: str, user: User) -> int:
    bookings = (
        db.query(Booking)
        .filter(
            Booking.grouped_booking_id == grouped_booking_id,
            Booking.status.in_(["PENDING", "CONFIRMED"]),
        )
        .all()
    )

    if not bookings:
        raise AppError("No active bookings found in group", status_code=404, error_code="GROUP_NOT_FOUND")

    # Check that user owns at least one non-collaborator booking in this group
    owner_bookings = [b for b in bookings if b.user_id == user.id and not b.is_collaborator]
    if not owner_bookings and not user.is_admin:
        raise AppError("Not authorized to cancel this group", status_code=403, error_code="FORBIDDEN")

    count = 0
    for b in bookings:
        b.status = "CANCELLED"
        count += 1

    db.commit()
    return count


def get_week_bookings(
    db: Session,
    week_start: date,
    schedulable_only: bool = True,
) -> BookingWeekResponse:
    week_end = week_start + timedelta(days=6)

    # Get devices
    device_query = (
        db.query(Device)
        .join(DeviceType)
        .options(joinedload(Device.device_type))
    )
    if schedulable_only:
        device_query = device_query.filter(DeviceType.is_schedulable == True)  # noqa: E712
    device_query = device_query.order_by(Device.name)
    devices = device_query.all()

    device_ids = [d.id for d in devices]

    # Get bookings for the week
    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.device).joinedload(Device.device_type), joinedload(Booking.user))
        .filter(
            Booking.device_id.in_(device_ids),
            Booking.start_date >= week_start,
            Booking.start_date <= week_end,
            Booking.status.in_(["PENDING", "CONFIRMED"]),
        )
        .all()
    )

    # Build response
    week_devices = [
        BookingWeekDevice(
            device_id=d.id,
            device_name=d.name,
            device_type=d.device_type.name,
            is_schedulable=d.device_type.is_schedulable,
        )
        for d in devices
    ]

    slots: dict[str, list[BookingResponse]] = {}
    for b in bookings:
        key = f"{b.device_id}:{b.start_date}"
        if key not in slots:
            slots[key] = []
        slots[key].append(_booking_to_response(b))

    return BookingWeekResponse(
        devices=week_devices,
        week_start=week_start,
        week_end=week_end,
        slots=slots,
    )


def get_range_bookings(
    db: Session,
    start_date: date,
    end_date: date,
    schedulable_only: bool = True,
) -> BookingWeekResponse:
    # Get devices
    device_query = (
        db.query(Device)
        .join(DeviceType)
        .options(joinedload(Device.device_type))
    )
    if schedulable_only:
        device_query = device_query.filter(DeviceType.is_schedulable == True)  # noqa: E712
    device_query = device_query.order_by(Device.name)
    devices = device_query.all()

    device_ids = [d.id for d in devices]

    # Get bookings for the range
    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.device).joinedload(Device.device_type), joinedload(Booking.user))
        .filter(
            Booking.device_id.in_(device_ids),
            Booking.start_date >= start_date,
            Booking.start_date <= end_date,
            Booking.status.in_(["PENDING", "CONFIRMED"]),
        )
        .all()
    )

    # Build response
    range_devices = [
        BookingWeekDevice(
            device_id=d.id,
            device_name=d.name,
            device_type=d.device_type.name,
            is_schedulable=d.device_type.is_schedulable,
        )
        for d in devices
    ]

    slots: dict[str, list[BookingResponse]] = {}
    for b in bookings:
        key = f"{b.device_id}:{b.start_date}"
        if key not in slots:
            slots[key] = []
        slots[key].append(_booking_to_response(b))

    return BookingWeekResponse(
        devices=range_devices,
        week_start=start_date,
        week_end=end_date,
        slots=slots,
    )


def expire_past_bookings(db: Session) -> int:
    today = date.today()
    expired = (
        db.query(Booking)
        .filter(
            Booking.start_date < today,
            Booking.status.in_(["PENDING", "CONFIRMED"]),
        )
        .all()
    )
    count = 0
    for b in expired:
        b.status = "EXPIRED"
        count += 1
    db.commit()
    return count


def get_user_bookings(db: Session, user: User) -> list[BookingResponse]:
    bookings = (
        db.query(Booking)
        .options(joinedload(Booking.device).joinedload(Device.device_type), joinedload(Booking.user))
        .filter(Booking.user_id == user.id)
        .order_by(Booking.start_date.desc(), Booking.created_at.desc())
        .all()
    )
    return [_booking_to_response(b) for b in bookings]


def check_device_access(
    db: Session,
    device_names: list[str],
    username: str,
) -> AccessCheckResponse:
    today = date.today()
    allowed: list[str] = []
    denied: list[dict] = []

    for name in device_names:
        device = db.query(Device).filter(Device.polatis_name == name).first()
        if not device:
            denied.append({"device": name, "reason": "Device not found"})
            continue

        # Get today's confirmed bookings for this device
        todays_bookings = (
            db.query(Booking)
            .options(joinedload(Booking.user))
            .filter(
                Booking.device_id == device.id,
                Booking.start_date == today,
                Booking.status == "CONFIRMED",
            )
            .all()
        )

        if not todays_bookings:
            # No bookings today — open access
            allowed.append(name)
            continue

        # Check if user has a booking (as owner or collaborator)
        user_has_booking = any(b.user.username == username for b in todays_bookings)

        if user_has_booking:
            allowed.append(name)
        else:
            booked_by = list({b.user.username for b in todays_bookings if not b.is_collaborator})
            denied.append({
                "device": name,
                "reason": "Device booked by another user",
                "booked_by": booked_by,
            })

    return AccessCheckResponse(allowed=allowed, denied=denied)


# --- Favorites ---


def get_user_favorites(db: Session, user: User) -> list[FavoriteResponse]:
    favorites = (
        db.query(BookingFavorite)
        .filter(BookingFavorite.user_id == user.id)
        .order_by(BookingFavorite.created_at.desc())
        .all()
    )
    result = []
    for fav in favorites:
        devices = (
            db.query(Device)
            .options(joinedload(Device.device_type))
            .filter(Device.id.in_(fav.device_ids))
            .all()
        )
        device_infos = [
            FavoriteDeviceInfo(id=d.id, name=d.name, device_type=d.device_type.name)
            for d in devices
        ]
        result.append(FavoriteResponse(
            id=fav.id,
            name=fav.name,
            device_ids=fav.device_ids,
            devices=device_infos,
            created_at=fav.created_at,
        ))
    return result


def create_favorite(db: Session, user: User, data: FavoriteCreate) -> FavoriteResponse:
    # Validate that all device IDs exist
    devices = (
        db.query(Device)
        .options(joinedload(Device.device_type))
        .filter(Device.id.in_(data.device_ids))
        .all()
    )
    found_ids = {d.id for d in devices}
    missing = [did for did in data.device_ids if did not in found_ids]
    if missing:
        raise AppError(
            f"Devices not found: {missing}",
            status_code=404,
            error_code="DEVICE_NOT_FOUND",
        )

    fav = BookingFavorite(
        user_id=user.id,
        name=data.name,
        device_ids=data.device_ids,
    )
    db.add(fav)
    db.commit()
    db.refresh(fav)

    device_infos = [
        FavoriteDeviceInfo(id=d.id, name=d.name, device_type=d.device_type.name)
        for d in devices
    ]
    return FavoriteResponse(
        id=fav.id,
        name=fav.name,
        device_ids=fav.device_ids,
        devices=device_infos,
        created_at=fav.created_at,
    )


def delete_favorite(db: Session, favorite_id: int, user: User) -> None:
    fav = db.get(BookingFavorite, favorite_id)
    if not fav:
        raise AppError("Favorite not found", status_code=404, error_code="FAVORITE_NOT_FOUND")
    if fav.user_id != user.id and not user.is_admin:
        raise AppError("Not authorized", status_code=403, error_code="FORBIDDEN")
    db.delete(fav)
    db.commit()
