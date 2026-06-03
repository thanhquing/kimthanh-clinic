"""TASK-UI-19 Services catalog — dùng cho line items hoá đơn (TASK-UI-14)."""
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_

from backend import models, schemas
from backend.core import database, responses as R, error_codes as E
from backend.core import permissions as perms
from backend.exceptions import AppError
from backend import audit

router = APIRouter(prefix="/services", tags=["Services"])
logger = logging.getLogger(__name__)


@router.get("/", response_model=schemas.StandardResponse[List[schemas.ServiceRead]])
async def list_services(
    q: Optional[str] = Query(None, description="Search by name/description"),
    is_active: Optional[bool] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.SERVICES_VIEW)),
    db: Session = Depends(database.get_db),
):
    """List services — staff can read; billing dropdown picks `is_active=True`."""
    query = db.query(models.Service)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(models.Service.name.ilike(like), models.Service.description.ilike(like)))
    if is_active is not None:
        query = query.filter(models.Service.is_active == is_active)
    return R.ok(query.order_by(models.Service.name).all())


@router.post("/", response_model=schemas.StandardResponse[schemas.ServiceRead], status_code=201)
async def create_service(
    payload: schemas.ServiceCreate,
    current_user: models.User = Depends(perms.require_permission(perms.SERVICES_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    row = models.Service(**payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    audit.AuditLogger.log_create(db, current_user.id, "services", row.id, payload.model_dump(), request)
    return R.ok(row)


@router.put("/{service_id}", response_model=schemas.StandardResponse[schemas.ServiceRead])
async def update_service(
    service_id: int,
    payload: schemas.ServiceUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.SERVICES_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    row = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not row:
        raise AppError(E.NOT_FOUND, "Service not found")

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return R.ok(row)

    old_values = {k: getattr(row, k) for k in update_data.keys()}
    for field, value in update_data.items():
        setattr(row, field, value)
    db.commit()
    db.refresh(row)

    audit.AuditLogger.log_update(db, current_user.id, "services", row.id, old_values, update_data, request)
    return R.ok(row)


@router.delete("/{service_id}", response_model=schemas.StandardResponse[None])
async def delete_service(
    service_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.SERVICES_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Soft-delete via is_active=False (preserve historical billing references)."""
    row = db.query(models.Service).filter(models.Service.id == service_id).first()
    if not row:
        raise AppError(E.NOT_FOUND, "Service not found")
    if not row.is_active:
        return R.ok(None)
    row.is_active = False
    db.commit()
    audit.AuditLogger.log_update(
        db, current_user.id, "services", row.id, {"is_active": True}, {"is_active": False}, request
    )
    return R.ok(None)
