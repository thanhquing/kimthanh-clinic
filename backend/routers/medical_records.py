import logging
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend import audit, models, schemas
from backend.core import error_codes as E
from backend.core import responses as R
from backend.core import permissions as perms
from backend.core import stock_service
from backend.core.database import get_db
from backend.exceptions import AppError

router = APIRouter(prefix="/medical-records", tags=["Medical Records"])
logger = logging.getLogger(__name__)


@router.post("/", response_model=schemas.StandardResponse[schemas.MedicalRecord], status_code=201)
async def create_medical_record(
    record_data: schemas.MedicalRecordCreate,
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_CREATE)),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Create a new medical record.

    If ``dispensed_items`` is provided (TASK-UI-19.5 Sprint 3), the BE runs a
    pre-flight stock check before saving — any shortfall raises 4045 with the
    full issue list, and **no record is saved**. After the record commits
    successfully, each line is dispensed via FIFO with reference back to the
    record, so the ledger can be queried per-record.
    """
    if not db.query(models.Patient).filter(models.Patient.id == record_data.patient_id).first():
        raise AppError(E.VALIDATION, "Patient not found")

    if not db.query(models.Doctor).filter(models.Doctor.id == record_data.doctor_id).first():
        raise AppError(E.VALIDATION, "Doctor not found")

    # RBAC-03: a doctor may only create records under their own doctor_id.
    perms.assert_doctor_owns(current_user, record_data.doctor_id)

    dispensed_items = record_data.dispensed_items or []
    if dispensed_items:
        lines_payload = [{"item_id": l.item_id, "qty": l.qty} for l in dispensed_items]
        issues = stock_service.check_availability(db, lines_payload)
        if issues:
            # Fail-fast: don't save the record. FE shows the modal listing shortfalls.
            raise AppError(E.STOCK_INSUFFICIENT, "Không đủ hàng tồn", details={"issues": issues})

    payload = record_data.model_dump(exclude={"dispensed_items"})
    new_record = models.MedicalRecord(**payload, created_by=current_user.id)
    db.add(new_record)
    db.commit()
    db.refresh(new_record)

    if dispensed_items:
        for line in dispensed_items:
            stock_service.dispense_stock(
                db,
                item_id=line.item_id,
                qty=line.qty,
                reference_type="medical_record",
                reference_id=new_record.id,
                user_id=current_user.id,
                note=f"Auto-deduct từ medical_record #{new_record.id}",
            )
        db.commit()

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "medical_records", new_record.id,
            record_data.model_dump(), request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for medical_records create: %s", exc)

    return R.ok(new_record)


@router.get("/", response_model=schemas.StandardResponse[List[schemas.MedicalRecord]])
async def list_medical_records(
    skip: int = 0,
    limit: int = 50,
    doctor_id: Optional[int] = Query(None, description="Filter by doctor"),
    patient_id: Optional[int] = Query(None, description="Filter by patient"),
    q: Optional[str] = Query(None, description="Search diagnosis, chief complaint, or treatment plan"),
    from_date: Optional[date] = Query(None, alias="from", description="visit_date >= from"),
    to_date: Optional[date] = Query(None, alias="to", description="visit_date <= to"),
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_VIEW)),
    db: Session = Depends(get_db),
):
    """List medical records with filter + pagination (newest first)."""
    query = db.query(models.MedicalRecord)

    if doctor_id is not None:
        query = query.filter(models.MedicalRecord.doctor_id == doctor_id)
    if patient_id is not None:
        query = query.filter(models.MedicalRecord.patient_id == patient_id)
    if from_date:
        query = query.filter(models.MedicalRecord.visit_date >= from_date)
    if to_date:
        query = query.filter(models.MedicalRecord.visit_date <= to_date)
    if q:
        needle = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.MedicalRecord.diagnosis.ilike(needle),
                models.MedicalRecord.chief_complaint.ilike(needle),
                models.MedicalRecord.treatment_plan.ilike(needle),
            )
        )

    rows = (
        query.order_by(models.MedicalRecord.visit_date.desc(), models.MedicalRecord.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return R.ok(rows)


@router.get("/count", response_model=schemas.StandardResponse[dict])
async def count_medical_records(
    doctor_id: Optional[int] = Query(None),
    patient_id: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
    from_date: Optional[date] = Query(None, alias="from"),
    to_date: Optional[date] = Query(None, alias="to"),
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_VIEW)),
    db: Session = Depends(get_db),
):
    """Return the total count matching the same filters as ``GET /medical-records`` — used for pagination."""
    query = db.query(models.MedicalRecord)
    if doctor_id is not None:
        query = query.filter(models.MedicalRecord.doctor_id == doctor_id)
    if patient_id is not None:
        query = query.filter(models.MedicalRecord.patient_id == patient_id)
    if from_date:
        query = query.filter(models.MedicalRecord.visit_date >= from_date)
    if to_date:
        query = query.filter(models.MedicalRecord.visit_date <= to_date)
    if q:
        needle = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.MedicalRecord.diagnosis.ilike(needle),
                models.MedicalRecord.chief_complaint.ilike(needle),
                models.MedicalRecord.treatment_plan.ilike(needle),
            )
        )
    return R.ok({"total": query.count()})


@router.get("/patient/{patient_id}", response_model=schemas.StandardResponse[List[schemas.MedicalRecord]])
async def get_patient_records(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_VIEW)),
    db: Session = Depends(get_db),
):
    """Get all medical records for a specific patient."""
    records = (
        db.query(models.MedicalRecord)
        .filter(models.MedicalRecord.patient_id == patient_id)
        .order_by(models.MedicalRecord.visit_date.desc())
        .all()
    )
    return R.ok(records)


@router.get("/{record_id}", response_model=schemas.StandardResponse[schemas.MedicalRecord])
async def get_medical_record(
    record_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_VIEW)),
    db: Session = Depends(get_db),
):
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        return R.empty()
    return R.ok(record)


@router.put("/{record_id}", response_model=schemas.StandardResponse[schemas.MedicalRecord])
async def update_medical_record(
    record_id: int,
    payload: schemas.MedicalRecordCreate,
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_UPDATE)),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Update a medical record. Always audit-logged — EHR edits should leave a trail."""
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        return R.empty()

    old = {c.name: getattr(record, c.name) for c in record.__table__.columns}
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "medical_records", record.id, old, update_data, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for medical_records update: %s", exc)

    return R.ok(record)


@router.delete("/{record_id}", response_model=schemas.StandardResponse[None])
async def delete_medical_record(
    record_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.RECORDS_DELETE)),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Hard-delete a medical record (admin only). Use only to fix data-entry mistakes."""
    record = db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    if not record:
        return R.empty()

    old = {
        "patient_id": record.patient_id,
        "doctor_id": record.doctor_id,
        "diagnosis": record.diagnosis,
        "visit_date": record.visit_date.isoformat() if record.visit_date else None,
    }
    db.delete(record)
    db.commit()

    try:
        audit.AuditLogger.log_delete(db, current_user.id, "medical_records", record_id, old, request)
    except Exception as exc:
        logger.error("Audit logging failed for medical_records delete: %s", exc)

    return R.ok()
