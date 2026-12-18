"""Admin sign-in and dashboard."""

import hmac

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import AdminDep
from app.limiter import limiter
from app.models import AdminSession, AdminUser, Enquiry, HomepageSection, MediaAsset, MediaPlacement
from app.schemas import LoginIn, PasswordChange
from app.security import (
    apply_auth_cookies,
    clear_auth_cookies,
    hash_password,
    new_session,
    resolve_admin,
    verify_password,
)
from app.serialize import enquiry_out
from app.utils import get_or_create_settings

router = APIRouter(prefix="/api/admin")


@router.post("/login")
@limiter.limit("5/minute")
def login(request: Request, payload: LoginIn, response: Response, db: Session = Depends(get_db)) -> dict:
    user = db.scalar(select(AdminUser).where(AdminUser.email == payload.email))
    valid = user is not None and user.is_active and verify_password(user.password_hash, payload.password)
    if not valid:
        raise HTTPException(status_code=401, detail="The email or password is not correct.")
    session, raw = new_session(db, user)
    apply_auth_cookies(response, raw, session.csrf_token)
    return {"email": user.email, "name": user.name, "must_change_password": user.must_change_password}


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    found = resolve_admin(request, db)
    if found is not None:
        _user, session = found
        header = request.headers.get("x-csrf-token", "")
        if header and hmac.compare_digest(header, session.csrf_token):
            db.execute(delete(AdminSession).where(AdminSession.id == session.id))
            db.commit()
    clear_auth_cookies(response)
    return {"ok": True}


@router.get("/me")
def me(user: AdminDep) -> dict:
    return {"email": user.email, "name": user.name, "must_change_password": user.must_change_password}


@router.post("/password")
def change_password(payload: PasswordChange, response: Response, user: AdminDep, db: Session = Depends(get_db)) -> dict:
    if not verify_password(user.password_hash, payload.current_password):
        raise HTTPException(status_code=400, detail="The current password is not correct.")
    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    db.execute(delete(AdminSession).where(AdminSession.user_id == user.id))
    db.commit()
    clear_auth_cookies(response)
    return {"ok": True}


@router.get("/stats")
def stats(_user: AdminDep, db: Session = Depends(get_db)) -> dict:
    settings = get_or_create_settings(db)
    enquiries_total = db.scalar(select(func.count()).select_from(Enquiry)) or 0
    enquiries_new = db.scalar(select(func.count()).select_from(Enquiry).where(Enquiry.status == "new")) or 0
    images_total = db.scalar(select(func.count()).select_from(MediaAsset)) or 0
    images_published = db.scalar(select(func.count()).select_from(MediaAsset).where(MediaAsset.is_published.is_(True))) or 0
    sections_total = db.scalar(select(func.count()).select_from(HomepageSection)) or 0
    sections_enabled = db.scalar(
        select(func.count()).select_from(HomepageSection).where(HomepageSection.is_enabled.is_(True))
    ) or 0
    hero_published = db.scalar(
        select(func.count())
        .select_from(MediaPlacement)
        .join(MediaAsset, MediaPlacement.media_id == MediaAsset.id)
        .where(MediaPlacement.placement == "homepage_hero", MediaAsset.is_published.is_(True))
    ) or 0
    gallery_published = db.scalar(
        select(func.count()).select_from(MediaAsset).where(
            MediaAsset.is_published.is_(True), MediaAsset.category_id.is_not(None)
        )
    ) or 0
    recent = db.scalars(select(Enquiry).order_by(Enquiry.created_at.desc(), Enquiry.id.desc()).limit(5)).all()
    checks = [
        {"key": "hero", "label": "Homepage hero photograph", "ok": hero_published > 0},
        {"key": "gallery", "label": "A published gallery photograph", "ok": gallery_published > 0},
        {"key": "phone", "label": "Phone number", "ok": bool(settings.phone.strip())},
        {"key": "whatsapp", "label": "WhatsApp number", "ok": bool(settings.whatsapp.strip())},
        {"key": "address", "label": "Address", "ok": bool(settings.address_en.strip() or settings.address_mr.strip())},
        {"key": "maps", "label": "Google Maps link", "ok": bool(settings.maps_url.strip() or settings.maps_embed_url.strip())},
        {"key": "seo", "label": "Search description", "ok": bool(settings.seo_description_en.strip())},
    ]
    return {
        "enquiries_total": enquiries_total,
        "enquiries_new": enquiries_new,
        "images_total": images_total,
        "images_published": images_published,
        "images_hidden": images_total - images_published,
        "sections_total": sections_total,
        "sections_enabled": sections_enabled,
        "checks": checks,
        "recent_enquiries": [enquiry_out(item) for item in recent],
        "must_change_password": _user.must_change_password,
    }
