"""Editable website content, enquiries, and settings."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import AdminDep
from app.models import Amenity, ContentBlock, Enquiry, GalleryCategory, HomepageSection, Service, Testimonial, VenueDetail
from app.schemas import (
    AmenityIn,
    BlockUpdate,
    CategoryIn,
    EnquiryUpdate,
    IdsIn,
    SectionUpdate,
    ServiceIn,
    SettingsIn,
    TestimonialIn,
    VenueDetailIn,
)
from app.serialize import amenity_out, block_out, category_out, enquiry_out, section_out, service_out, settings_out, testimonial_out, venue_out
from app.utils import apply_order, get_or_create_settings, slugify, unique_slug

router = APIRouter(prefix="/api/admin")


def _missing() -> HTTPException:
    return HTTPException(status_code=404, detail="That item could not be found.")


@router.get("/categories")
def list_categories(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(GalleryCategory).order_by(GalleryCategory.display_order, GalleryCategory.id)).all()
    return [category_out(row) for row in rows]


@router.post("/categories")
def create_category(payload: CategoryIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    if not payload.name.en:
        raise HTTPException(status_code=400, detail="Enter an English name. It is used for the gallery address.")
    slug = unique_slug(db, GalleryCategory, payload.slug or slugify(payload.name.en))
    row = GalleryCategory(
        slug=slug,
        name_en=payload.name.en,
        name_mr=payload.name.mr,
        description_en=payload.description.en,
        description_mr=payload.description.mr,
        is_active=payload.is_active,
        display_order=(db.query(GalleryCategory).count() + 1) * 10,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return category_out(row)


@router.put("/categories/{category_id}")
def update_category(category_id: int, payload: CategoryIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(GalleryCategory, category_id)
    if row is None:
        raise _missing()
    if not payload.name.en:
        raise HTTPException(status_code=400, detail="Enter an English name.")
    row.slug = unique_slug(db, GalleryCategory, payload.slug or slugify(payload.name.en), row.id)
    row.name_en = payload.name.en
    row.name_mr = payload.name.mr
    row.description_en = payload.description.en
    row.description_mr = payload.description.mr
    row.is_active = payload.is_active
    db.commit()
    return category_out(row)


@router.delete("/categories/{category_id}")
def delete_category(category_id: int, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(GalleryCategory, category_id)
    if row is None:
        raise _missing()
    for asset in list(row.assets):
        asset.category_id = None
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.post("/categories/reorder")
def reorder_categories(payload: IdsIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    apply_order(db, GalleryCategory, payload.ids)
    return {"ok": True}


@router.get("/sections")
def list_sections(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(HomepageSection).order_by(HomepageSection.display_order, HomepageSection.id)).all()
    return [section_out(row) for row in rows]


@router.put("/sections/{section_id}")
def update_section(section_id: int, payload: SectionUpdate, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(HomepageSection, section_id)
    if row is None:
        raise _missing()
    row.heading_en = payload.heading.en
    row.heading_mr = payload.heading.mr
    row.body_en = payload.body.en
    row.body_mr = payload.body.mr
    row.cta_label_en = payload.cta_label.en
    row.cta_label_mr = payload.cta_label.mr
    row.cta_href = payload.cta_href
    row.secondary_cta_label_en = payload.secondary_cta_label.en
    row.secondary_cta_label_mr = payload.secondary_cta_label.mr
    row.secondary_cta_href = payload.secondary_cta_href
    row.is_enabled = payload.is_enabled
    db.commit()
    return section_out(row)


@router.post("/sections/reorder")
def reorder_sections(payload: IdsIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    apply_order(db, HomepageSection, payload.ids)
    return {"ok": True}


@router.get("/blocks")
def list_blocks(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(ContentBlock).order_by(ContentBlock.group_name, ContentBlock.display_order)).all()
    return [block_out(row) for row in rows]


@router.put("/blocks/{key}")
def update_block(key: str, payload: BlockUpdate, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.scalar(select(ContentBlock).where(ContentBlock.key == key))
    if row is None:
        raise _missing()
    row.title_en = payload.title.en
    row.title_mr = payload.title.mr
    row.body_en = payload.body.en
    row.body_mr = payload.body.mr
    db.commit()
    return block_out(row)


@router.get("/venue-details")
def list_venue(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(VenueDetail).order_by(VenueDetail.display_order, VenueDetail.id)).all()
    return [venue_out(row) for row in rows]


@router.post("/venue-details")
def create_venue(payload: VenueDetailIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    if not payload.label.en and not payload.label.mr:
        raise HTTPException(status_code=400, detail="Enter a label for this detail.")
    row = VenueDetail(
        label_en=payload.label.en,
        label_mr=payload.label.mr,
        value_en=payload.value.en,
        value_mr=payload.value.mr,
        is_published=payload.is_published and bool(payload.value.en or payload.value.mr),
        display_order=(db.query(VenueDetail).count() + 1) * 10,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return venue_out(row)


@router.put("/venue-details/{detail_id}")
def update_venue(detail_id: int, payload: VenueDetailIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(VenueDetail, detail_id)
    if row is None:
        raise _missing()
    row.label_en = payload.label.en
    row.label_mr = payload.label.mr
    row.value_en = payload.value.en
    row.value_mr = payload.value.mr
    row.is_published = payload.is_published and bool(payload.value.en or payload.value.mr)
    db.commit()
    return venue_out(row)


@router.delete("/venue-details/{detail_id}")
def delete_venue(detail_id: int, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(VenueDetail, detail_id)
    if row is None:
        raise _missing()
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.post("/venue-details/reorder")
def reorder_venue(payload: IdsIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    apply_order(db, VenueDetail, payload.ids)
    return {"ok": True}


def _save_service(row: Service, payload: ServiceIn, db: Session) -> None:
    if not payload.name.en:
        raise HTTPException(status_code=400, detail="Enter an English name.")
    row.slug = unique_slug(db, Service, payload.slug or slugify(payload.name.en), row.id)
    row.name_en = payload.name.en
    row.name_mr = payload.name.mr
    row.summary_en = payload.summary.en
    row.summary_mr = payload.summary.mr
    row.description_en = payload.description.en
    row.description_mr = payload.description.mr
    row.is_published = payload.is_published


@router.get("/services")
def list_services(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(Service).order_by(Service.display_order, Service.id)).all()
    return [service_out(row) for row in rows]


@router.post("/services")
def create_service(payload: ServiceIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = Service(slug=unique_slug(db, Service, "draft-service"), display_order=(db.query(Service).count() + 1) * 10)
    db.add(row)
    db.flush()
    _save_service(row, payload, db)
    db.commit()
    db.refresh(row)
    return service_out(row)


@router.put("/services/{service_id}")
def update_service(service_id: int, payload: ServiceIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Service, service_id)
    if row is None:
        raise _missing()
    _save_service(row, payload, db)
    db.commit()
    return service_out(row)


@router.delete("/services/{service_id}")
def delete_service(service_id: int, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Service, service_id)
    if row is None:
        raise _missing()
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.post("/services/reorder")
def reorder_services(payload: IdsIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    apply_order(db, Service, payload.ids)
    return {"ok": True}


@router.get("/amenities")
def list_amenities(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(Amenity).order_by(Amenity.display_order, Amenity.id)).all()
    return [amenity_out(row) for row in rows]


@router.post("/amenities")
def create_amenity(payload: AmenityIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    if not payload.name.en and not payload.name.mr:
        raise HTTPException(status_code=400, detail="Enter a name.")
    row = Amenity(
        name_en=payload.name.en,
        name_mr=payload.name.mr,
        description_en=payload.description.en,
        description_mr=payload.description.mr,
        is_published=payload.is_published,
        display_order=(db.query(Amenity).count() + 1) * 10,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return amenity_out(row)


@router.put("/amenities/{amenity_id}")
def update_amenity(amenity_id: int, payload: AmenityIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Amenity, amenity_id)
    if row is None:
        raise _missing()
    row.name_en = payload.name.en
    row.name_mr = payload.name.mr
    row.description_en = payload.description.en
    row.description_mr = payload.description.mr
    row.is_published = payload.is_published
    db.commit()
    return amenity_out(row)


@router.delete("/amenities/{amenity_id}")
def delete_amenity(amenity_id: int, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Amenity, amenity_id)
    if row is None:
        raise _missing()
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.post("/amenities/reorder")
def reorder_amenities(payload: IdsIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    apply_order(db, Amenity, payload.ids)
    return {"ok": True}


@router.get("/testimonials")
def list_testimonials(_user: AdminDep, db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(Testimonial).order_by(Testimonial.display_order, Testimonial.id)).all()
    return [testimonial_out(row) for row in rows]


@router.post("/testimonials")
def create_testimonial(payload: TestimonialIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    if not payload.quote.en and not payload.quote.mr:
        raise HTTPException(status_code=400, detail="Enter the words the guest said.")
    row = Testimonial(
        author_name=payload.author_name,
        event_label_en=payload.event_label.en,
        event_label_mr=payload.event_label.mr,
        quote_en=payload.quote.en,
        quote_mr=payload.quote.mr,
        is_published=payload.is_published,
        display_order=(db.query(Testimonial).count() + 1) * 10,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return testimonial_out(row)


@router.put("/testimonials/{item_id}")
def update_testimonial(item_id: int, payload: TestimonialIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Testimonial, item_id)
    if row is None:
        raise _missing()
    row.author_name = payload.author_name
    row.event_label_en = payload.event_label.en
    row.event_label_mr = payload.event_label.mr
    row.quote_en = payload.quote.en
    row.quote_mr = payload.quote.mr
    row.is_published = payload.is_published
    db.commit()
    return testimonial_out(row)


@router.delete("/testimonials/{item_id}")
def delete_testimonial(item_id: int, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Testimonial, item_id)
    if row is None:
        raise _missing()
    db.delete(row)
    db.commit()
    return {"ok": True}


@router.get("/enquiries")
def list_enquiries(
    _user: AdminDep,
    db: Session = Depends(get_db),
    page: int = 1,
    page_size: int = 20,
    status: str | None = None,
    q: str = "",
) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    statement = select(Enquiry)
    if status:
        statement = statement.where(Enquiry.status == status)
    if q.strip():
        like = f"%{q.strip()}%"
        statement = statement.where(or_(Enquiry.name.ilike(like), Enquiry.phone.ilike(like), Enquiry.email.ilike(like)))
    total = db.scalar(select(func.count()).select_from(statement.order_by(None).subquery())) or 0
    rows = db.scalars(
        statement.order_by(Enquiry.created_at.desc(), Enquiry.id.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return {"items": [enquiry_out(row) for row in rows], "total": total, "page": page, "page_size": page_size}


@router.patch("/enquiries/{enquiry_id}")
def update_enquiry(enquiry_id: int, payload: EnquiryUpdate, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = db.get(Enquiry, enquiry_id)
    if row is None:
        raise _missing()
    row.status = payload.status
    row.admin_notes = payload.admin_notes.strip()
    db.commit()
    db.refresh(row)
    return enquiry_out(row)


@router.get("/settings")
def get_settings_route(_user: AdminDep, db: Session = Depends(get_db)) -> dict:
    return settings_out(get_or_create_settings(db))


@router.put("/settings")
def update_settings(payload: SettingsIn, _user: AdminDep, db: Session = Depends(get_db)) -> dict:
    row = get_or_create_settings(db)
    row.site_name = payload.site_name or "Pandurang Lawns"
    row.tagline_en = payload.tagline.en
    row.tagline_mr = payload.tagline.mr
    row.phone = payload.phone
    row.whatsapp = payload.whatsapp
    row.email = payload.email
    row.address_en = payload.address.en
    row.address_mr = payload.address.mr
    row.hours_en = payload.hours.en
    row.hours_mr = payload.hours.mr
    row.maps_url = payload.maps_url
    row.maps_embed_url = payload.maps_embed_url
    row.facebook_url = payload.facebook_url
    row.instagram_url = payload.instagram_url
    row.youtube_url = payload.youtube_url
    row.seo_title_en = payload.seo_title.en
    row.seo_title_mr = payload.seo_title.mr
    row.seo_description_en = payload.seo_description.en
    row.seo_description_mr = payload.seo_description.mr
    row.ga_measurement_id = payload.ga_measurement_id
    row.public_base_url = payload.public_base_url
    db.commit()
    db.refresh(row)
    return settings_out(row)
