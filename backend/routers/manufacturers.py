from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, get_current_user, require_admin
from backend.models.manufacturer import Manufacturer
from backend.schemas.manufacturer import ManufacturerCreate, ManufacturerUpdate, ManufacturerResponse

router = APIRouter()


@router.post("", response_model=ManufacturerResponse, status_code=201)
def create_manufacturer(
    data: ManufacturerCreate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = Manufacturer(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("", response_model=list[ManufacturerResponse])
def list_manufacturers(
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return db.query(Manufacturer).order_by(Manufacturer.name).all()


@router.get("/{manufacturer_id}", response_model=ManufacturerResponse)
def get_manufacturer(
    manufacturer_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    obj = db.get(Manufacturer, manufacturer_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Manufacturer not found")
    return obj


@router.put("/{manufacturer_id}", response_model=ManufacturerResponse)
def update_manufacturer(
    manufacturer_id: int,
    data: ManufacturerUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(Manufacturer, manufacturer_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Manufacturer not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{manufacturer_id}", status_code=204)
def delete_manufacturer(
    manufacturer_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(Manufacturer, manufacturer_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Manufacturer not found")
    db.delete(obj)
    db.commit()
