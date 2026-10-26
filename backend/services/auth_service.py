from sqlalchemy.orm import Session

from backend.core.exceptions import AppError
from backend.core.security import hash_password, verify_password
from backend.config import get_settings
from backend.models.user import User


def register(
    db: Session,
    username: str,
    email: str | None,
    password: str,
    discord_id: str | None = None,
) -> User:
    existing = db.query(User).filter(User.username == username).first()
    if existing:
        raise AppError("Username already taken", status_code=409, error_code="USERNAME_TAKEN")

    if email:
        existing_email = db.query(User).filter(User.email == email).first()
        if existing_email:
            raise AppError("Email already registered", status_code=409, error_code="EMAIL_TAKEN")

    user = User(
        username=username,
        email=email,
        password_hash=hash_password(password),
        is_admin=False,
        discord_id=discord_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def login(db: Session, username: str, password: str) -> User:
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise AppError("Invalid username or password", status_code=401, error_code="INVALID_CREDENTIALS")

    if not verify_password(password, user.password_hash):
        raise AppError("Invalid username or password", status_code=401, error_code="INVALID_CREDENTIALS")

    return user


def register_admin(
    db: Session,
    username: str,
    email: str | None,
    password: str,
    admin_secret: str,
    discord_id: str | None = None,
) -> User:
    settings = get_settings()
    if admin_secret != settings.ADMIN_SECRET:
        raise AppError("Invalid admin secret", status_code=403, error_code="INVALID_ADMIN_SECRET")

    existing = db.query(User).filter(User.username == username).first()
    if existing:
        raise AppError("Username already taken", status_code=409, error_code="USERNAME_TAKEN")

    if email:
        existing_email = db.query(User).filter(User.email == email).first()
        if existing_email:
            raise AppError("Email already registered", status_code=409, error_code="EMAIL_TAKEN")

    user = User(
        username=username,
        email=email,
        password_hash=hash_password(password),
        is_admin=True,
        discord_id=discord_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
