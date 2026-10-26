from pydantic import BaseModel
from datetime import date, datetime


class BookingSlot(BaseModel):
    device_id: int
    dates: list[date]
    collaborators: list[str] = []


class BookingCreateRequest(BaseModel):
    bookings: list[BookingSlot]
    comment: str | None = None


class BookingUserInfo(BaseModel):
    id: int
    username: str

    model_config = {"from_attributes": True}


class BookingDeviceInfo(BaseModel):
    id: int
    name: str
    device_type: str

    model_config = {"from_attributes": True}


class BookingResponse(BaseModel):
    id: int
    device: BookingDeviceInfo
    user: BookingUserInfo
    start_date: date
    status: str
    grouped_booking_id: str
    is_collaborator: bool
    collaborators: list[str] | None = None
    comment: str | None = None
    has_conflict: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class BookingCreateResult(BaseModel):
    message: str
    count: int
    grouped_booking_id: str
    conflicts: list[dict] = []


class BookingWeekDevice(BaseModel):
    device_id: int
    device_name: str
    device_type: str
    is_schedulable: bool


class BookingWeekSlot(BaseModel):
    date: date
    bookings: list[BookingResponse]


class BookingWeekResponse(BaseModel):
    devices: list[BookingWeekDevice]
    week_start: date
    week_end: date
    slots: dict[str, list[BookingResponse]]  # "device_id:date" -> bookings


class AccessCheckResponse(BaseModel):
    allowed: list[str]
    denied: list[dict]


# --- Favorites ---


class FavoriteDeviceInfo(BaseModel):
    id: int
    name: str
    device_type: str

    model_config = {"from_attributes": True}


class FavoriteCreate(BaseModel):
    name: str
    device_ids: list[int]


class FavoriteResponse(BaseModel):
    id: int
    name: str
    device_ids: list[int]
    devices: list[FavoriteDeviceInfo] = []
    created_at: datetime

    model_config = {"from_attributes": True}
