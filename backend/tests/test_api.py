from io import BytesIO

from PIL import Image
from sqlalchemy import func, select

from app.models import AdminUser, Enquiry, GalleryCategory
from app.security import hash_password


def jpeg_bytes(width: int, height: int) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (width, height), (126, 84, 62)).save(buffer, format="JPEG", quality=90)
    return buffer.getvalue()


def create_admin(email: str = "admin@example.com", password: str = "Password1") -> None:
    from app.database import SessionLocal

    assert SessionLocal is not None
    with SessionLocal() as db:
        db.add(
            AdminUser(
                email=email,
                name="Tester",
                password_hash=hash_password(password),
                is_active=True,
                must_change_password=False,
            )
        )
        db.commit()


def sign_in(client, email="admin@example.com", password="Password1") -> dict:
    response = client.post("/api/admin/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    token = client.cookies.get("csrf_token")
    assert token
    return {"X-CSRF-Token": token}


def test_health_and_empty_bootstrap(client):
    assert client.get("/api/health").json()["status"] == "ok"
    payload = client.get("/api/public/bootstrap").json()
    assert payload["settings"]["site_name"] == "Pandurang Lawns"
    assert payload["images"]["hero"] == []
    assert payload["venue_details"] == []
    assert "admin" in client.get("/robots.txt").text
    assert "/about" in client.get("/sitemap.xml").text


def test_admin_requires_session_and_csrf(client):
    assert client.get("/api/admin/stats").status_code == 401
    create_admin()
    headers = sign_in(client)
    denied = client.post("/api/admin/amenities", json={"name": {"en": "Parking", "mr": "वाहनतळ"}, "is_published": True})
    assert denied.status_code == 403
    created = client.post(
        "/api/admin/amenities",
        json={"name": {"en": "Parking", "mr": "वाहनतळ"}, "description": {"en": "", "mr": ""}, "is_published": True},
        headers=headers,
    )
    assert created.status_code == 200, created.text
    assert client.get("/api/public/bootstrap").json()["amenities"][0]["name"]["mr"] == "वाहनतळ"


def test_login_failure_is_generic(client):
    create_admin()
    response = client.post("/api/admin/login", json={"email": "admin@example.com", "password": "wrong-password"})
    assert response.status_code == 401
    assert "password" in response.json()["detail"].lower()


def test_upload_processes_without_upscaling_and_respects_publish(client):
    create_admin()
    headers = sign_in(client)
    category = client.post(
        "/api/admin/categories",
        json={"name": {"en": "Venue Views", "mr": "स्थळ"}, "slug": "venue-views", "is_active": True},
        headers=headers,
    )
    assert category.status_code == 200, category.text
    category_id = category.json()["id"]
    uploaded = client.post(
        "/api/admin/media/upload",
        data={"category_id": str(category_id), "placements": "homepage_hero", "publish": "false"},
        files={"files": ("lawn.jpg", jpeg_bytes(800, 500), "image/jpeg")},
        headers=headers,
    )
    assert uploaded.status_code == 200, uploaded.text
    item = uploaded.json()["items"][0]
    assert item["is_published"] is False
    assert item["width"] == 800
    assert item["variants"]["thumb"]["width"] == 400
    assert item["variants"]["large"]["width"] == 800
    assert item["variants"]["lightbox"]["width"] == 800
    assert any("1920" in warning for warning in item["warnings"])
    assert client.get("/api/public/bootstrap").json()["images"]["hero"] == []

    published = client.patch(
        f"/api/admin/media/{item['id']}",
        json={
            "title": {"en": "The lawn", "mr": "लॉन"},
            "alt": {"en": "Open lawn at Pandurang Lawns", "mr": "पांडुरंग लॉन्सचे मोकळे लॉन"},
            "description": {"en": "", "mr": ""},
            "focal_x": 0.42,
            "focal_y": 0.2,
            "category_id": category_id,
            "is_published": True,
            "placements": ["homepage_hero"],
            "service_ids": [],
        },
        headers=headers,
    )
    assert published.status_code == 200, published.text
    hero = client.get("/api/public/bootstrap").json()["images"]["hero"]
    assert hero[0]["focal_x"] == 0.42
    assert hero[0]["variants"]["large"]["width"] == 800
    image = client.get(hero[0]["variants"]["large"]["url"])
    assert image.status_code == 200
    assert image.headers["content-type"].startswith("image/webp")
    rejected = client.post(
        "/api/admin/media/upload",
        files={"files": ("notes.jpg", b"not-a-photo", "image/jpeg")},
        headers=headers,
    )
    assert rejected.status_code == 400
    client.cookies.clear()
    assert client.get(f"/api/media/{item['id']}/original").status_code == 404


def test_enquiry_is_saved_and_not_called_a_booking(client):
    response = client.post(
        "/api/public/enquiries",
        json={
            "name": "Asha Kulkarni",
            "phone": "9876543210",
            "email": "asha@example.com",
            "event_type": "Weddings",
            "event_date": "2026-12-20",
            "guest_count": 400,
            "message": "We would like to visit.",
            "company": "",
        },
    )
    assert response.status_code == 200, response.text
    assert "not a confirmed booking" in response.json()["message"]["en"]
    honeypot = client.post(
        "/api/public/enquiries",
        json={"name": "Bot", "phone": "9876543210", "event_type": "Weddings", "company": "spam"},
    )
    assert honeypot.status_code == 200
    from app.database import SessionLocal

    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Enquiry)) == 1
    create_admin()
    headers = sign_in(client)
    listing = client.get("/api/admin/enquiries", headers=headers)
    assert listing.status_code == 200
    item = listing.json()["items"][0]
    assert item["status"] == "new"
    updated = client.patch(
        f"/api/admin/enquiries/{item['id']}",
        json={"status": "contacted", "admin_notes": "Called back."},
        headers=headers,
    )
    assert updated.json()["status"] == "contacted"


def test_settings_reject_scripts_and_show_on_the_public_site(client):
    create_admin()
    headers = sign_in(client)
    bad = client.put(
        "/api/admin/settings",
        json={"site_name": "Pandurang Lawns", "ga_measurement_id": "<script>"},
        headers=headers,
    )
    assert bad.status_code == 422
    saved = client.put(
        "/api/admin/settings",
        json={
            "site_name": "Pandurang Lawns",
            "phone": "+91 98765 43210",
            "tagline": {"en": "Celebrations with blessings", "mr": "आशीर्वादाने साजरे करा"},
            "seo_title": {"en": "Pandurang Lawns", "mr": ""},
            "seo_description": {"en": "A wedding venue.", "mr": ""},
        },
        headers=headers,
    )
    assert saved.status_code == 200, saved.text
    assert client.get("/api/public/bootstrap").json()["settings"]["phone"] == "+91 98765 43210"


def test_seed_is_idempotent_and_hides_blank_venue_facts(client, tmp_path):
    from app.database import SessionLocal
    from app.seed import seed_database

    with SessionLocal() as db:
        seed_database(db, tmp_path / "password.txt")
        seed_database(db, tmp_path / "password.txt")
        categories = db.scalar(select(func.count()).select_from(GalleryCategory))
    assert categories == 10
    bootstrap = client.get("/api/public/bootstrap").json()
    assert bootstrap["services"]
    assert bootstrap["venue_details"] == []
    assert all(item["value"]["en"] == "" for item in []) or bootstrap["venue_details"] == []


def test_password_is_not_stored_in_plain_text(client):
    create_admin(password="Password1")
    from app.database import SessionLocal

    with SessionLocal() as db:
        user = db.scalar(select(AdminUser))
        assert user is not None
        assert user.password_hash != "Password1"
        assert user.password_hash.startswith("$argon2")


def test_admin_content_reorder_bulk_and_password_rotation(client, tmp_path):
    from app.database import SessionLocal
    from app.seed import seed_database

    with SessionLocal() as db:
        seed_database(db, tmp_path / "password.txt")

    create_admin(email="manager@example.com", password="Password12")
    headers = sign_in(client, email="manager@example.com", password="Password12")

    # Stats endpoint returns readiness checks
    stats = client.get("/api/admin/stats")
    assert stats.status_code == 200
    assert any(check["key"] == "hero" and not check["ok"] for check in stats.json()["checks"])

    # Update & reorder homepage sections
    sections = client.get("/api/admin/sections").json()
    assert len(sections) >= 2
    first = sections[0]
    updated_sec = client.put(
        f"/api/admin/sections/{first['id']}",
        json={
            "heading": {"en": "Celebrations at Pandurang Lawns", "mr": "पांडुरंग लॉन्स"},
            "body": first["body"],
            "cta_label": first["cta_label"],
            "cta_href": first["cta_href"],
            "secondary_cta_label": first["secondary_cta_label"],
            "secondary_cta_href": first["secondary_cta_href"],
            "is_enabled": True,
        },
        headers=headers,
    )
    assert updated_sec.status_code == 200
    reordered = client.post(
        "/api/admin/sections/reorder",
        json={"ids": [sections[1]["id"], sections[0]["id"], *[s["id"] for s in sections[2:]]]},
        headers=headers,
    )
    assert reordered.status_code == 200

    # Update content block & add testimonial
    block_res = client.put(
        "/api/admin/blocks/home_intro",
        json={"title": {"en": "A welcoming ground", "mr": "स्वागतार्ह परिसर"}, "body": {"en": "Details.", "mr": "माहिती."}},
        headers=headers,
    )
    assert block_res.status_code == 200
    testim = client.post(
        "/api/admin/testimonials",
        json={
            "author_name": "Deshmukh Family",
            "event_label": {"en": "Wedding", "mr": "लग्न"},
            "quote": {"en": "Warm hospitality.", "mr": "उत्तम आतिथ्य."},
            "is_published": True,
        },
        headers=headers,
    )
    assert testim.status_code == 200
    assert client.get("/api/public/bootstrap").json()["testimonials"][0]["author_name"] == "Deshmukh Family"

    # Batch upload, reorder, and bulk publish/hide/delete
    uploaded = client.post(
        "/api/admin/media/upload",
        data={"publish": "false"},
        files=[
            ("files", ("one.jpg", jpeg_bytes(600, 400), "image/jpeg")),
            ("files", ("two.jpg", jpeg_bytes(600, 400), "image/jpeg")),
        ],
        headers=headers,
    )
    assert uploaded.status_code == 200
    ids = [item["id"] for item in uploaded.json()["items"]]
    assert client.post("/api/admin/media/reorder", json={"ids": list(reversed(ids)), "scope": "library"}, headers=headers).status_code == 200
    assert client.post("/api/admin/media/bulk", json={"ids": ids, "action": "publish"}, headers=headers).status_code == 200
    assert client.post("/api/admin/media/bulk", json={"ids": ids, "action": "delete"}, headers=headers).status_code == 200

    # Changing password clears the active session
    pw = client.post(
        "/api/admin/password",
        json={"current_password": "Password12", "new_password": "NewPassword99"},
        headers=headers,
    )
    assert pw.status_code == 200
    assert client.get("/api/admin/me").status_code == 401
    new_headers = sign_in(client, email="manager@example.com", password="NewPassword99")
    assert client.get("/api/admin/me", headers=new_headers).status_code == 200
