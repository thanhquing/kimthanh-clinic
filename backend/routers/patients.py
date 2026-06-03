import logging
from typing import List, Optional
from datetime import date, timedelta
from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func, and_
from backend import models, schemas
from backend.core import database
from backend.core import permissions as perms
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend import audit
from backend.core.security import generate_patient_id

router = APIRouter(prefix="/patients", tags=["Patients"])
logger = logging.getLogger(__name__)


@router.post("/", response_model=schemas.StandardResponse[schemas.Patient], status_code=201)
async def create_patient(
    patient_data: schemas.PatientCreate,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_CREATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a new patient."""
    patient_dict = patient_data.model_dump()
    if "gender" in patient_dict:
        from backend.models.patient import GenderEnum
        patient_dict["gender"] = GenderEnum(patient_dict["gender"])

    db_patient = models.Patient(patient_id=generate_patient_id(), **patient_dict)
    db.add(db_patient)
    db.commit()
    db.refresh(db_patient)

    try:
        if current_user:
            audit.AuditLogger.log_create(db, current_user.id, "patients", db_patient.id, patient_data.model_dump(), request)
    except Exception as exc:
        logger.error("Audit logging failed for patients: %s", exc)

    return R.ok(db_patient)


@router.get("/", response_model=schemas.StandardResponse[List[schemas.Patient]])
async def get_patients(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = Query(None, description="Search by name, phone, or patient ID"),
    gender: Optional[str] = Query(None, description="Filter by gender"),
    min_age: Optional[int] = Query(None, description="Minimum age"),
    max_age: Optional[int] = Query(None, description="Maximum age"),
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get patients with optional filtering and search."""
    query = db.query(models.Patient)

    if search:
        s = f"%{search}%"
        query = query.filter(
            or_(
                models.Patient.first_name.ilike(s),
                models.Patient.last_name.ilike(s),
                models.Patient.patient_id.ilike(s),
                models.Patient.phone.ilike(s),
            )
        )
    if gender:
        query = query.filter(models.Patient.gender == gender)

    if min_age or max_age:
        today = date.today()
        if min_age:
            query = query.filter(models.Patient.date_of_birth <= today.replace(year=today.year - min_age))
        if max_age:
            query = query.filter(models.Patient.date_of_birth > today.replace(year=today.year - max_age - 1))

    return R.ok(query.offset(skip).limit(limit).all())


@router.get("/search/advanced", response_model=schemas.StandardResponse[List[schemas.Patient]])
async def advanced_patient_search(
    name: Optional[str] = Query(None),
    phone: Optional[str] = Query(None),
    email: Optional[str] = Query(None),
    blood_group: Optional[str] = Query(None),
    insurance_provider: Optional[str] = Query(None),
    has_allergies: Optional[bool] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Advanced patient search with multiple filters."""
    query = db.query(models.Patient)

    if name:
        s = f"%{name}%"
        query = query.filter(or_(models.Patient.first_name.ilike(s), models.Patient.last_name.ilike(s)))
    if phone:
        query = query.filter(models.Patient.phone.ilike(f"%{phone}%"))
    if email:
        query = query.filter(models.Patient.email.ilike(f"%{email}%"))
    if blood_group:
        query = query.filter(models.Patient.blood_group == blood_group)
    if insurance_provider:
        query = query.filter(models.Patient.insurance_provider.ilike(f"%{insurance_provider}%"))
    if has_allergies is not None:
        if has_allergies:
            query = query.filter(models.Patient.allergies.isnot(None))
        else:
            query = query.filter(models.Patient.allergies.is_(None))

    return R.ok(query.offset(skip).limit(limit).all())


@router.get("/stats", response_model=schemas.StandardResponse[dict])
async def get_patient_stats(
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get KPI stats for patients list page: total, new_this_week, active, with_allergies."""
    total = db.query(func.count(models.Patient.id)).scalar() or 0

    week_ago = date.today() - timedelta(days=7)
    new_this_week = (
        db.query(func.count(models.Patient.id))
        .filter(models.Patient.created_at >= week_ago)
        .scalar() or 0
    )

    # Active = has appointment within last 90 days
    ninety_days_ago = date.today() - timedelta(days=90)
    active = (
        db.query(func.count(func.distinct(models.Appointment.patient_id)))
        .filter(models.Appointment.scheduled_datetime >= ninety_days_ago)
        .scalar() or 0
    )

    with_allergies = (
        db.query(func.count(models.Patient.id))
        .filter(
            and_(
                models.Patient.allergies.isnot(None),
                models.Patient.allergies != "",
            )
        )
        .scalar() or 0
    )

    return R.ok({
        "total": total,
        "new_this_week": new_this_week,
        "active": active,
        "with_allergies": with_allergies,
    })


@router.get("/by-patient-id/{patient_id_str}", response_model=schemas.StandardResponse[schemas.Patient])
async def get_patient_by_patient_id(
    patient_id_str: str,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a patient by their patient ID string."""
    patient = db.query(models.Patient).filter(models.Patient.patient_id == patient_id_str).first()
    if not patient:
        return R.empty()
    return R.ok(patient)


@router.get("/{patient_id}", response_model=schemas.StandardResponse[schemas.Patient])
async def get_patient(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a specific patient by ID."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()
    return R.ok(patient)


@router.put("/{patient_id}", response_model=schemas.StandardResponse[schemas.Patient])
async def update_patient(
    patient_id: int,
    patient_data: schemas.PatientUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update a patient."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()

    old_values = {
        "first_name": patient.first_name, "last_name": patient.last_name,
        "date_of_birth": patient.date_of_birth, "gender": patient.gender.value,
        "phone": patient.phone, "email": patient.email,
    }
    update_data = patient_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(patient, field, value)

    db.commit()
    db.refresh(patient)

    try:
        audit.AuditLogger.log_update(db, current_user.id if current_user else None, "patients", patient.id, old_values, update_data, request)
    except Exception as exc:
        logger.error("Audit logging failed for patients: %s", exc)

    return R.ok(patient)


@router.delete("/{patient_id}", response_model=schemas.StandardResponse[None])
async def delete_patient(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_DELETE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Delete a patient (admin only)."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()

    has_appointments = db.query(models.Appointment).filter(models.Appointment.patient_id == patient_id).first() is not None
    has_bills = db.query(models.Bill).filter(models.Bill.patient_id == patient_id).first() is not None
    if has_appointments or has_bills:
        raise AppError(E.VALIDATION, "Cannot delete patient with existing appointments or bills")

    old_values = {"patient_id": patient.patient_id, "first_name": patient.first_name, "last_name": patient.last_name}
    db.delete(patient)
    db.commit()

    try:
        audit.AuditLogger.log_delete(db, current_user.id if current_user else None, "patients", patient_id, old_values, request)
    except Exception as exc:
        logger.error("Audit logging failed for patients: %s", exc)

    return R.ok()


@router.get("/{patient_id}/appointments", response_model=schemas.StandardResponse[List[schemas.Appointment]])
async def get_patient_appointments(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get all appointments for a specific patient."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()

    appointments = (
        db.query(models.Appointment)
        .filter(models.Appointment.patient_id == patient_id)
        .order_by(models.Appointment.scheduled_datetime.desc())
        .all()
    )
    return R.ok(appointments)


@router.get("/{patient_id}/bills", response_model=schemas.StandardResponse[List[schemas.Bill]])
async def get_patient_bills(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get all bills for a specific patient."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()

    bills = (
        db.query(models.Bill)
        .filter(models.Bill.patient_id == patient_id)
        .order_by(models.Bill.bill_date.desc())
        .all()
    )
    return R.ok(bills)


@router.get("/{patient_id}/summary", response_model=schemas.StandardResponse[dict])
async def get_patient_summary(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a comprehensive summary of a patient."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()

    appointment_count = db.query(models.Appointment).filter(models.Appointment.patient_id == patient_id).count()
    bill_count = db.query(models.Bill).filter(models.Bill.patient_id == patient_id).count()
    latest_appointment = (
        db.query(models.Appointment)
        .filter(models.Appointment.patient_id == patient_id)
        .order_by(models.Appointment.scheduled_datetime.desc())
        .first()
    )
    latest_bill = (
        db.query(models.Bill)
        .filter(models.Bill.patient_id == patient_id)
        .order_by(models.Bill.bill_date.desc())
        .first()
    )

    return R.ok({
        "patient": patient,
        "summary": {
            "total_appointments": appointment_count,
            "total_bills": bill_count,
            "latest_appointment": latest_appointment,
            "latest_bill": latest_bill,
        },
    })
