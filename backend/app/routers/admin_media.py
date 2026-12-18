"""Photograph library, processing, and placement."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.config import get_settings
from app.constants import PLACEMENTS
from app.database import get_db
from app.deps import AdminDep
from app.images import delete_asset_files, process_upload
from app.models import GalleryCategory, MediaAsset, MediaPlacement, Service, ServiceMedia
from app.schemas import BulkMediaIn, MediaUpdate, ReorderIn
from app.serialize import category_out, media_admin, service_out
from app.utils import ensure_category, ensure_services

router = APIRouter(prefix="/api/admin")


def _load(db: Session, asset_id: int) -> MediaAsset:
    asset = db.scalar(
        select(MediaAsset)
        .where(MediaAsset.id == asset_id)
        .options(
            selectinload(MediaAsset.placements),
            selectinload(MediaAsset.service_links),
            selectinload(MediaAsset.category),
        )
    )
    if asset is None:
        raise HTTPException(status_code=404, detail="That photograph could not be found.")
    return asset


def _sync_placements(db: Session, asset: MediaAsset, keys: list[str]) -> None:
    existing = {item.placement: item for item in list(asset.placements)}
    for key in keys:
        if key not in existing:
            current = db.scalar(select(func.max(MediaPlacement.sort_order)).where(MediaPlacement.placement == key)) or 0
            db.add(MediaPlacement(media_id=asset.id, placement=key, sort_order=int(current) + 10))
    for key, row in existing.items():
        if key not in keys:
            db.delete(row)


def _sync_services(db: Session, asset: MediaAsset, service_ids: list[int]) -> None:
    existing = {item.service_id: item for item in list(asset.service_links)}
    for service_id in service_ids:
        if service_id not in existing:
            current = db.scalar(select(func.max(ServiceMedia.sort_order)).where(ServiceMedia.service_id == service_id)) or 0
            db.add(ServiceMedia(service_id=service_id, media_id=asset.id, sort_order=int(current) + 10))
    for service_id, row in existing.items():
        if service_id not in service_ids:
            db.delete(row)


def _parse_id_list(value: str) -> list[int]:
    if not value.strip():
        return []
    try:
        return [int(part) for part in value.split(",") if part.strip()]
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Choose items from the list.") from exc


def _read_limited(upload: UploadFile) -> bytes:
    limit = get_settings().max_upload_mb * 1024 * 1024
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = upload.file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > limit:
            raise HTTPException(status_code=413, detail=f"Each photograph must be under {get_settings().max_upload_mb} MB.")
        chunks.append(chunk)
    return b"".join(chunks)


@router.get("/placements")
def placement_catalog(_user: AdminDep) -> list[dict]:
    return [{"key": key, "label": label} for key, label in PLACEMENTS.items()]


@router.get("/media")
def list_media(
    _user: AdminDep,
    db: Session = Depends(get_db),
    page: int = 1,
    page_size: int = 24,
    q: str = "",
    category_id: int | None = None,
    placement: str | None = None,
    service_id: int | None = None,
    published: str | None = None,
) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    statement = select(MediaAsset).options(
        selectinload(MediaAsset.placements),
        selectinload(MediaAsset.service_links),
        selectinload(MediaAsset.category),
    )
    if q.strip():
        like = f"%{q.strip()}%"
        statement = statement.where(
            or_(
                MediaAsset.original_filename.ilike(like),
                MediaAsset.title_en.ilike(like),
                MediaAsset.title_mr.ilike(like),
                MediaAsset.alt_en.ilike(like),
            )
        )
    if category_id is not None:
        statement = statement.where(MediaAsset.category_id == category_id)
    if published in {"true", "false"}:
        statement = statement.where(MediaAsset.is_published.is_(published == "true"))
    if placement:
        if placement not in PLACEMENTS:
            raise HTTPException(status_code=400, detail="Choose a placement from the list.")
        statement = statement.join(MediaPlacement).where(MediaPlacement.placement == placement)
        statement = statement.order_by(MediaPlacement.sort_order, MediaAsset.id)
    elif service_id is not None:
        statement = statement.join(ServiceMedia).where(ServiceMedia.service_id == service_id)
        statement = statement.order_by(ServiceMedia.sort_order, MediaAsset.id)
    else:
        statement = statement.order_by(MediaAsset.sort_order, MediaAsset.id.desc())

    count_statement = select(func.count()).select_from(statement.order_by(None).subquery())
    total = db.scalar(count_statement) or 0
    items = db.scalars(statement.offset((page - 1) * page_size).limit(page_size)).unique().all()
    categories = db.scalars(select(GalleryCategory).order_by(GalleryCategory.display_order, GalleryCategory.id)).all()
    services = db.scalars(select(Service).order_by(Service.display_order, Service.id)).all()
    return {
        "items": [media_admin(item) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "placements": [{"key": key, "label": label} for key, label in PLACEMENTS.items()],
        "categories": [category_out(item) for item in categories],
        "services": [service_out(item) for item in services],
    }


@router.post("/media/upload")
def upload_media(
    _user: AdminDep,
    db: Session = Depends(get_db),
    files: list[UploadFile] = File(...),
    category_id: str = Form(""),
    placements: str = Form(""),
    service_ids: str = Form(""),
    publish: str = Form("false"),
) -> dict:
    if not files:
        raise HTTPException(status_code=400, detail="Choose at least one photograph.")
    if len(files) > 30:
        raise HTTPException(status_code=400, detail="You can upload up to 30 photographs at once.")
    parsed_category = None
    if category_id.strip():
        try:
            parsed_category = int(category_id)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Choose a gallery category from the list.") from exc
    ensure_category(db, parsed_category)
    placement_keys = [part.strip() for part in placements.split(",") if part.strip()]
    unknown = [key for key in placement_keys if key not in PLACEMENTS]
    if unknown:
        raise HTTPException(status_code=400, detail="Choose a placement from the list.")
    linked_services = ensure_services(db, _parse_id_list(service_ids))
    publish_now = publish.strip().lower() in {"1", "true", "yes", "on"}
    processed: list[dict] = []
    created_ids: list[int] = []
    try:
        for upload in files:
            processed.append(process_upload(_read_limited(upload), upload.filename or "image"))
        minimum = db.scalar(select(func.min(MediaAsset.sort_order)))
        next_order = 0 if minimum is None else int(minimum) - 10
        for info in processed:
            asset = MediaAsset(
                original_filename=info["original_filename"],
                original_path=info["original_path"],
                mime_type=info["mime_type"],
                file_size=info["file_size"],
                width=info["width"],
                height=info["height"],
                variants=info["variants"],
                category_id=parsed_category,
                is_published=publish_now,
                sort_order=next_order,
                focal_x=0.5,
                focal_y=0.5,
            )
            next_order -= 10
            db.add(asset)
            db.flush()
            _sync_placements(db, asset, placement_keys)
            _sync_services(db, asset, [item.id for item in linked_services])
            created_ids.append(asset.id)
        db.commit()
    except HTTPException:
        db.rollback()
        for info in processed:
            _discard(info)
        raise
    except Exception as exc:
        db.rollback()
        for info in processed:
            _discard(info)
        raise HTTPException(status_code=400, detail="The photographs could not be saved.") from exc
    return {"items": [media_admin(_load(db, asset_id)) for asset_id in created_ids]}


def _discard(info: dict) -> None:
    class _Temp:
        original_path = info["original_path"]
        variants = info["variants"]

    delete_asset_files(_Temp())


@router.patch("/media/{asset_id}")
def update_media(asset_id: int, payload: MediaUpdate, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    asset = _load(db, asset_id)
    ensure_category(db, payload.category_id)
    ensure_services(db, payload.service_ids)
    asset.title_en = payload.title.en
    asset.title_mr = payload.title.mr
    asset.alt_en = payload.alt.en
    asset.alt_mr = payload.alt.mr
    asset.description_en = payload.description.en
    asset.description_mr = payload.description.mr
    asset.focal_x = payload.focal_x
    asset.focal_y = payload.focal_y
    asset.category_id = payload.category_id
    asset.is_published = payload.is_published
    _sync_placements(db, asset, payload.placements)
    _sync_services(db, asset, payload.service_ids)
    db.commit()
    return media_admin(_load(db, asset.id))


@router.delete("/media/{asset_id}")
def delete_media(asset_id: int, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    asset = _load(db, asset_id)
    delete_asset_files(asset)
    db.delete(asset)
    db.commit()
    return {"ok": True}


@router.post("/media/reorder")
def reorder_media(payload: ReorderIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    if payload.scope == "library":
        for index, asset_id in enumerate(payload.ids):
            asset = db.get(MediaAsset, asset_id)
            if asset is None:
                raise HTTPException(status_code=404, detail="That photograph could not be found.")
            asset.sort_order = (index + 1) * 10
    elif payload.scope == "placement":
        if payload.placement not in PLACEMENTS:
            raise HTTPException(status_code=400, detail="Choose a placement from the list.")
        for index, asset_id in enumerate(payload.ids):
            row = db.scalar(
                select(MediaPlacement).where(
                    MediaPlacement.media_id == asset_id,
                    MediaPlacement.placement == payload.placement,
                )
            )
            if row is None:
                raise HTTPException(status_code=400, detail="That photograph is not in this section.")
            row.sort_order = (index + 1) * 10
    else:
        if payload.service_id is None:
            raise HTTPException(status_code=400, detail="Choose an event gallery.")
        for index, asset_id in enumerate(payload.ids):
            row = db.scalar(
                select(ServiceMedia).where(
                    ServiceMedia.media_id == asset_id,
                    ServiceMedia.service_id == payload.service_id,
                )
            )
            if row is None:
                raise HTTPException(status_code=400, detail="That photograph is not in this event gallery.")
            row.sort_order = (index + 1) * 10
    db.commit()
    return {"ok": True}


@router.post("/media/bulk")
def bulk_media(payload: BulkMediaIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    assets = list(db.scalars(select(MediaAsset).where(MediaAsset.id.in_(payload.ids))).all())
    if len(assets) != len(set(payload.ids)):
        raise HTTPException(status_code=404, detail="One of the photographs could not be found.")
    if payload.action == "delete":
        for asset in assets:
            delete_asset_files(asset)
            db.delete(asset)
    else:
        for asset in assets:
            asset.is_published = payload.action == "publish"
    db.commit()
    return {"ok": True}
