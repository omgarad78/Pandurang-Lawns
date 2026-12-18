"""Request rate limiting."""

import os

from dotenv import load_dotenv
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config import BACKEND_ROOT

load_dotenv(BACKEND_ROOT / ".env")

limiter = Limiter(
    key_func=get_remote_address,
    enabled=os.getenv("RATE_LIMIT_ENABLED", "true").lower() not in {"0", "false", "no"},
)
