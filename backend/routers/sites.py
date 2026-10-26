from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, get_current_user, require_admin
from backend.models.site import Site
from backend.schemas.site import SiteCreate, SiteUpdate, SiteResponse

router = APIRouter()


@router.post("", response_model=SiteResponse, status_code=201)
def create_site(
    data: SiteCreate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = Site(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("", response_model=list[SiteResponse])
def list_sites(
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return db.query(Site).order_by(Site.name).all()


@router.get("/{site_id}", response_model=SiteResponse)
def get_site(
    site_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    obj = db.get(Site, site_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Site not found")
    return obj


@router.put("/{site_id}", response_model=SiteResponse)
def update_site(
    site_id: int,
    data: SiteUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(Site, site_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Site not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{site_id}", status_code=204)
def delete_site(
    site_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(Site, site_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Site not found")
    db.delete(obj)
    db.commit()
