"""Authenticated administrator dependency."""

from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser
from app.security import require_admin


def admin_user(request: Request, db: Session = Depends(get_db)) -> AdminUser:
    return require_admin(request, db)


AdminDep = Annotated[AdminUser, Depends(admin_user)]
