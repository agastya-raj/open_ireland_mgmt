from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import IntegrityError
import logging

logger = logging.getLogger(__name__)


class AppError(Exception):
    def __init__(self, detail: str, status_code: int = 400, error_code: str | None = None):
        self.detail = detail
        self.status_code = status_code
        self.error_code = error_code or "BAD_REQUEST"


async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": True, "detail": exc.detail, "error_code": exc.error_code},
    )


def _sanitize_errors(errors: list[dict]) -> list[dict]:
    sanitized = []
    for err in errors:
        clean = {k: v for k, v in err.items() if k != "ctx"}
        if "ctx" in err:
            clean["ctx"] = {k: str(v) for k, v in err["ctx"].items()}
        sanitized.append(clean)
    return sanitized


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "error": True,
            "detail": "Validation error",
            "error_code": "VALIDATION_ERROR",
            "errors": _sanitize_errors(exc.errors()),
        },
    )


async def integrity_error_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    logger.warning("Integrity error: %s", exc)
    return JSONResponse(
        status_code=409,
        content={
            "error": True,
            "detail": "A database constraint was violated. The record may already exist.",
            "error_code": "INTEGRITY_ERROR",
        },
    )


async def generic_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"error": True, "detail": "Internal server error", "error_code": "INTERNAL_ERROR"},
    )
