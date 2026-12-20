"""Public website API."""

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse, RedirectResponse, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.images import safe_storage_file
from app.limiter import limiter
from app.models import (
    Amenity,
    ContentBlock,
    Enquiry,
    GalleryCategory,
    HomepageSection,
    MediaAsset,
    MediaPlacement,
    Service,
    ServiceMedia,
    Testimonial,
    VenueDetail,
)
from app.schemas import EnquiryIn
from app.security import resolve_admin
from app.serialize import (
    amenity_out,
    block_out,
    category_out,
    media_public,
    section_out,
    service_out,
    settings_out,
    testimonial_out,
    venue_out,
)
from app.utils import get_or_create_settings

router = APIRouter(prefix="/api")

RECEIVED = {
    "en": "Your enquiry has been received. This is not a confirmed booking. Pandurang Lawns will contact you.",
    "mr": "तुमची चौकशी आम्हाला मिळाली. ही पुष्टी झालेली बुकिंग नाही. पांडुरंग लॉन्स तुमच्याशी संपर्क करेल.",
}


def _asset_query():
    return select(MediaAsset).options(
        selectinload(MediaAsset.category),
        selectinload(MediaAsset.placements),
    )


def _published_placement(db: Session, placement: str) -> list[MediaAsset]:
    statement = (
        _asset_query()
        .join(MediaPlacement)
        .where(MediaPlacement.placement == placement, MediaAsset.is_published.is_(True))
        .order_by(MediaPlacement.sort_order, MediaAsset.id)
    )
    return list(db.scalars(statement).unique())


@router.get("/health")
def health(db: Session = Depends(get_db)) -> dict:
    db.execute(select(func.count()).select_from(HomepageSection))
    return {"status": "ok"}


@router.get("/public/bootstrap")
def bootstrap(db: Session = Depends(get_db)) -> dict:
    settings = get_or_create_settings(db)
    sections = db.scalars(select(HomepageSection).order_by(HomepageSection.display_order, HomepageSection.id)).all()
    blocks = db.scalars(select(ContentBlock).order_by(ContentBlock.display_order, ContentBlock.id)).all()
    services = db.scalars(
        select(Service).where(Service.is_published.is_(True)).order_by(Service.display_order, Service.id)
    ).all()
    amenities = db.scalars(
        select(Amenity).where(Amenity.is_published.is_(True)).order_by(Amenity.display_order, Amenity.id)
    ).all()
    details = db.scalars(select(VenueDetail).order_by(VenueDetail.display_order, VenueDetail.id)).all()
    visible_details = [
        venue_out(item)
        for item in details
        if item.is_published and ((item.value_en or "").strip() or (item.value_mr or "").strip())
    ]
    testimonials = db.scalars(
        select(Testimonial).where(Testimonial.is_published.is_(True)).order_by(Testimonial.display_order, Testimonial.id)
    ).all()
    featured = _published_placement(db, "homepage_featured")
    if not featured:
        featured = list(
            db.scalars(
                _asset_query()
                .where(MediaAsset.is_published.is_(True), MediaAsset.category_id.is_not(None))
                .order_by(MediaAsset.sort_order, MediaAsset.id)
                .limit(8)
            ).unique()
        )
    logos = _published_placement(db, "logo")
    return {
        "settings": settings_out(settings),
        "sections": [section_out(item) for item in sections if item.is_enabled],
        "blocks": {item.key: block_out(item) for item in blocks},
        "services": [service_out(item) for item in services],
        "amenities": [amenity_out(item) for item in amenities],
        "venue_details": visible_details,
        "testimonials": [testimonial_out(item) for item in testimonials],
        "images": {
            "hero": [media_public(item) for item in _published_placement(db, "homepage_hero")],
            "featured": [media_public(item) for item in featured],
            "venue": [media_public(item) for item in _published_placement(db, "venue_intro")],
            "about": [media_public(item) for item in _published_placement(db, "about")],
            "logo": media_public(logos[0]) if logos else None,
        },
    }


@router.get("/public/gallery")
def gallery(
    category: str | None = None,
    page: int = 1,
    page_size: int = 48,
    db: Session = Depends(get_db),
) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    filters = [MediaAsset.is_published.is_(True), MediaAsset.category_id.is_not(None), GalleryCategory.is_active.is_(True)]
    if category:
        filters.append(GalleryCategory.slug == category)
    total = db.scalar(
        select(func.count())
        .select_from(MediaAsset)
        .join(GalleryCategory, MediaAsset.category_id == GalleryCategory.id)
        .where(*filters)
    )
    if category and total == 0:
        exists = db.scalar(
            select(GalleryCategory.id).where(GalleryCategory.slug == category, GalleryCategory.is_active.is_(True))
        )
        if exists is None:
            raise HTTPException(status_code=404, detail="That gallery could not be found.")
    items = db.scalars(
        select(MediaAsset)
        .join(GalleryCategory, MediaAsset.category_id == GalleryCategory.id)
        .where(*filters)
        .options(selectinload(MediaAsset.category))
        .order_by(MediaAsset.sort_order, MediaAsset.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    counted = db.execute(
        select(GalleryCategory, func.count(MediaAsset.id))
        .join(MediaAsset, MediaAsset.category_id == GalleryCategory.id)
        .where(GalleryCategory.is_active.is_(True), MediaAsset.is_published.is_(True))
        .group_by(GalleryCategory.id)
        .order_by(GalleryCategory.display_order, GalleryCategory.id)
    ).all()
    return {
        "items": [media_public(item) for item in items],
        "total": total or 0,
        "page": page,
        "page_size": page_size,
        "categories": [category_out(row[0], row[1]) for row in counted],
    }


@router.get("/public/services/{slug}")
def service_detail(slug: str, db: Session = Depends(get_db)) -> dict:
    service = db.scalar(select(Service).where(Service.slug == slug, Service.is_published.is_(True)))
    if service is None:
        raise HTTPException(status_code=404, detail="That occasion could not be found.")
    links = db.scalars(
        select(ServiceMedia)
        .join(MediaAsset, ServiceMedia.media_id == MediaAsset.id)
        .where(ServiceMedia.service_id == service.id, MediaAsset.is_published.is_(True))
        .options(selectinload(ServiceMedia.asset).selectinload(MediaAsset.category))
        .order_by(ServiceMedia.sort_order, ServiceMedia.id)
    ).all()
    return {"service": service_out(service), "images": [media_public(link.asset) for link in links]}


@router.post("/public/enquiries")
@limiter.limit("8/minute")
def create_enquiry(request: Request, payload: EnquiryIn, db: Session = Depends(get_db)) -> dict:
    if payload.company.strip():
        return {"ok": True, "message": RECEIVED}
    db.add(
        Enquiry(
            name=payload.name,
            phone=payload.phone,
            email=str(payload.email) if payload.email else None,
            event_type=payload.event_type,
            event_date=payload.event_date,
            guest_count=payload.guest_count,
            message=payload.message,
            status="new",
        )
    )
    db.commit()
    return {"ok": True, "message": RECEIVED}


@router.get("/media/{asset_id}/{variant}")
def serve_media(asset_id: int, variant: str, request: Request, db: Session = Depends(get_db)):
    asset = db.get(MediaAsset, asset_id)
    if asset is None:
        raise HTTPException(status_code=404, detail="Photograph not found.")
    admin = resolve_admin(request, db)
    if not asset.is_published and admin is None:
        raise HTTPException(status_code=404, detail="Photograph not found.")
    if variant == "original":
        if admin is None:
            raise HTTPException(status_code=404, detail="Photograph not found.")
        path = safe_storage_file(asset.original_path)
    else:
        meta = (asset.variants or {}).get(variant)
        if not isinstance(meta, dict):
            raise HTTPException(status_code=404, detail="Photograph not found.")
        if meta.get("url"):
            return RedirectResponse(url=meta["url"], status_code=302)
        path = safe_storage_file(str(meta.get("file", "")))
    if path is None or not path.exists():
        raise HTTPException(status_code=404, detail="Photograph not found.")
    stat = path.stat()
    etag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
    headers = {"ETag": etag, "Cache-Control": "public, max-age=2592000" if asset.is_published else "private, no-store"}
    if request.headers.get("if-none-match") == etag and asset.is_published:
        return Response(status_code=304, headers=headers)
    media_types = {
        ".webp": "image/webp",
        ".avif": "image/avif",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
    }
    return FileResponse(path, media_type=media_types.get(path.suffix.lower(), "application/octet-stream"), headers=headers)
