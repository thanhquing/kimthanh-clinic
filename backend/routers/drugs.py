"""Drugs catalog router — autocomplete + CRUD for consultation prescriptions (TASK-UI-08)."""
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_

from backend import models, schemas
from backend.core import database
from backend.core import permissions as perms
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend import audit

router = APIRouter(prefix="/drugs", tags=["Drugs"])
logger = logging.getLogger(__name__)


@router.get("/", response_model=schemas.StandardResponse[List[schemas.Drug]])
async def list_drugs(
    q: Optional[str] = Query(None, max_length=100, description="Tìm theo tên hoặc generic_name"),
    skip: int = 0,
    limit: int = 50,
    current_user: models.User = Depends(perms.require_permission(perms.DRUGS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Return active drugs, optionally filtered by ``q`` (matches name or generic_name)."""
    query = db.query(models.Drug).filter(models.Drug.is_active == True)
    if q:
        needle = f"%{q.strip()}%"
        query = query.filter(
            or_(models.Drug.name.ilike(needle), models.Drug.generic_name.ilike(needle))
        )
    rows = query.order_by(models.Drug.name).offset(skip).limit(limit).all()
    return R.ok(rows)


@router.post("/", response_model=schemas.StandardResponse[schemas.Drug], status_code=201)
async def create_drug(
    payload: schemas.DrugCreate,
    current_user: models.User = Depends(perms.require_permission(perms.DRUGS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a drug entry (admin only)."""
    existing = db.query(models.Drug).filter(models.Drug.name == payload.name).first()
    if existing:
        raise AppError(E.VALIDATION, "Drug name already exists")

    drug = models.Drug(**payload.model_dump())
    db.add(drug)
    db.commit()
    db.refresh(drug)

    try:
        audit.AuditLogger.log_create(db, current_user.id, "drugs", drug.id, payload.model_dump(), request)
    except Exception as exc:
        logger.error("Audit logging failed for drugs: %s", exc)

    return R.ok(drug)


@router.put("/{drug_id}", response_model=schemas.StandardResponse[schemas.Drug])
async def update_drug(
    drug_id: int,
    payload: schemas.DrugUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.DRUGS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    drug = db.query(models.Drug).filter(models.Drug.id == drug_id).first()
    if not drug:
        return R.empty()

    old = {c.name: getattr(drug, c.name) for c in drug.__table__.columns}
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(drug, field, value)
    db.commit()
    db.refresh(drug)

    try:
        audit.AuditLogger.log_update(db, current_user.id, "drugs", drug.id, old, update_data, request)
    except Exception as exc:
        logger.error("Audit logging failed for drugs: %s", exc)

    return R.ok(drug)


@router.delete("/{drug_id}", response_model=schemas.StandardResponse[None])
async def delete_drug(
    drug_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.DRUGS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Soft-delete: flip ``is_active=False``. The endpoint still uses DELETE so the FE CRUD shape stays uniform."""
    drug = db.query(models.Drug).filter(models.Drug.id == drug_id).first()
    if not drug:
        return R.empty()
    drug.is_active = False
    db.commit()
    try:
        audit.AuditLogger.log_delete(db, current_user.id, "drugs", drug.id, {"name": drug.name}, request)
    except Exception as exc:
        logger.error("Audit logging failed for drugs delete: %s", exc)
    return R.ok()
