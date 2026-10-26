from pydantic import BaseModel
from datetime import datetime


class TagCreate(BaseModel):
    name: str
    description: str | None = None
    color: str | None = None


class TagUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    color: str | None = None


class TagResponse(BaseModel):
    id: int
    name: str
    description: str | None = None
    color: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
