import logging

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError
from starlette.middleware.sessions import SessionMiddleware

from backend.config import get_settings
from backend.core.exceptions import (
    AppError,
    app_error_handler,
    validation_error_handler,
    integrity_error_handler,
    generic_error_handler,
)
from backend.core.database import Base, engine
from backend.routers import auth, bookings, devices, device_types, manufacturers, sites, tags, admin, access
import backend.models  # noqa: F401 — ensure all models are registered on Base

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(title="Open Ireland Lab Management", version="2.0.0", redirect_slashes=False)

    # Exception handlers
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    app.add_exception_handler(IntegrityError, integrity_error_handler)
    app.add_exception_handler(Exception, generic_error_handler)

    # Middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.SECRET_KEY,
        session_cookie="session_id",
        max_age=settings.SESSION_MAX_AGE,
        same_site="lax",
        https_only=False,
    )

    # Routers
    app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
    app.include_router(devices.router, prefix="/api/devices", tags=["devices"])
    app.include_router(device_types.router, prefix="/api/device-types", tags=["device-types"])
    app.include_router(manufacturers.router, prefix="/api/manufacturers", tags=["manufacturers"])
    app.include_router(sites.router, prefix="/api/sites", tags=["sites"])
    app.include_router(tags.router, prefix="/api/tags", tags=["tags"])
    app.include_router(bookings.router, prefix="/api/bookings", tags=["bookings"])
    app.include_router(admin.router, prefix="/api/admin", tags=["admin"])
    app.include_router(access.router, prefix="/api/access", tags=["access"])

    @app.on_event("startup")
    def on_startup():
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables created/verified")

        # Expire past bookings on startup
        from backend.core.database import SessionLocal
        from backend.services.booking_service import expire_past_bookings
        db = SessionLocal()
        try:
            count = expire_past_bookings(db)
            if count:
                logger.info("Expired %d past bookings on startup", count)
        finally:
            db.close()

    @app.get("/health")
    def health_check():
        return {"status": "ok", "service": "lab-management-v2"}

    return app


app = create_app()
