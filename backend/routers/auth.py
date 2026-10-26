from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.orm import Session

from backend.core.dependencies import get_db, get_current_user
from backend.models.user import User
from backend.schemas.user import UserCreate, AdminCreate, UserLogin, UserResponse
from backend.services import auth_service

router = APIRouter()


@router.post("/register", response_model=UserResponse)
def register(body: UserCreate, request: Request, db: Session = Depends(get_db)):
    user = auth_service.register(
        db,
        username=body.username,
        email=body.email,
        password=body.password,
        discord_id=body.discord_id,
    )
    request.session["user_id"] = user.id
    return user


@router.post("/login")
def login(body: UserLogin, request: Request, db: Session = Depends(get_db)):
    user = auth_service.login(db, username=body.username, password=body.password)
    request.session["user_id"] = user.id
    return {"message": "Login successful", "user_id": user.id}


@router.post("/register-admin", response_model=UserResponse)
def register_admin(body: AdminCreate, request: Request, db: Session = Depends(get_db)):
    user = auth_service.register_admin(
        db,
        username=body.username,
        email=body.email,
        password=body.password,
        admin_secret=body.admin_secret,
        discord_id=body.discord_id,
    )
    request.session["user_id"] = user.id
    return user


@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return {"message": "Logged out"}


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user


@router.get("/users/search")
def search_users(
    q: str = Query(min_length=1),
    limit: int = Query(default=10, le=50),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    users = (
        db.query(User)
        .filter(User.username.ilike(f"%{q}%"))
        .limit(limit)
        .all()
    )
    return [{"id": u.id, "username": u.username} for u in users]
