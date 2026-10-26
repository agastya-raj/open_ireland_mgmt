import os
from pathlib import Path
from pydantic_settings import BaseSettings
from functools import lru_cache

# Resolve DB path relative to this config file (backend/)
_BACKEND_DIR = Path(__file__).resolve().parent
_DEFAULT_DB = f"sqlite:///{_BACKEND_DIR / 'lab_management.db'}"


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = _DEFAULT_DB

    # Security
    SECRET_KEY: str = "change-me-in-production"
    ADMIN_SECRET: str = "change-me-in-production"
    SESSION_MAX_AGE: int = 3600 * 24 * 7  # 1 week

    # CORS
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"

    # Discord webhooks
    BOOKING_WEBHOOK: str = ""
    ADMIN_WEBHOOK: str = ""

    # App
    DEBUG: bool = False

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
