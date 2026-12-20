"""Insert starter content. Existing edits are left alone on later runs.

Venue facts that were not provided — address, phone, capacity, photographs —
are intentionally left blank. Nothing here is presented as a customer review.
"""

import os
import secrets
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import BACKEND_ROOT, get_settings
from app import database
from app.models import (
    AdminUser,
    Amenity,
    ContentBlock,
    GalleryCategory,
    HomepageSection,
    Service,
    VenueDetail,
    WebsiteSettings,
)
from app.security import hash_password

ADMIN_EMAIL = "admin@panduranglawns.local"


def _upsert(db: Session, model, identity: dict, values: dict):
    row = db.scalar(select(model).filter_by(**identity))
    if row is None:
        row = model(**identity, **values)
        db.add(row)
    return row


def seed_database(db: Session, password_file=None) -> str | None:
    created_password = None
    env_password = os.getenv("ADMIN_INITIAL_PASSWORD", "").strip()
    existing_admin = db.scalar(select(AdminUser).where(AdminUser.email == ADMIN_EMAIL))
    if existing_admin is None:
        created_password = env_password or secrets.token_urlsafe(12)
        db.add(
            AdminUser(
                email=ADMIN_EMAIL,
                name="Venue administrator",
                password_hash=hash_password(created_password),
                is_active=True,
                must_change_password=True,
            )
        )
        if password_file is not None and not env_password:
            password_file.write_text(
                f"Email: {ADMIN_EMAIL}\nPassword: {created_password}\n",
                encoding="utf-8",
            )
    elif env_password and existing_admin.must_change_password:
        existing_admin.password_hash = hash_password(env_password)

    settings = db.get(WebsiteSettings, 1)
    if settings is None:
        db.add(
            WebsiteSettings(
                id=1,
                site_name="Pandurang Lawns",
                tagline_en="Celebrations with blessings",
                tagline_mr="आशीर्वादाने साजरे करा",
                seo_title_en="Pandurang Lawns | Wedding & Event Venue",
                seo_title_mr="पांडुरंग लॉन्स | लग्न आणि कार्यक्रम स्थळ",
                seo_description_en=(
                    "Pandurang Lawns is a mangal karyalay for weddings, engagements, "
                    "receptions, and family gatherings, named in devotion to Lord Pandurang and Rukmini."
                ),
                seo_description_mr=(
                    "पांडुरंग लॉन्स हे लग्न, साखरपुडा, रिसेप्शन आणि कौटुंबिक कार्यक्रमांसाठी मंगल कार्यालय आहे. "
                    "हे नाव भगवान पांडुरंग आणि रुक्मिणी यांच्या भक्तीतून आले आहे."
                ),
                public_base_url=get_settings().public_base_url,
            )
        )

    sections = [
        ("hero", 10, "Where a celebration is also a blessing", "जेथे समारंभ हा आशीर्वादही असतो",
         "A mangal karyalay named for Lord Pandurang and Rukmini.",
         "भगवान पांडुरंग आणि रुक्मिणी यांच्या नावाने ओळखले जाणारे मंगल कार्यालय.",
         "Explore our venue", "आमचे स्थळ पहा", "/venue", "Enquire now", "चौकशी करा", "/contact"),
        ("introduction", 20, "The lawn", "लॉन", "", "", "Our story", "आमची कथा", "/about", "", "", ""),
        ("why", 30, "Why families gather here", "कुटुंबे येथे का जमतात", "", "", "", "", "", "", "", ""),
        ("amenities", 40, "Facilities", "सुविधा", "", "", "", "", "", "", "", ""),
        ("gallery", 50, "From the celebrations", "समारंभांमधून", "", "", "View the gallery", "चित्रदालन पहा", "/gallery", "", "", ""),
        ("services", 60, "Occasions we host", "आम्ही ज्या प्रसंगी जागा देतो", "", "", "All occasions", "सर्व प्रसंग", "/events", "", "", ""),
        ("testimonials", 70, "Words from families", "कुटुंबांचे शब्द", "", "", "", "", "", "", "", ""),
        ("visit", 80, "Plan a visit", "भेट ठरवा",
         "Tell us about the occasion. An enquiry is a conversation, not a confirmed booking.",
         "प्रसंगाबद्दल सांगा. चौकशी म्हणजे संवाद — ती पुष्टी झालेली बुकिंग नाही.",
         "Send an enquiry", "चौकशी पाठवा", "/contact", "", "", ""),
    ]
    for key, order, hen, hmr, ben, bmr, c1e, c1m, href, c2e, c2m, href2 in sections:
        _upsert(
            db,
            HomepageSection,
            {"key": key},
            {
                "display_order": order,
                "heading_en": hen,
                "heading_mr": hmr,
                "body_en": ben,
                "body_mr": bmr,
                "cta_label_en": c1e,
                "cta_label_mr": c1m,
                "cta_href": href,
                "secondary_cta_label_en": c2e,
                "secondary_cta_label_mr": c2m,
                "secondary_cta_href": href2,
                "is_enabled": True,
            },
        )

    blocks = [
        ("home_intro", "home", 10, "A lawn for vows, gatherings, and being together.",
         "मंगलकार्य, परिवार आणि एकत्र येण्याचा आनंद.",
         "Pandurang Lawns is a mangal karyalay for weddings and the gatherings that surround them. Families come here for the rituals, the meal, and the evening that follows — hosted in a setting meant to feel composed, welcoming, and unhurried.",
         "पांडुरंग लॉन्स हे लग्नसोहळे आणि त्याभोवतीच्या एकत्र येण्यासाठी मंगल कार्यालय आहे. कुटुंबे येथे विधी, जेवण आणि त्यानंतरच्या संध्याकाळसाठी येतात — शांत, स्वागतार्ह आणि घाई नसलेल्या वातावरणात."),
        ("why_1", "home", 20, "Made for ceremonies", "विधींसाठी",
         "From the wedding day to the haldi, mehendi, engagement, and reception, the lawn is arranged around how a celebration actually unfolds.",
         "लग्नदिवसापासून हळद, मेहंदी, साखरपुडा आणि रिसेप्शनपर्यंत, समारंभ जसा घडतो तसा येथील परिसर त्याच्या सोबत राहतो."),
        ("why_2", "home", 30, "Yours to shape", "तुमच्या पद्धतीने",
         "Décor, catering, and the order of events stay with you and your family. The venue provides the ground; the occasion remains personal.",
         "सजावट, जेवण आणि कार्यक्रमाचा क्रम तुमच्या कुटुंबाकडे राहतो. लॉन जागा देते; समारंभ तुमचाच असतो."),
        ("why_3", "home", 40, "Held in a name", "एका नावात",
         "Pandurang Lawns is named for Lord Vitthal and Rukmini. The devotion is quiet — present in the name, not performed as decoration.",
         "पांडुरंग लॉन्स हे नाव विठ्ठल आणि रुक्मिणी यांच्या नावाने आहे. ही भक्ती शांत आहे — नावात आहे, देखाव्यासाठी नाही."),
        ("about_story", "about", 10, "The story", "कथा",
         "Pandurang Lawns was named so that a wedding ground would also carry a remembrance. In Maharashtra, Lord Pandurang — Vitthal of Pandharpur — is the deity of devotion, and Rukmini is beside him. The lawn takes that pairing as its blessing.",
         "पांडुरंग लॉन्स हे नाव अशा इराद्याने ठेवले आहे की लग्नाची जागा एका स्मरणालाही जागा देईल. महाराष्ट्रात पांडुरंग — पंढरपूरचे विठ्ठल — ही भक्तीची देवता, आणि रुक्मिणी त्यांच्या सोबत. या जोडीला लॉन आपला आशीर्वाद मानतो."),
        ("about_vision", "about", 20, "Vision", "दृष्टी",
         "To be a venue families trust with a wedding day — calm in its spaces, clear in its arrangements, and respectful of the rituals each family brings.",
         "कुटुंबे ज्या जागेवर लग्नदिवस सोपवतील असे मंगल कार्यालय होणे — जागा शांत, व्यवस्था स्पष्ट, आणि प्रत्येक घराचे विधी सन्मानाने जपणारे."),
        ("about_values", "about", 30, "Values", "मूल्ये",
         "Hospitality without show. Clarity about what the venue offers. Care for the people who are celebrating, and for the traditions they are keeping.",
         "दिखाव्याशिवाय आतिथ्य. जे उपलब्ध आहे ते स्पष्टपणे सांगणे. समारंभ करणाऱ्या माणसांची आणि त्यांच्या परंपरांची काळजी."),
        ("about_connection", "about", 40, "Vitthal and Rukmini", "विठ्ठल आणि रुक्मिणी",
         "The mark of Pandurang Lawns shows Vitthal and Rukmini together beneath a ceremonial arch. It is a reminder that the venue’s name is an invocation: may the celebration be steady, and the day be blessed.",
         "पांडुरंग लॉन्सच्या चिन्हात विठ्ठल आणि रुक्मिणी एका मंगल कमानीखाली आहेत. हे स्मरण आहे की या जागेचे नाव एक आवाहन आहे: समारंभ स्थिर राहो, आणि दिवस आशीर्वादित राहो."),
        ("venue_intro", "venue", 10, "The venue", "स्थळ",
         "Pandurang Lawns hosts weddings and other gatherings across its lawn and indoor spaces. Specifications below are published only after the venue enters them.",
         "पांडुरंग लॉन्स लग्नसोहळे आणि इतर एकत्र येण्याचे कार्यक्रम लॉन आणि आतील जागेत आयोजित करते. खालील माहिती कार्यालयाने नोंदवल्यानंतरच येथे दिसते."),
    ]
    for key, group, order, ten, tmr, ben, bmr in blocks:
        _upsert(
            db,
            ContentBlock,
            {"key": key},
            {"group_name": group, "display_order": order, "title_en": ten, "title_mr": tmr, "body_en": ben, "body_mr": bmr},
        )

    categories = [
        ("wedding-decorations", "Wedding Decorations", "लग्नसजावट"),
        ("wedding-ceremonies", "Wedding Ceremonies", "लग्नविधी"),
        ("stage-decorations", "Stage Decorations", "स्टेज सजावट"),
        ("engagement", "Engagement", "साखरपुडा"),
        ("reception", "Reception", "रिसेप्शन"),
        ("birthday-celebrations", "Birthday Celebrations", "वाढदिवस"),
        ("haldi", "Haldi", "हळद"),
        ("mehendi", "Mehendi", "मेहंदी"),
        ("venue-views", "Venue Views", "स्थळ"),
        ("food-catering", "Food & Catering", "जेवण"),
    ]
    for index, (slug, en, mr) in enumerate(categories, start=1):
        _upsert(db, GalleryCategory, {"slug": slug}, {"name_en": en, "name_mr": mr, "display_order": index * 10, "is_active": True})

    services = [
        ("weddings", "Weddings", "लग्न", "The wedding day itself — ceremonies, both families, and the celebration that follows.",
         "लग्नदिवस — विधी, दोन्ही कुटुंबे, आणि त्यानंतरचा समारंभ."),
        ("engagements", "Engagements", "साखरपुडा", "An engagement held with room for both families.",
         "दोन्ही कुटुंबांना जागा असलेला साखरपुडा."),
        ("receptions", "Receptions", "रिसेप्शन", "An evening reception for families who wish to host their guests at the lawn.",
         "पाहुण्यांना लॉनवर घेण्यासाठी संध्याकाळचा रिसेप्शन."),
        ("birthdays", "Birthday Parties", "वाढदिवस", "Birthday gatherings for families who want a lawn as well as a hall.",
         "लॉन आणि हॉल दोन्ही हवे असलेल्या कुटुंबांसाठी वाढदिवस."),
        ("anniversaries", "Anniversary Celebrations", "वाढदिवस समारंभ", "Anniversary celebrations with the people who have kept the years.",
         "वर्षे जपलेल्या माणसांसोबत वाढदिवसाचा समारंभ."),
        ("family-functions", "Family Functions", "कौटुंबिक कार्यक्रम", "Naming ceremonies and other household occasions.",
         "बारसे आणि इतर घरगुती प्रसंग."),
    ]
    for index, (slug, en, mr, summary_en, summary_mr) in enumerate(services, start=1):
        _upsert(
            db,
            Service,
            {"slug": slug},
            {
                "name_en": en,
                "name_mr": mr,
                "summary_en": summary_en,
                "summary_mr": summary_mr,
                "description_en": summary_en,
                "description_mr": summary_mr,
                "is_published": True,
                "display_order": index * 10,
            },
        )

    details = [
        ("Lawn area", "लॉनचे क्षेत्र"),
        ("Indoor hall", "आतील हॉल"),
        ("Guest capacity", "पाहुण्यांची क्षमता"),
        ("Parking", "वाहनतळ"),
        ("Catering", "जेवण व्यवस्था"),
        ("Decoration", "सजावट"),
        ("Accommodation", "निवास"),
    ]
    for index, (en, mr) in enumerate(details, start=1):
        _upsert(
            db,
            VenueDetail,
            {"label_en": en},
            {"label_mr": mr, "value_en": "", "value_mr": "", "is_published": False, "display_order": index * 10},
        )

    if db.scalar(select(Amenity.id)) is None:
        pass

    db.commit()
    return created_password


def main() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    settings = get_settings()
    database.init_engine(settings.database_url)
    if database.SessionLocal is None:
        raise SystemExit("Database could not be opened.")
    password_path = BACKEND_ROOT / ".admin_initial_password"
    with database.SessionLocal() as db:
        from sqlalchemy import inspect

        if not inspect(db.get_bind()).has_table("admin_users"):
            raise SystemExit("Database is not migrated. Start the API once, or run: alembic upgrade head")
        created = seed_database(db, password_path)
    if created:
        print(f"Administrator created: {ADMIN_EMAIL}")
        print(f"Password saved to {password_path}")
        print("Change this password after the first sign-in.")
    else:
        print("Seed complete. Existing administrator and edited content were left as they are.")


if __name__ == "__main__":
    main()
