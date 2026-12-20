"""Environment-based configuration."""

from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_ROOT / ".env")

DEFAULT_SECRET = "dev-only-change-me"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        extra="ignore",
    )

    environment: str = "development"
    secret_key: str = DEFAULT_SECRET
    database_url: str = "sqlite:///./pandurang.db"
    storage_dir: str = "./storage"
    frontend_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    public_base_url: str = "http://localhost:5173"
    cookie_secure: bool = False
    rate_limit_enabled: bool = True
    max_upload_mb: int = 30
    session_days: int = 14
    cloudinary_url: str = ""

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        prefix = "sqlite:///./"
        if value.startswith(prefix):
            path = (BACKEND_ROOT / value.removeprefix(prefix)).resolve()
            return "sqlite:///" + path.as_posix()
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value.removeprefix("postgres://")
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value.removeprefix("postgresql://")
        return value

    @property
    def storage_path(self) -> Path:
        path = Path(self.storage_dir)
        if not path.is_absolute():
            path = BACKEND_ROOT / path
        return path.resolve()

    @property
    def cors_origins(self) -> list[str]:
        return [item.strip() for item in self.frontend_origins.split(",") if item.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


def assert_runtime_safe(settings: Settings) -> None:
    if not settings.is_production:
        return
    if settings.secret_key == DEFAULT_SECRET or len(settings.secret_key) < 32:
        raise RuntimeError("Set a SECRET_KEY of at least 32 characters before running in production.")
    if not settings.cookie_secure:
        raise RuntimeError("Set COOKIE_SECURE=true when serving the site over HTTPS.")
