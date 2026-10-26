from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, get_current_user, require_admin
from backend.models.tag import Tag
from backend.schemas.tag import TagCreate, TagUpdate, TagResponse

router = APIRouter()


@router.post("", response_model=TagResponse, status_code=201)
def create_tag(
    data: TagCreate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = Tag(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("", response_model=list[TagResponse])
def list_tags(
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return db.query(Tag).order_by(Tag.name).all()


@router.get("/{tag_id}", response_model=TagResponse)
def get_tag(
    tag_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    obj = db.get(Tag, tag_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Tag not found")
    return obj


@router.put("/{tag_id}", response_model=TagResponse)
def update_tag(
    tag_id: int,
    data: TagUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(Tag, tag_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Tag not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{tag_id}", status_code=204)
def delete_tag(
    tag_id: int,
    db: Session = Depends(get_db),
    user=Depends(require_admin),
):
    obj = db.get(Tag, tag_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Tag not found")
    db.delete(obj)
    db.commit()
