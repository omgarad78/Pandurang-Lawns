"""Small shared helpers."""

import re

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import GalleryCategory, Service, WebsiteSettings


def slugify(value: str) -> str:
    text = value.lower().strip()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "item"


def unique_slug(db: Session, model, slug: str, current_id: int | None = None) -> str:
    base = slug or "item"
    candidate = base
    number = 2
    while True:
        existing = db.scalar(select(model).where(model.slug == candidate))
        if existing is None or existing.id == current_id:
            return candidate
        candidate = f"{base}-{number}"
        number += 1


def get_or_create_settings(db: Session) -> WebsiteSettings:
    row = db.get(WebsiteSettings, 1)
    if row is None:
        row = WebsiteSettings(id=1, site_name="Pandurang Lawns")
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def apply_order(db: Session, model, ids: list[int]) -> None:
    for index, item_id in enumerate(ids):
        row = db.get(model, item_id)
        if row is None:
            raise HTTPException(status_code=404, detail="One of the items could not be found.")
        row.display_order = (index + 1) * 10
    db.commit()


def ensure_category(db: Session, category_id: int | None) -> GalleryCategory | None:
    if category_id is None:
        return None
    category = db.get(GalleryCategory, category_id)
    if category is None:
        raise HTTPException(status_code=400, detail="Choose a gallery category from the list.")
    return category


def ensure_services(db: Session, service_ids: list[int]) -> list[Service]:
    if not service_ids:
        return []
    rows = list(db.scalars(select(Service).where(Service.id.in_(service_ids))))
    found = {row.id for row in rows}
    if found != set(service_ids):
        raise HTTPException(status_code=400, detail="Choose event galleries from the list.")
    return rows
