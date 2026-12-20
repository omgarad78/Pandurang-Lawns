"""FastAPI application."""

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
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
        if settings.is_production:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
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

    @app.get("/api/health", include_in_schema=False)
    def health() -> dict[str, str]:
        return {"status": "ok"}

    dist_dir = Path(os.getenv("FRONTEND_DIST_DIR", str(BACKEND_ROOT.parent / "frontend" / "dist"))).resolve()
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

        index_file = dist_dir / "index.html"

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith("api/") or full_path == "api":
                raise HTTPException(status_code=404, detail="Not found")
            if full_path:
                candidate = (dist_dir / full_path).resolve()
                if candidate.is_file() and candidate.is_relative_to(dist_dir):
                    return FileResponse(candidate)
            return FileResponse(index_file)

    return app


app = create_app()
