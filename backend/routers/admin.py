from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, require_admin
from backend.schemas.user import UserResponse
from backend.services import admin_service
from backend.services.booking_service import _booking_to_response

router = APIRouter()


class AdminToggleRequest(BaseModel):
    is_admin: bool


@router.get("/dashboard")
def get_dashboard(
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    return admin_service.get_dashboard_stats(db)


@router.get("/bookings/pending")
def list_pending_bookings(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    bookings, total = admin_service.list_pending_bookings(db, limit=limit, offset=offset)
    return {
        "items": [_booking_to_response(b) for b in bookings],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.put("/bookings/{booking_id}/approve")
def approve_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    booking = admin_service.approve_booking(db, booking_id, user)
    return {"message": "Booking approved", "booking_id": booking.id, "status": booking.status}


@router.put("/bookings/{booking_id}/reject")
def reject_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    booking = admin_service.reject_booking(db, booking_id, user)
    return {"message": "Booking rejected", "booking_id": booking.id, "status": booking.status}


@router.put("/bookings/group/{grouped_booking_id}/approve")
def approve_group(
    grouped_booking_id: str,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    count = admin_service.approve_group(db, grouped_booking_id, user)
    return {"message": f"{count} bookings approved", "count": count}


@router.put("/bookings/group/{grouped_booking_id}/reject")
def reject_group(
    grouped_booking_id: str,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    count = admin_service.reject_group(db, grouped_booking_id, user)
    return {"message": f"{count} bookings rejected", "count": count}


@router.get("/users")
def list_users(
    search: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    users, total = admin_service.list_users(db, search=search, limit=limit, offset=offset)
    return {
        "items": [UserResponse.model_validate(u) for u in users],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.put("/users/{user_id}/admin")
def toggle_admin(
    user_id: int,
    data: AdminToggleRequest,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    updated_user = admin_service.toggle_admin(db, user_id, data.is_admin)
    return {
        "message": "Admin status updated",
        "user_id": updated_user.id,
        "username": updated_user.username,
        "is_admin": updated_user.is_admin,
    }
