"""Image validation and responsive variant generation.

Originals are stored unchanged. Variants are never upscaled.
"""

import logging
import re
import secrets
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse

import cloudinary
import cloudinary.uploader
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from PIL.Image import DecompressionBombError

from app.config import get_settings

Image.MAX_IMAGE_PIXELS = 80_000_000

ALLOWED_FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp", "GIF": "gif", "AVIF": "avif"}
VARIANT_MAX_WIDTH = {"thumb": 400, "medium": 1000, "large": 2000, "lightbox": 3200}
WEBP_QUALITY = {"thumb": 80, "medium": 86, "large": 90, "lightbox": 92}
_AVIF_READY: bool | None = None


def avif_supported() -> bool:
    global _AVIF_READY
    if _AVIF_READY is None:
        try:
            buf = BytesIO()
            Image.new("RGB", (8, 8), "white").save(buf, format="AVIF")
            _AVIF_READY = buf.tell() > 0
        except Exception:
            _AVIF_READY = False
    return _AVIF_READY


logger = logging.getLogger("pandurang")


def _cloudinary_enabled() -> bool:
    url = get_settings().cloudinary_url.strip()
    if not url:
        return False
    parsed = urlparse(url)
    if parsed.scheme != "cloudinary" or not parsed.hostname or not parsed.username or not parsed.password:
        logger.error("Invalid CLOUDINARY_URL format. Expected cloudinary://api_key:api_secret@cloud_name")
        return False
    cloudinary.config(
        cloud_name=parsed.hostname,
        api_key=parsed.username,
        api_secret=parsed.password,
        secure=True,
    )
    return True


def storage_root() -> Path:
    root = get_settings().storage_path
    root.mkdir(parents=True, exist_ok=True)
    return root


def safe_storage_file(relative: str) -> Path | None:
    if not relative or not re.fullmatch(r"[a-f0-9]{2}/[a-f0-9]{32}_[a-z]+\.[a-z0-9]+", relative):
        return None
    root = storage_root().resolve()
    candidate = (root / relative).resolve()
    if root not in candidate.parents and candidate != root:
        return None
    return candidate


def clean_filename(name: str) -> str:
    base = Path(name or "image").name
    base = re.sub(r"[^\w.\- ()]+", "_", base, flags=re.UNICODE)
    return (base[:180] or "image")


def _to_rgb(image: Image.Image) -> Image.Image:
    if image.mode == "RGB":
        return image
    if image.mode == "CMYK":
        return image.convert("RGB")
    if image.mode in {"RGBA", "LA"} or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        background = Image.new("RGB", rgba.size, (246, 241, 232))
        background.paste(rgba, mask=rgba.getchannel("A"))
        return background
    return image.convert("RGB")


def _scaled(master: Image.Image, max_width: int) -> Image.Image:
    if master.width <= max_width:
        return master.copy()
    height = max(1, round(master.height * max_width / master.width))
    return master.resize((max_width, height), Image.Resampling.LANCZOS)


def _save_webp(image: Image.Image, path: Path, quality: int) -> None:
    image.save(path, format="WEBP", quality=quality, method=4)


def _try_avif(image: Image.Image, path: Path, quality: int) -> bool:
    if not avif_supported():
        return False
    try:
        image.save(path, format="AVIF", quality=max(50, quality - 8))
        return path.exists() and path.stat().st_size > 0
    except Exception:
        path.unlink(missing_ok=True)
        return False


def process_upload(data: bytes, original_name: str) -> dict:
    settings = get_settings()
    limit = settings.max_upload_mb * 1024 * 1024
    if not data:
        raise HTTPException(status_code=400, detail="The file is empty.")
    if len(data) > limit:
        raise HTTPException(
            status_code=413,
            detail=f"Each photograph must be under {settings.max_upload_mb} MB.",
        )
    try:
        probe = Image.open(BytesIO(data))
        fmt = probe.format
        probe.verify()
    except DecompressionBombError as exc:
        raise HTTPException(
            status_code=400,
            detail="This image is too large to process. Please upload a photograph under 80 megapixels.",
        ) from exc
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=400, detail="This file could not be read as a photograph.") from exc

    if fmt not in ALLOWED_FORMATS:
        raise HTTPException(
            status_code=400,
            detail="Upload a JPEG, PNG, WEBP, AVIF, or GIF photograph.",
        )

    try:
        image = Image.open(BytesIO(data))
        image.load()
        if getattr(image, "is_animated", False):
            image.seek(0)
            image = image.copy()
        image = ImageOps.exif_transpose(image) or image
    except (DecompressionBombError, UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=400, detail="This file could not be read as a photograph.") from exc

    width, height = image.size
    if width < 50 or height < 50:
        raise HTTPException(status_code=400, detail="This image is too small to use on the website.")

    token = secrets.token_hex(16)
    folder = token[:2]
    extension = ALLOWED_FORMATS[fmt]
    original_rel = f"{folder}/{token}_original.{extension}"
    original_path = storage_root() / original_rel
    original_path.parent.mkdir(parents=True, exist_ok=True)
    original_path.write_bytes(data)

    master = _to_rgb(image)
    variants: dict[str, dict] = {}
    try:
        for name, max_width in VARIANT_MAX_WIDTH.items():
            sized = _scaled(master, max_width)
            rel = f"{folder}/{token}_{name}.webp"
            path = storage_root() / rel
            _save_webp(sized, path, WEBP_QUALITY[name])
            variants[name] = {
                "file": rel,
                "width": sized.width,
                "height": sized.height,
                "bytes": path.stat().st_size,
            }
            if name != "thumb" and _try_avif(sized, storage_root() / f"{folder}/{token}_{name}.avif", WEBP_QUALITY[name]):
                avif_rel = f"{folder}/{token}_{name}.avif"
                avif_path = storage_root() / avif_rel
                variants[f"{name}_avif"] = {
                    "file": avif_rel,
                    "width": sized.width,
                    "height": sized.height,
                    "bytes": avif_path.stat().st_size,
                }
            if name == "medium":
                fallback_rel = f"{folder}/{token}_fallback.jpg"
                fallback = storage_root() / fallback_rel
                sized.save(fallback, format="JPEG", quality=90, subsampling=1, optimize=True)
                variants["fallback"] = {
                    "file": fallback_rel,
                    "width": sized.width,
                    "height": sized.height,
                    "bytes": fallback.stat().st_size,
                }
    except Exception as exc:
        _delete_rel_paths([original_rel, *[item["file"] for item in variants.values()]])
        raise HTTPException(status_code=400, detail="The photograph could not be prepared for the website.") from exc

    if _cloudinary_enabled():
        try:
            for key, meta in variants.items():
                local_file = storage_root() / meta["file"]
                res = cloudinary.uploader.upload(
                    str(local_file),
                    folder="pandurang-lawns",
                    public_id=f"{token}_{key}",
                    resource_type="image",
                    overwrite=True,
                )
                meta["url"] = res["secure_url"]
                meta["public_id"] = res["public_id"]
        except Exception as exc:
            logger.exception("Cloudinary upload failed")
            for meta in variants.values():
                pid = meta.get("public_id")
                if pid:
                    try:
                        cloudinary.uploader.destroy(pid, resource_type="image")
                    except Exception:
                        pass
            _delete_rel_paths([original_rel, *[item["file"] for item in variants.values()]])
            raise HTTPException(status_code=502, detail=f"Could not upload the photograph to cloud storage: {exc}") from exc
        _delete_rel_paths([original_rel, *[item["file"] for item in variants.values()]])

    return {
        "original_filename": clean_filename(original_name),
        "original_path": original_rel,
        "mime_type": Image.MIME.get(fmt, "application/octet-stream"),
        "file_size": len(data),
        "width": width,
        "height": height,
        "variants": variants,
    }


def delete_asset_files(asset) -> None:
    paths = [asset.original_path]
    cloud_enabled = _cloudinary_enabled()
    for meta in (asset.variants or {}).values():
        if not isinstance(meta, dict):
            continue
        file_name = meta.get("file")
        if file_name:
            paths.append(file_name)
        public_id = meta.get("public_id")
        if public_id and cloud_enabled:
            try:
                cloudinary.uploader.destroy(public_id, resource_type="image")
            except Exception:
                pass
    _delete_rel_paths(paths)


def _delete_rel_paths(paths: list[str]) -> None:
    for relative in paths:
        target = safe_storage_file(relative) if re.fullmatch(r"[a-f0-9]{2}/[a-f0-9]{32}_[a-z]+\.[a-z0-9]+", relative or "") else None
        if target and target.exists():
            target.unlink()
