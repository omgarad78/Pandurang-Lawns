"""Shared placement keys and quality guidance."""

PLACEMENTS: dict[str, str] = {
    "homepage_hero": "Homepage Hero",
    "homepage_featured": "Homepage Featured Gallery",
    "venue_intro": "Venue Introduction",
    "about": "About Us",
    "logo": "Logo",
    "other": "Other Sections",
}

PLACEMENT_MIN_WIDTH: dict[str, int] = {
    "homepage_hero": 1920,
    "homepage_featured": 1600,
    "venue_intro": 1400,
    "about": 1200,
    "logo": 800,
    "other": 1000,
}

GALLERY_MIN_WIDTH = 1200

ENQUIRY_STATUSES = ("new", "contacted", "converted", "closed")
