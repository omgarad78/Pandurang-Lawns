"""Sitemap and robots."""

from fastapi import APIRouter, Depends
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import Service
from app.utils import get_or_create_settings

router = APIRouter()


def _base(db: Session) -> str:
    row = get_or_create_settings(db)
    configured = (row.public_base_url or get_settings().public_base_url).rstrip("/")
    return configured


@router.get("/robots.txt", response_class=PlainTextResponse)
def robots(db: Session = Depends(get_db)) -> str:
    base = _base(db)
    return "\n".join(
        [
            "User-agent: *",
            "Allow: /",
            "Disallow: /admin",
            f"Sitemap: {base}/sitemap.xml",
            "",
        ]
    )


@router.get("/sitemap.xml")
def sitemap(db: Session = Depends(get_db)):
    base = _base(db)
    paths = ["/", "/about", "/venue", "/gallery", "/events", "/contact"]
    services = db.scalars(select(Service.slug).where(Service.is_published.is_(True)).order_by(Service.display_order)).all()
    paths.extend(f"/events/{slug}" for slug in services)
    urls = "\n".join(f"  <url><loc>{base}{path}</loc></url>" for path in paths)
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n'
    return PlainTextResponse(xml, media_type="application/xml")
