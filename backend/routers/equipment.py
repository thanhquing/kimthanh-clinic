"""Equipment asset router — TASK-UI-19.5."""
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend import audit, models, schemas
from backend.core import database
from backend.core import error_codes as E
from backend.core import responses as R
from backend.core import permissions as perms
from backend.exceptions import AppError

router = APIRouter(prefix="/equipment", tags=["Equipment"])
logger = logging.getLogger(__name__)


@router.get(
    "/",
    response_model=schemas.StandardResponse[List[schemas.EquipmentAsset]],
)
async def list_equipment(
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    q: Optional[str] = Query(None, description="Search name or serial"),
    skip: int = 0,
    limit: int = 100,
    current_user: models.User = Depends(perms.require_permission(perms.EQUIPMENT_VIEW)),
    db: Session = Depends(database.get_db),
):
    query = db.query(models.EquipmentAsset)
    if category:
        query = query.filter(models.EquipmentAsset.category == category)
    if status:
        query = query.filter(models.EquipmentAsset.status == status)
    if q:
        needle = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.EquipmentAsset.name.ilike(needle),
                models.EquipmentAsset.serial_number.ilike(needle),
            )
        )
    rows = query.order_by(models.EquipmentAsset.name).offset(skip).limit(limit).all()
    return R.ok(rows)


@router.get(
    "/{equipment_id}",
    response_model=schemas.StandardResponse[schemas.EquipmentAsset],
)
async def get_equipment(
    equipment_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.EQUIPMENT_VIEW)),
    db: Session = Depends(database.get_db),
):
    eq = db.query(models.EquipmentAsset).filter(models.EquipmentAsset.id == equipment_id).first()
    if not eq:
        return R.empty()
    return R.ok(eq)


@router.post(
    "/",
    response_model=schemas.StandardResponse[schemas.EquipmentAsset],
    status_code=201,
)
async def create_equipment(
    payload: schemas.EquipmentAssetCreate,
    current_user: models.User = Depends(perms.require_permission(perms.EQUIPMENT_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    if payload.status not in models.EQUIPMENT_STATUSES:
        raise AppError(
            E.VALIDATION,
            f"Invalid status. Allowed: {', '.join(models.EQUIPMENT_STATUSES)}",
        )
    if payload.serial_number:
        dup = (
            db.query(models.EquipmentAsset)
            .filter(models.EquipmentAsset.serial_number == payload.serial_number)
            .first()
        )
        if dup:
            raise AppError(E.VALIDATION, "Serial number already exists")

    eq = models.EquipmentAsset(**payload.model_dump())
    db.add(eq)
    db.commit()
    db.refresh(eq)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "equipment_assets", eq.id,
            payload.model_dump(mode="json"), request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for equipment_assets create: %s", exc)

    return R.ok(eq)


@router.put(
    "/{equipment_id}",
    response_model=schemas.StandardResponse[schemas.EquipmentAsset],
)
async def update_equipment(
    equipment_id: int,
    payload: schemas.EquipmentAssetUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.EQUIPMENT_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    eq = db.query(models.EquipmentAsset).filter(models.EquipmentAsset.id == equipment_id).first()
    if not eq:
        return R.empty()

    if payload.status and payload.status not in models.EQUIPMENT_STATUSES:
        raise AppError(
            E.VALIDATION,
            f"Invalid status. Allowed: {', '.join(models.EQUIPMENT_STATUSES)}",
        )
    if payload.serial_number and payload.serial_number != eq.serial_number:
        dup = (
            db.query(models.EquipmentAsset)
            .filter(
                models.EquipmentAsset.serial_number == payload.serial_number,
                models.EquipmentAsset.id != equipment_id,
            )
            .first()
        )
        if dup:
            raise AppError(E.VALIDATION, "Serial number already exists")

    old = {c.name: getattr(eq, c.name) for c in eq.__table__.columns}
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(eq, field, value)
    db.commit()
    db.refresh(eq)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "equipment_assets", eq.id, old, update_data, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for equipment_assets update: %s", exc)

    return R.ok(eq)


@router.delete(
    "/{equipment_id}",
    response_model=schemas.StandardResponse[None],
)
async def delete_equipment(
    equipment_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.EQUIPMENT_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Soft delete via ``status=retired``. Hard delete only if status=retired already."""
    eq = db.query(models.EquipmentAsset).filter(models.EquipmentAsset.id == equipment_id).first()
    if not eq:
        return R.empty()

    if eq.status != "retired":
        # First call → soft retire.
        old_status = eq.status
        eq.status = "retired"
        db.commit()
        try:
            audit.AuditLogger.log_update(
                db, current_user.id, "equipment_assets", eq.id,
                {"status": old_status}, {"status": "retired"}, request,
            )
        except Exception as exc:
            logger.error("Audit logging failed for equipment retire: %s", exc)
        return R.ok()

    # Second call (already retired) → hard delete.
    old = {"name": eq.name, "serial_number": eq.serial_number, "status": eq.status}
    db.delete(eq)
    db.commit()
    try:
        audit.AuditLogger.log_delete(
            db, current_user.id, "equipment_assets", equipment_id, old, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for equipment_assets delete: %s", exc)
    return R.ok()
