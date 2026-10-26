from pydantic import BaseModel
from datetime import datetime
from typing import Any


class DeviceHistoryResponse(BaseModel):
    id: int
    device_id: int
    action: str
    field_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    changed_by: str | None = None
    notes: str | None = None
    extra: dict[str, Any] | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
