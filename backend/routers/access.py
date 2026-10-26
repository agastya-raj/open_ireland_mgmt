from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db
from backend.schemas.booking import AccessCheckResponse
from backend.services import booking_service

router = APIRouter()


@router.get("/check", response_model=AccessCheckResponse)
def check_access(
    devices: str = Query(description="Comma-separated device polatis names"),
    user: str = Query(description="Username to check access for"),
    db: Session = Depends(get_db),
):
    device_names = [d.strip() for d in devices.split(",") if d.strip()]
    return booking_service.check_device_access(db, device_names, user)
