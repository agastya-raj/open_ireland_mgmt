from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from backend.core.exceptions import AppError
from backend.models.device import Device, DeviceTag
from backend.models.device_type import DeviceType
from backend.models.device_history import DeviceHistory
from backend.models.manufacturer import Manufacturer
from backend.models.site import Site
from backend.models.tag import Tag
from backend.schemas.device import DeviceCreate, DeviceUpdate, DeviceFilter


def create_device(db: Session, data: DeviceCreate, user_id: int | None = None) -> Device:
    # Validate device_type exists
    if not db.get(DeviceType, data.device_type_id):
        raise AppError(status_code=404, detail="Device type not found")

    # Validate manufacturer if provided
    if data.manufacturer_id and not db.get(Manufacturer, data.manufacturer_id):
        raise AppError(status_code=404, detail="Manufacturer not found")

    # Validate site if provided
    if data.site_id and not db.get(Site, data.site_id):
        raise AppError(status_code=404, detail="Site not found")

    # Check unique serial_number
    if data.serial_number:
        existing = db.query(Device).filter(Device.serial_number == data.serial_number).first()
        if existing:
            raise AppError(status_code=409, detail="Serial number already exists")

    device = Device(**data.model_dump(), created_by_id=user_id, updated_by_id=user_id)
    db.add(device)
    db.flush()

    # Create history entry
    history = DeviceHistory(
        device_id=device.id,
        action="created",
        changed_by_id=user_id,
        notes="Device created",
    )
    db.add(history)
    db.commit()
    db.refresh(device)
    return device


def update_device(db: Session, device_id: int, data: DeviceUpdate, user_id: int | None = None) -> Device:
    device = db.get(Device, device_id)
    if not device:
        raise AppError(status_code=404, detail="Device not found")

    update_data = data.model_dump(exclude_unset=True)

    # Validate FK refs if being changed
    if "device_type_id" in update_data and update_data["device_type_id"] is not None:
        if not db.get(DeviceType, update_data["device_type_id"]):
            raise AppError(status_code=404, detail="Device type not found")

    if "manufacturer_id" in update_data and update_data["manufacturer_id"] is not None:
        if not db.get(Manufacturer, update_data["manufacturer_id"]):
            raise AppError(status_code=404, detail="Manufacturer not found")

    if "site_id" in update_data and update_data["site_id"] is not None:
        if not db.get(Site, update_data["site_id"]):
            raise AppError(status_code=404, detail="Site not found")

    # Check unique serial_number if being changed
    if "serial_number" in update_data and update_data["serial_number"] is not None:
        existing = (
            db.query(Device)
            .filter(Device.serial_number == update_data["serial_number"], Device.id != device_id)
            .first()
        )
        if existing:
            raise AppError(status_code=409, detail="Serial number already exists")

    # Track changed fields
    for field, new_value in update_data.items():
        old_value = getattr(device, field)
        if str(old_value) != str(new_value) if old_value is not None or new_value is not None else False:
            history = DeviceHistory(
                device_id=device.id,
                action="updated",
                field_name=field,
                old_value=str(old_value) if old_value is not None else None,
                new_value=str(new_value) if new_value is not None else None,
                changed_by_id=user_id,
            )
            db.add(history)
        setattr(device, field, new_value)

    device.updated_by_id = user_id
    db.commit()
    db.refresh(device)
    return device


def delete_device(db: Session, device_id: int) -> None:
    device = db.get(Device, device_id)
    if not device:
        raise AppError(status_code=404, detail="Device not found")
    db.delete(device)
    db.commit()


def get_device(db: Session, device_id: int) -> Device:
    device = (
        db.query(Device)
        .options(
            joinedload(Device.device_type),
            joinedload(Device.manufacturer),
            joinedload(Device.site),
            joinedload(Device.device_tags).joinedload(DeviceTag.tag),
        )
        .filter(Device.id == device_id)
        .first()
    )
    if not device:
        raise AppError(status_code=404, detail="Device not found")
    return device


def list_devices(
    db: Session, filters: DeviceFilter, limit: int = 50, offset: int = 0
) -> tuple[list[Device], int]:
    query = db.query(Device).options(
        joinedload(Device.device_type),
        joinedload(Device.manufacturer),
        joinedload(Device.site),
        joinedload(Device.device_tags).joinedload(DeviceTag.tag),
    )

    if filters.device_type_id is not None:
        query = query.filter(Device.device_type_id == filters.device_type_id)

    if filters.manufacturer_id is not None:
        query = query.filter(Device.manufacturer_id == filters.manufacturer_id)

    if filters.site_id is not None:
        query = query.filter(Device.site_id == filters.site_id)

    if filters.status is not None:
        query = query.filter(Device.status == filters.status)

    if filters.schedulable_only:
        query = query.join(Device.device_type).filter(DeviceType.is_schedulable == True)

    if filters.tag_ids:
        for tag_id in filters.tag_ids:
            query = query.filter(Device.device_tags.any(DeviceTag.tag_id == tag_id))

    if filters.search:
        search_term = f"%{filters.search}%"
        query = query.filter(
            or_(
                Device.name.ilike(search_term),
                Device.model.ilike(search_term),
                Device.serial_number.ilike(search_term),
                Device.oi_id.ilike(search_term),
            )
        )

    # Count before pagination - use a subquery to avoid issues with joinedload
    count_query = db.query(func.count(Device.id))
    # Apply same filters (rebuild without joinedload)
    count_q = db.query(func.count(Device.id))
    if filters.device_type_id is not None:
        count_q = count_q.filter(Device.device_type_id == filters.device_type_id)
    if filters.manufacturer_id is not None:
        count_q = count_q.filter(Device.manufacturer_id == filters.manufacturer_id)
    if filters.site_id is not None:
        count_q = count_q.filter(Device.site_id == filters.site_id)
    if filters.status is not None:
        count_q = count_q.filter(Device.status == filters.status)
    if filters.schedulable_only:
        count_q = count_q.join(Device.device_type).filter(DeviceType.is_schedulable == True)
    if filters.tag_ids:
        for tag_id in filters.tag_ids:
            count_q = count_q.filter(Device.device_tags.any(DeviceTag.tag_id == tag_id))
    if filters.search:
        search_term = f"%{filters.search}%"
        count_q = count_q.filter(
            or_(
                Device.name.ilike(search_term),
                Device.model.ilike(search_term),
                Device.serial_number.ilike(search_term),
                Device.oi_id.ilike(search_term),
            )
        )
    total = count_q.scalar()

    devices = query.order_by(Device.name).offset(offset).limit(limit).all()
    # Deduplicate due to joinedload producing duplicate rows
    seen = set()
    unique_devices = []
    for d in devices:
        if d.id not in seen:
            seen.add(d.id)
            unique_devices.append(d)

    return unique_devices, total


def manage_tags(db: Session, device_id: int, tag_ids: list[int]) -> None:
    device = db.get(Device, device_id)
    if not device:
        raise AppError(status_code=404, detail="Device not found")

    # Validate all tags exist
    for tag_id in tag_ids:
        if not db.get(Tag, tag_id):
            raise AppError(status_code=404, detail=f"Tag with id {tag_id} not found")

    # Delete existing tags
    db.query(DeviceTag).filter(DeviceTag.device_id == device_id).delete()

    # Create new tags
    for tag_id in tag_ids:
        dt = DeviceTag(device_id=device_id, tag_id=tag_id)
        db.add(dt)

    db.commit()


def get_device_history(db: Session, device_id: int) -> list[DeviceHistory]:
    device = db.get(Device, device_id)
    if not device:
        raise AppError(status_code=404, detail="Device not found")

    return (
        db.query(DeviceHistory)
        .filter(DeviceHistory.device_id == device_id)
        .order_by(DeviceHistory.created_at.desc())
        .all()
    )
