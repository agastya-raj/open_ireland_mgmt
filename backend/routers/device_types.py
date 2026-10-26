from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, get_current_user, require_admin
from backend.models.device_type import DeviceType
from backend.schemas.device_type import DeviceTypeCreate, DeviceTypeUpdate, DeviceTypeResponse

router = APIRouter()


@router.post("", response_model=DeviceTypeResponse, status_code=201)
def create_device_type(
    data: DeviceTypeCreate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = DeviceType(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("", response_model=list[DeviceTypeResponse])
def list_device_types(
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return db.query(DeviceType).order_by(DeviceType.name).all()


@router.get("/{device_type_id}", response_model=DeviceTypeResponse)
def get_device_type(
    device_type_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    obj = db.get(DeviceType, device_type_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Device type not found")
    return obj


@router.put("/{device_type_id}", response_model=DeviceTypeResponse)
def update_device_type(
    device_type_id: int,
    data: DeviceTypeUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(DeviceType, device_type_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Device type not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{device_type_id}", status_code=204)
def delete_device_type(
    device_type_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(DeviceType, device_type_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Device type not found")
    db.delete(obj)
    db.commit()
