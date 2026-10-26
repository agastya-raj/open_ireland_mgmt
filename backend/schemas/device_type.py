from pydantic import BaseModel
from datetime import datetime


class DeviceTypeCreate(BaseModel):
    name: str
    category: str
    description: str | None = None
    is_schedulable: bool = False
    has_ports: bool = False


class DeviceTypeUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    description: str | None = None
    is_schedulable: bool | None = None
    has_ports: bool | None = None


class DeviceTypeResponse(BaseModel):
    id: int
    name: str
    category: str
    description: str | None = None
    is_schedulable: bool
    has_ports: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
