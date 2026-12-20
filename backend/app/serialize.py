"""Serializers shared by public and admin responses."""

from app.constants import GALLERY_MIN_WIDTH, PLACEMENT_MIN_WIDTH
from app.models import (
    Amenity,
    ContentBlock,
    Enquiry,
    GalleryCategory,
    HomepageSection,
    MediaAsset,
    Service,
    Testimonial,
    VenueDetail,
    WebsiteSettings,
)


def loc(en: str | None, mr: str | None) -> dict[str, str]:
    return {"en": en or "", "mr": mr or ""}


def variant_urls(asset: MediaAsset) -> dict[str, dict]:
    output = {}
    for key, meta in (asset.variants or {}).items():
        if not isinstance(meta, dict) or "width" not in meta:
            continue
        output[key] = {
            "url": meta.get("url") or f"/api/media/{asset.id}/{key}",
            "width": meta["width"],
            "height": meta["height"],
        }
    return output


def media_public(asset: MediaAsset) -> dict:
    category = asset.category
    return {
        "id": asset.id,
        "title": loc(asset.title_en, asset.title_mr),
        "alt": loc(asset.alt_en, asset.alt_mr),
        "description": loc(asset.description_en, asset.description_mr),
        "width": asset.width,
        "height": asset.height,
        "focal_x": asset.focal_x,
        "focal_y": asset.focal_y,
        "category_slug": category.slug if category else None,
        "variants": variant_urls(asset),
    }


def quality_warnings(asset: MediaAsset, placements: list[str], category_id: int | None) -> list[str]:
    warnings: list[str] = []
    width = asset.width or 0
    for placement in placements:
        minimum = PLACEMENT_MIN_WIDTH.get(placement)
        if minimum and width < minimum:
            label = placement.replace("_", " ")
            warnings.append(
                f"{label.title()} looks sharpest at {minimum}px wide or more. This photograph is {width}px wide and will not be enlarged."
            )
    if category_id and width < GALLERY_MIN_WIDTH:
        warnings.append(
            f"Gallery photographs look sharpest at {GALLERY_MIN_WIDTH}px wide or more. This one is {width}px and will not be enlarged."
        )
    if not (asset.alt_en or "").strip():
        warnings.append("Add a short description (alt text) so guests using screen readers, and Google, know what the photograph shows.")
    return warnings


def media_admin(asset: MediaAsset) -> dict:
    placements = [item.placement for item in asset.placements]
    payload = media_public(asset)
    payload.update(
        {
            "original_filename": asset.original_filename,
            "mime_type": asset.mime_type,
            "file_size": asset.file_size,
            "is_published": asset.is_published,
            "sort_order": asset.sort_order,
            "created_at": asset.created_at.isoformat() + "Z",
            "category_id": asset.category_id,
            "placements": placements,
            "service_ids": [link.service_id for link in asset.service_links],
            "warnings": quality_warnings(asset, placements, asset.category_id),
            "native_width": asset.width,
            "native_height": asset.height,
        }
    )
    return payload


def section_out(section: HomepageSection) -> dict:
    return {
        "id": section.id,
        "key": section.key,
        "heading": loc(section.heading_en, section.heading_mr),
        "body": loc(section.body_en, section.body_mr),
        "cta_label": loc(section.cta_label_en, section.cta_label_mr),
        "cta_href": section.cta_href,
        "secondary_cta_label": loc(section.secondary_cta_label_en, section.secondary_cta_label_mr),
        "secondary_cta_href": section.secondary_cta_href,
        "is_enabled": section.is_enabled,
        "display_order": section.display_order,
    }


def block_out(block: ContentBlock) -> dict:
    return {
        "key": block.key,
        "group": block.group_name,
        "title": loc(block.title_en, block.title_mr),
        "body": loc(block.body_en, block.body_mr),
        "display_order": block.display_order,
    }


def category_out(category: GalleryCategory, count: int | None = None) -> dict:
    payload = {
        "id": category.id,
        "slug": category.slug,
        "name": loc(category.name_en, category.name_mr),
        "description": loc(category.description_en, category.description_mr),
        "is_active": category.is_active,
        "display_order": category.display_order,
    }
    if count is not None:
        payload["count"] = count
    return payload


def service_out(service: Service) -> dict:
    return {
        "id": service.id,
        "slug": service.slug,
        "name": loc(service.name_en, service.name_mr),
        "summary": loc(service.summary_en, service.summary_mr),
        "description": loc(service.description_en, service.description_mr),
        "is_published": service.is_published,
        "display_order": service.display_order,
    }


def amenity_out(amenity: Amenity) -> dict:
    return {
        "id": amenity.id,
        "name": loc(amenity.name_en, amenity.name_mr),
        "description": loc(amenity.description_en, amenity.description_mr),
        "is_published": amenity.is_published,
        "display_order": amenity.display_order,
    }


def venue_out(detail: VenueDetail) -> dict:
    return {
        "id": detail.id,
        "label": loc(detail.label_en, detail.label_mr),
        "value": loc(detail.value_en, detail.value_mr),
        "is_published": detail.is_published,
        "display_order": detail.display_order,
    }


def testimonial_out(item: Testimonial) -> dict:
    return {
        "id": item.id,
        "author_name": item.author_name,
        "event_label": loc(item.event_label_en, item.event_label_mr),
        "quote": loc(item.quote_en, item.quote_mr),
        "is_published": item.is_published,
        "display_order": item.display_order,
    }


def settings_out(row: WebsiteSettings) -> dict:
    return {
        "site_name": row.site_name,
        "tagline": loc(row.tagline_en, row.tagline_mr),
        "phone": row.phone,
        "whatsapp": row.whatsapp,
        "email": row.email,
        "address": loc(row.address_en, row.address_mr),
        "hours": loc(row.hours_en, row.hours_mr),
        "maps_url": row.maps_url,
        "maps_embed_url": row.maps_embed_url,
        "social": {
            "facebook": row.facebook_url,
            "instagram": row.instagram_url,
            "youtube": row.youtube_url,
        },
        "seo_title": loc(row.seo_title_en, row.seo_title_mr),
        "seo_description": loc(row.seo_description_en, row.seo_description_mr),
        "ga_measurement_id": row.ga_measurement_id,
        "public_base_url": row.public_base_url,
    }


def enquiry_out(item: Enquiry) -> dict:
    return {
        "id": item.id,
        "name": item.name,
        "phone": item.phone,
        "email": item.email,
        "event_type": item.event_type,
        "event_date": item.event_date.isoformat() if item.event_date else None,
        "guest_count": item.guest_count,
        "message": item.message,
        "status": item.status,
        "admin_notes": item.admin_notes,
        "created_at": item.created_at.isoformat() + "Z",
    }
