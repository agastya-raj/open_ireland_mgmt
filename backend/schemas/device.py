from pydantic import BaseModel
from datetime import datetime


class DeviceCreate(BaseModel):
    name: str
    oi_id: str | None = None
    device_type_id: int
    manufacturer_id: int | None = None
    model: str | None = None
    serial_number: str | None = None
    status: str = "ACTIVE"
    site_id: int | None = None
    rack: str | None = None
    u_position: int | None = None
    hostname: str | None = None
    mgmt_ip: str | None = None
    polatis_name: str | None = None
    polatis_port_range: str | None = None
    owner_group: str | None = None
    notes: str | None = None


class DeviceUpdate(BaseModel):
    name: str | None = None
    oi_id: str | None = None
    device_type_id: int | None = None
    manufacturer_id: int | None = None
    model: str | None = None
    serial_number: str | None = None
    status: str | None = None
    site_id: int | None = None
    rack: str | None = None
    u_position: int | None = None
    hostname: str | None = None
    mgmt_ip: str | None = None
    polatis_name: str | None = None
    polatis_port_range: str | None = None
    owner_group: str | None = None
    notes: str | None = None


class TagInfo(BaseModel):
    id: int
    name: str
    color: str | None = None

    model_config = {"from_attributes": True}


class DeviceTypeInfo(BaseModel):
    id: int
    name: str
    category: str
    is_schedulable: bool

    model_config = {"from_attributes": True}


class ManufacturerInfo(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}


class SiteInfo(BaseModel):
    id: int
    name: str

    model_config = {"from_attributes": True}


class DeviceResponse(BaseModel):
    id: int
    oi_id: str | None = None
    name: str
    device_type: DeviceTypeInfo
    manufacturer: ManufacturerInfo | None = None
    model: str | None = None
    serial_number: str | None = None
    status: str
    site: SiteInfo | None = None
    rack: str | None = None
    u_position: int | None = None
    hostname: str | None = None
    mgmt_ip: str | None = None
    polatis_name: str | None = None
    polatis_port_range: str | None = None
    owner_group: str | None = None
    notes: str | None = None
    tags: list[TagInfo] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DeviceFilter(BaseModel):
    device_type_id: int | None = None
    manufacturer_id: int | None = None
    site_id: int | None = None
    status: str | None = None
    tag_ids: list[int] | None = None
    search: str | None = None
    schedulable_only: bool = False
