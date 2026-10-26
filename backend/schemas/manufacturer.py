from pydantic import BaseModel
from datetime import datetime


class ManufacturerCreate(BaseModel):
    name: str
    website: str | None = None
    notes: str | None = None


class ManufacturerUpdate(BaseModel):
    name: str | None = None
    website: str | None = None
    notes: str | None = None


class ManufacturerResponse(BaseModel):
    id: int
    name: str
    website: str | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
