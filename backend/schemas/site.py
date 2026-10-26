from pydantic import BaseModel
from datetime import datetime


class SiteCreate(BaseModel):
    name: str
    address: str | None = None
    notes: str | None = None


class SiteUpdate(BaseModel):
    name: str | None = None
    address: str | None = None
    notes: str | None = None


class SiteResponse(BaseModel):
    id: int
    name: str
    address: str | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
