"""FastAPI application."""

import logging
from contextlib import asynccontextmanager

from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.config import BACKEND_ROOT, assert_runtime_safe, get_settings
from app.database import get_engine, init_engine
from app.limiter import limiter
from app.routers import admin_auth, admin_catalog, admin_media, public, seo

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("pandurang")


def run_migrations() -> None:
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    config.set_main_option("sqlalchemy.url", get_settings().database_url)
    command.upgrade(config, "head")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    assert_runtime_safe(settings)
    init_engine(settings.database_url)
    settings.storage_path.mkdir(parents=True, exist_ok=True)
    run_migrations()
    logger.info("Pandurang Lawns API ready (%s)", settings.environment)
    yield
    get_engine().dispose()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Pandurang Lawns",
        lifespan=lifespan,
        docs_url="/api/docs" if not settings.is_production else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if not settings.is_production else None,
    )
    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def security_headers(request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response

    @app.exception_handler(RateLimitExceeded)
    def rate_limited(_request, _exc):
        return JSONResponse(
            status_code=429,
            content={"detail": "Too many attempts. Please wait a moment and try again."},
        )

    app.include_router(public.router)
    app.include_router(seo.router)
    app.include_router(admin_auth.router)
    app.include_router(admin_media.router)
    app.include_router(admin_catalog.router)
    return app


app = create_app()
