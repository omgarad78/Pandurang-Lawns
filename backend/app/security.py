"""Password hashing, sessions, and small validators."""

import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta
from urllib.parse import urlparse

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import AdminSession, AdminUser, utcnow

_hasher = PasswordHasher()
_SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def hash_token(raw: str) -> str:
    settings = get_settings()
    return hashlib.sha256(f"{settings.secret_key}:{raw}".encode()).hexdigest()


def new_session(db: Session, user: AdminUser) -> tuple[AdminSession, str]:
    settings = get_settings()
    raw = secrets.token_urlsafe(32)
    session = AdminSession(
        user_id=user.id,
        token_hash=hash_token(raw),
        csrf_token=secrets.token_urlsafe(32),
        expires_at=utcnow() + timedelta(days=settings.session_days),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session, raw


def resolve_admin(request: Request, db: Session) -> tuple[AdminUser, AdminSession] | None:
    raw = request.cookies.get("admin_session")
    if not raw:
        return None
    session = db.scalar(select(AdminSession).where(AdminSession.token_hash == hash_token(raw)))
    if session is None or session.expires_at < utcnow():
        return None
    user = db.get(AdminUser, session.user_id)
    if user is None or not user.is_active:
        return None
    return user, session


def require_admin(request: Request, db: Session) -> AdminUser:
    found = resolve_admin(request, db)
    if found is None:
        raise HTTPException(status_code=401, detail="Please sign in.")
    user, session = found
    if request.method not in _SAFE_METHODS:
        header = request.headers.get("x-csrf-token", "")
        if not header or not hmac.compare_digest(header, session.csrf_token):
            raise HTTPException(
                status_code=403,
                detail="This action could not be verified. Refresh the page and try again.",
            )
    return user


def apply_auth_cookies(response, raw_token: str, csrf_token: str) -> None:
    settings = get_settings()
    max_age = settings.session_days * 24 * 60 * 60
    common = {
        "secure": settings.cookie_secure,
        "samesite": "lax",
        "max_age": max_age,
        "path": "/",
    }
    response.set_cookie("admin_session", raw_token, httponly=True, **common)
    response.set_cookie("csrf_token", csrf_token, httponly=False, **common)


def clear_auth_cookies(response) -> None:
    response.delete_cookie("admin_session", path="/")
    response.delete_cookie("csrf_token", path="/")


def clean_http_url(value: str, *, allow_empty: bool = True) -> str:
    value = (value or "").strip()
    if not value:
        if allow_empty:
            return ""
        raise ValueError("Enter a link.")
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Enter a full link beginning with http:// or https://.")
    return value


def clean_href(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    if value.startswith("/") and not value.startswith("//"):
        if re.fullmatch(r"/[A-Za-z0-9_\-./]*", value):
            return value
        raise ValueError("Use a site path such as /contact.")
    return clean_http_url(value, allow_empty=False)


def clean_maps_link(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    parsed = urlparse(value)
    host = (parsed.netloc or "").lower()
    allowed_host = host in {"maps.app.goo.gl", "goo.gl", "maps.google.com"} or (
        host.endswith("google.com") and "/maps" in (parsed.path or "")
    )
    if parsed.scheme not in {"http", "https"} or not allowed_host:
        raise ValueError("Enter a Google Maps directions link.")
    return value


def clean_maps_embed(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    match = re.search(r"""src=["']([^"']+)["']""", value, flags=re.IGNORECASE)
    if match:
        value = match.group(1).strip()
    parsed = urlparse(value)
    host = (parsed.netloc or "").lower()
    if parsed.scheme != "https" or host not in {"www.google.com", "maps.google.com", "www.google.co.in"}:
        raise ValueError("Paste a Google Maps embed link, or the iframe code from Google Maps.")
    if "/maps" not in parsed.path and "pb=" not in (parsed.query or ""):
        raise ValueError("That link does not look like a Google Maps embed.")
    return value


def clean_ga_id(value: str) -> str:
    value = (value or "").strip()
    if not value:
        return ""
    if not re.fullmatch(r"G-[A-Z0-9]+", value):
        raise ValueError("Enter a Google Analytics measurement ID such as G-XXXXXXXX.")
    return value


def digits_only(value: str) -> str:
    return re.sub(r"\D", "", value or "")
