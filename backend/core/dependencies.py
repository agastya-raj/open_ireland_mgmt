from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from backend.core.database import SessionLocal


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(request: Request, db: Session = Depends(get_db)):
    from backend.models.user import User

    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Not authenticated")

    user = db.get(User, user_id)
    if not user:
        request.session.clear()
        raise HTTPException(status_code=401, detail="Not authenticated")

    return user


def get_optional_user(request: Request, db: Session = Depends(get_db)):
    from backend.models.user import User

    user_id = request.session.get("user_id")
    if not user_id:
        return None

    user = db.get(User, user_id)
    if not user:
        request.session.clear()
        return None

    return user


def require_admin(request: Request, db: Session = Depends(get_db)):
    from backend.models.user import User

    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Not authenticated")

    user = db.get(User, user_id)
    if not user:
        request.session.clear()
        raise HTTPException(status_code=401, detail="Not authenticated")

    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required")

    return user
