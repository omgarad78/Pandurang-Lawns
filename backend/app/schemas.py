"""Request and response schemas."""

import re
from datetime import date

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.constants import ENQUIRY_STATUSES, PLACEMENTS
from app.security import clean_ga_id, clean_href, clean_http_url, clean_maps_embed, clean_maps_link, digits_only


class LocalizedIn(BaseModel):
    en: str = ""
    mr: str = ""

    @field_validator("en", "mr")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()


class LoginIn(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=1, max_length=200)

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        return value.strip().lower()


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str = Field(min_length=10, max_length=200)

    @field_validator("new_password")
    @classmethod
    def _policy(cls, value: str) -> str:
        if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
            raise ValueError("Use at least 10 characters with a letter and a number.")
        return value


class MediaUpdate(BaseModel):
    title: LocalizedIn = LocalizedIn()
    alt: LocalizedIn = LocalizedIn()
    description: LocalizedIn = LocalizedIn()
    focal_x: float = 0.5
    focal_y: float = 0.5
    category_id: int | None = None
    is_published: bool = False
    placements: list[str] = []
    service_ids: list[int] = []

    @field_validator("focal_x", "focal_y")
    @classmethod
    def _focal(cls, value: float) -> float:
        if value < 0 or value > 1:
            raise ValueError("Choose a point inside the photograph.")
        return value

    @field_validator("title", "alt")
    @classmethod
    def _short(cls, value: LocalizedIn) -> LocalizedIn:
        if len(value.en) > 300 or len(value.mr) > 300:
            raise ValueError("Keep titles and descriptions under 300 characters.")
        return value

    @field_validator("placements")
    @classmethod
    def _placements(cls, value: list[str]) -> list[str]:
        unknown = [item for item in value if item not in PLACEMENTS]
        if unknown:
            raise ValueError("Choose a placement from the list.")
        return list(dict.fromkeys(value))


class ReorderIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=500)
    scope: str = "library"
    category_id: int | None = None
    placement: str | None = None
    service_id: int | None = None

    @field_validator("scope")
    @classmethod
    def _scope(cls, value: str) -> str:
        if value not in {"library", "placement", "service"}:
            raise ValueError("Unknown order.")
        return value


class BulkMediaIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=200)
    action: str

    @field_validator("action")
    @classmethod
    def _action(cls, value: str) -> str:
        if value not in {"publish", "hide", "delete"}:
            raise ValueError("Choose publish, hide, or delete.")
        return value


class CategoryIn(BaseModel):
    name: LocalizedIn
    description: LocalizedIn = LocalizedIn()
    slug: str | None = None
    is_active: bool = True

    @field_validator("slug")
    @classmethod
    def _slug(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value.strip()):
            raise ValueError("Use lowercase letters, numbers, and hyphens.")
        return value.strip()


class SectionUpdate(BaseModel):
    heading: LocalizedIn = LocalizedIn()
    body: LocalizedIn = LocalizedIn()
    cta_label: LocalizedIn = LocalizedIn()
    cta_href: str = ""
    secondary_cta_label: LocalizedIn = LocalizedIn()
    secondary_cta_href: str = ""
    is_enabled: bool = True

    @field_validator("cta_href", "secondary_cta_href")
    @classmethod
    def _href(cls, value: str) -> str:
        return clean_href(value)

    @field_validator("heading", "body", "cta_label", "secondary_cta_label")
    @classmethod
    def _lengths(cls, value: LocalizedIn) -> LocalizedIn:
        if max(len(value.en), len(value.mr)) > 4000:
            raise ValueError("This text is too long.")
        return value


class BlockUpdate(BaseModel):
    title: LocalizedIn = LocalizedIn()
    body: LocalizedIn = LocalizedIn()

    @field_validator("title", "body")
    @classmethod
    def _lengths(cls, value: LocalizedIn) -> LocalizedIn:
        if max(len(value.en), len(value.mr)) > 8000:
            raise ValueError("This text is too long.")
        return value


class VenueDetailIn(BaseModel):
    label: LocalizedIn
    value: LocalizedIn = LocalizedIn()
    is_published: bool = False


class ServiceIn(BaseModel):
    name: LocalizedIn
    slug: str | None = None
    summary: LocalizedIn = LocalizedIn()
    description: LocalizedIn = LocalizedIn()
    is_published: bool = True

    @field_validator("slug")
    @classmethod
    def _slug(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value.strip()):
            raise ValueError("Use lowercase letters, numbers, and hyphens.")
        return value.strip()


class AmenityIn(BaseModel):
    name: LocalizedIn
    description: LocalizedIn = LocalizedIn()
    is_published: bool = True


class TestimonialIn(BaseModel):
    author_name: str = Field(min_length=1, max_length=160)
    event_label: LocalizedIn = LocalizedIn()
    quote: LocalizedIn
    is_published: bool = False

    @field_validator("author_name")
    @classmethod
    def _name(cls, value: str) -> str:
        return value.strip()


class EnquiryIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    phone: str = Field(min_length=7, max_length=40)
    email: EmailStr | None = None
    event_type: str = Field(default="", max_length=160)
    event_date: date | None = None
    guest_count: int | None = Field(default=None, ge=1, le=20000)
    message: str = Field(default="", max_length=4000)
    company: str = Field(default="", max_length=200)

    @field_validator("name", "event_type", "message", "phone")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()

    @field_validator("email", mode="before")
    @classmethod
    def _blank_email(cls, value):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        return value

    @field_validator("phone")
    @classmethod
    def _phone(cls, value: str) -> str:
        count = len(digits_only(value))
        if count < 7 or count > 15:
            raise ValueError("Enter a phone number the venue can call.")
        return value

    @field_validator("event_date")
    @classmethod
    def _date(cls, value: date | None) -> date | None:
        if value and (value.year < 2000 or value.year > 2100):
            raise ValueError("Enter a date between 2000 and 2100.")
        return value


class EnquiryUpdate(BaseModel):
    status: str
    admin_notes: str = Field(default="", max_length=4000)

    @field_validator("status")
    @classmethod
    def _status(cls, value: str) -> str:
        if value not in ENQUIRY_STATUSES:
            raise ValueError("Choose a status from the list.")
        return value


class IdsIn(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=500)


class SettingsIn(BaseModel):
    site_name: str = Field(default="Pandurang Lawns", max_length=160)
    tagline: LocalizedIn = LocalizedIn()
    phone: str = ""
    whatsapp: str = ""
    email: str = ""
    address: LocalizedIn = LocalizedIn()
    hours: LocalizedIn = LocalizedIn()
    maps_url: str = ""
    maps_embed_url: str = ""
    facebook_url: str = ""
    instagram_url: str = ""
    youtube_url: str = ""
    seo_title: LocalizedIn = LocalizedIn()
    seo_description: LocalizedIn = LocalizedIn()
    ga_measurement_id: str = ""
    public_base_url: str = ""

    @field_validator("site_name", "phone", "whatsapp", "email")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()

    @field_validator("phone", "whatsapp")
    @classmethod
    def _phone(cls, value: str) -> str:
        if not value:
            return ""
        count = len(digits_only(value))
        if count < 7 or count > 15:
            raise ValueError("Enter a phone number with 7 to 15 digits.")
        return value

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        if not value:
            return ""
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("Enter a valid email address.")
        return value

    @field_validator("facebook_url", "instagram_url", "youtube_url", "public_base_url")
    @classmethod
    def _urls(cls, value: str) -> str:
        return clean_http_url(value)

    @field_validator("maps_url")
    @classmethod
    def _maps(cls, value: str) -> str:
        return clean_maps_link(value)

    @field_validator("maps_embed_url")
    @classmethod
    def _embed(cls, value: str) -> str:
        return clean_maps_embed(value)

    @field_validator("ga_measurement_id")
    @classmethod
    def _ga(cls, value: str) -> str:
        return clean_ga_id(value)

    @field_validator("seo_title", "seo_description", "tagline", "address", "hours")
    @classmethod
    def _text(cls, value: LocalizedIn) -> LocalizedIn:
        if max(len(value.en), len(value.mr)) > 2000:
            raise ValueError("This text is too long.")
        return value
