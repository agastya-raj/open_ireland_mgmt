from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from backend.core.dependencies import get_db, get_current_user, require_admin
from backend.core.exceptions import AppError
from backend.models.device import Device
from backend.models.device_type import DeviceType
from backend.models.user import User
from backend.schemas.device import DeviceCreate, DeviceUpdate, DeviceFilter, DeviceResponse
from backend.schemas.device_history import DeviceHistoryResponse
from backend.services import device_service

router = APIRouter()


class TagManageRequest(BaseModel):
    tag_ids: list[int]


class PaginatedDeviceResponse(BaseModel):
    items: list[DeviceResponse]
    total: int
    limit: int
    offset: int


@router.post("", response_model=DeviceResponse, status_code=201)
def create_device(
    data: DeviceCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    device = device_service.create_device(db, data, user_id=user.id)
    device = device_service.get_device(db, device.id)
    return _device_to_response(device)


@router.get("", response_model=list[DeviceResponse])
def list_devices(
    device_type_id: int | None = Query(default=None),
    manufacturer_id: int | None = Query(default=None),
    site_id: int | None = Query(default=None),
    status: str | None = Query(default=None),
    schedulable_only: bool = Query(default=False),
    search: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    filters = DeviceFilter(
        device_type_id=device_type_id,
        manufacturer_id=manufacturer_id,
        site_id=site_id,
        status=status,
        schedulable_only=schedulable_only,
        search=search,
    )
    devices, total = device_service.list_devices(db, filters, limit=limit, offset=offset)
    return [_device_to_response(d) for d in devices]


@router.get("/{device_id}", response_model=DeviceResponse)
def get_device(
    device_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    device = device_service.get_device(db, device_id)
    return _device_to_response(device)


@router.put("/{device_id}", response_model=DeviceResponse)
def update_device(
    device_id: int,
    data: DeviceUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    device_service.update_device(db, device_id, data, user_id=user.id)
    device = device_service.get_device(db, device_id)
    return _device_to_response(device)


@router.delete("/{device_id}", status_code=204)
def delete_device(
    device_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    device_service.delete_device(db, device_id)


@router.put("/{device_id}/tags")
def manage_device_tags(
    device_id: int,
    data: TagManageRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_admin),
):
    device_service.manage_tags(db, device_id, data.tag_ids)
    return {"message": "Tags updated"}


@router.get("/{device_id}/history", response_model=list[DeviceHistoryResponse])
def get_device_history(
    device_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    entries = device_service.get_device_history(db, device_id)
    return [
        DeviceHistoryResponse(
            id=e.id,
            device_id=e.device_id,
            action=e.action,
            field_name=e.field_name,
            old_value=e.old_value,
            new_value=e.new_value,
            changed_by=e.changed_by.username if e.changed_by else None,
            notes=e.notes,
            extra=e.extra,
            created_at=e.created_at,
        )
        for e in entries
    ]


def _device_to_response(device: Device) -> DeviceResponse:
    from backend.schemas.device import DeviceTypeInfo, ManufacturerInfo, SiteInfo, TagInfo

    tags = []
    for dt in device.device_tags:
        if dt.tag:
            tags.append(TagInfo(id=dt.tag.id, name=dt.tag.name, color=dt.tag.color if hasattr(dt.tag, "color") else None))

    return DeviceResponse(
        id=device.id,
        oi_id=device.oi_id,
        name=device.name,
        device_type=DeviceTypeInfo(
            id=device.device_type.id,
            name=device.device_type.name,
            category=device.device_type.category,
            is_schedulable=device.device_type.is_schedulable,
        ),
        manufacturer=(
            ManufacturerInfo(id=device.manufacturer.id, name=device.manufacturer.name)
            if device.manufacturer
            else None
        ),
        model=device.model,
        serial_number=device.serial_number,
        status=device.status,
        site=SiteInfo(id=device.site.id, name=device.site.name) if device.site else None,
        rack=device.rack,
        u_position=device.u_position,
        hostname=device.hostname,
        mgmt_ip=device.mgmt_ip,
        polatis_name=device.polatis_name,
        polatis_port_range=device.polatis_port_range,
        owner_group=device.owner_group,
        notes=device.notes,
        tags=tags,
        created_at=device.created_at,
        updated_at=device.updated_at,
    )
