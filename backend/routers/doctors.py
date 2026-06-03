import logging
from typing import List, Optional
from datetime import datetime, date
from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func
from backend import models, schemas
from backend.core import database
from backend.core import permissions as perms
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend import audit
from backend.core.security import generate_doctor_id

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.post("/", response_model=schemas.StandardResponse[schemas.Doctor], status_code=201)
async def create_doctor(
    doctor_data: schemas.DoctorCreate,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a new doctor."""
    if db.query(models.Doctor).filter(models.Doctor.license_number == doctor_data.license_number).first():
        raise AppError(E.LICENSE_EXISTS, "License number already registered")

    if db.query(models.Doctor).filter(models.Doctor.email == doctor_data.email).first():
        raise AppError(E.EMAIL_EXISTS, "Email already registered")

    db_doctor = models.Doctor(doctor_id=generate_doctor_id(), **doctor_data.model_dump())
    db.add(db_doctor)
    db.commit()
    db.refresh(db_doctor)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id if current_user else None, "doctors", db_doctor.id,
            {"doctor_id": db_doctor.doctor_id, "first_name": doctor_data.first_name,
             "last_name": doctor_data.last_name, "specialization": doctor_data.specialization,
             "license_number": doctor_data.license_number, "email": doctor_data.email},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for doctors: %s", exc)

    return R.ok(db_doctor)


@router.get("/", response_model=schemas.StandardResponse[List[schemas.Doctor]])
async def get_doctors(
    skip: int = 0,
    limit: int = 100,
    search: Optional[str] = Query(None, description="Search by name, specialization, or license number"),
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get doctors with optional search."""
    query = db.query(models.Doctor)

    if search:
        s = f"%{search}%"
        query = query.filter(
            or_(
                models.Doctor.first_name.ilike(s),
                models.Doctor.last_name.ilike(s),
                models.Doctor.specialization.ilike(s),
                models.Doctor.license_number.ilike(s),
            )
        )

    return R.ok(query.order_by(models.Doctor.last_name, models.Doctor.first_name).offset(skip).limit(limit).all())


@router.get("/specializations", response_model=schemas.StandardResponse[List[str]])
async def get_doctor_specializations(
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get all available doctor specializations."""
    rows = db.query(models.Doctor.specialization).filter(models.Doctor.is_active == True).distinct().all()
    return R.ok([row.specialization for row in rows])


@router.get("/reports/specialization-summary", response_model=schemas.StandardResponse[dict])
async def get_specialization_summary(
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
):
    """Get summary of doctors by specialization."""
    specialization_counts = (
        db.query(models.Doctor.specialization, func.count(models.Doctor.id).label("count"))
        .filter(models.Doctor.is_active == True)
        .group_by(models.Doctor.specialization)
        .all()
    )
    total_doctors = db.query(models.Doctor).filter(models.Doctor.is_active == True).count()

    return R.ok({
        "total_doctors": total_doctors,
        "specialization_breakdown": [
            {"specialization": item.specialization, "count": item.count}
            for item in specialization_counts
        ],
    })


@router.get("/by-license/{license_number}", response_model=schemas.StandardResponse[schemas.Doctor])
async def get_doctor_by_license(
    license_number: str,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a doctor by license number."""
    doctor = db.query(models.Doctor).filter(models.Doctor.license_number == license_number).first()
    if not doctor:
        return R.empty()
    return R.ok(doctor)


@router.get("/{doctor_id}", response_model=schemas.StandardResponse[schemas.Doctor])
async def get_doctor(
    doctor_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a doctor by ID."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()
    return R.ok(doctor)


@router.put("/{doctor_id}", response_model=schemas.StandardResponse[schemas.Doctor])
async def update_doctor(
    doctor_id: int,
    doctor_data: schemas.DoctorUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update a doctor's information."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()

    if doctor_data.license_number and doctor_data.license_number != doctor.license_number:
        if db.query(models.Doctor).filter(models.Doctor.license_number == doctor_data.license_number).first():
            raise AppError(E.LICENSE_EXISTS, "License number already registered")

    if doctor_data.email and doctor_data.email != doctor.email:
        if db.query(models.Doctor).filter(models.Doctor.email == doctor_data.email).first():
            raise AppError(E.EMAIL_EXISTS, "Email already registered")

    old_values = {
        "first_name": doctor.first_name, "last_name": doctor.last_name,
        "specialization": doctor.specialization, "license_number": doctor.license_number,
        "email": doctor.email,
    }

    update_data = doctor_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(doctor, field, value)

    db.commit()
    db.refresh(doctor)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id if current_user else None, "doctors", doctor.id,
            old_values, update_data, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for doctors: %s", exc)

    return R.ok(doctor)


@router.delete("/{doctor_id}", response_model=schemas.StandardResponse[None])
async def delete_doctor(
    doctor_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Delete a doctor."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()

    has_appointments = db.query(models.Appointment).filter(models.Appointment.doctor_id == doctor_id).first() is not None
    if has_appointments:
        raise AppError(E.VALIDATION, "Cannot delete doctor with existing appointments")

    old_values = {
        "doctor_id": doctor.doctor_id, "first_name": doctor.first_name,
        "last_name": doctor.last_name, "specialization": doctor.specialization,
        "license_number": doctor.license_number, "email": doctor.email,
    }

    db.delete(doctor)
    db.commit()

    try:
        audit.AuditLogger.log_delete(
            db, current_user.id if current_user else None, "doctors", doctor_id,
            old_values, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for doctors: %s", exc)

    return R.ok()


@router.get("/{doctor_id}/appointments", response_model=schemas.StandardResponse[List[schemas.Appointment]])
async def get_doctor_appointments(
    doctor_id: int,
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status_filter"),
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get all appointments for a specific doctor."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()

    query = db.query(models.Appointment).filter(models.Appointment.doctor_id == doctor_id)

    if start_date:
        query = query.filter(models.Appointment.scheduled_datetime >= start_date)
    if end_date:
        query = query.filter(models.Appointment.scheduled_datetime <= end_date)
    if status_filter:
        query = query.filter(models.Appointment.status == status_filter)

    return R.ok(query.order_by(models.Appointment.scheduled_datetime).all())


@router.get("/{doctor_id}/schedule", response_model=schemas.StandardResponse[dict])
async def get_doctor_schedule(
    doctor_id: int,
    date: date = Query(..., description="Date to get schedule for"),
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get doctor's schedule for a specific date."""
    doctor = db.query(models.Doctor).filter(
        models.Doctor.id == doctor_id,
        models.Doctor.is_active == True,
    ).first()
    if not doctor:
        return R.empty()

    start_datetime = datetime.combine(date, datetime.min.time())
    end_datetime = datetime.combine(date, datetime.max.time())

    appointments = (
        db.query(models.Appointment)
        .filter(
            and_(
                models.Appointment.doctor_id == doctor_id,
                models.Appointment.scheduled_datetime >= start_datetime,
                models.Appointment.scheduled_datetime <= end_datetime,
            )
        )
        .order_by(models.Appointment.scheduled_datetime)
        .all()
    )

    from backend.models.appointment import AppointmentStatusEnum
    total = len(appointments)
    completed = len([a for a in appointments if a.status == AppointmentStatusEnum.COMPLETED])
    cancelled = len([a for a in appointments if a.status == AppointmentStatusEnum.CANCELLED])
    no_shows = len([a for a in appointments if a.status == AppointmentStatusEnum.NO_SHOW])

    return R.ok({
        "doctor": doctor,
        "date": date.isoformat(),
        "appointments": appointments,
        "statistics": {
            "total_appointments": total,
            "completed_appointments": completed,
            "cancelled_appointments": cancelled,
            "no_shows": no_shows,
            "completion_rate": (completed / total * 100) if total > 0 else 0,
        },
    })


# ───────────────────────────────────────────────────────────────────────────────
# TASK-UI-12 — Doctor weekly shifts + stats
# ───────────────────────────────────────────────────────────────────────────────


@router.get(
    "/{doctor_id}/shifts",
    response_model=schemas.StandardResponse[List[schemas.DoctorShift]],
)
async def list_doctor_shifts(
    doctor_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Return all recurring weekly shifts for a doctor (ordered weekday asc, start_time asc)."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()
    rows = (
        db.query(models.DoctorShift)
        .filter(models.DoctorShift.doctor_id == doctor_id)
        .order_by(models.DoctorShift.weekday, models.DoctorShift.start_time)
        .all()
    )
    return R.ok(rows)


@router.post(
    "/{doctor_id}/shifts",
    response_model=schemas.StandardResponse[schemas.DoctorShift],
    status_code=201,
)
async def create_doctor_shift(
    doctor_id: int,
    payload: schemas.DoctorShiftCreate,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Register a new recurring shift slot for a doctor (admin only)."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise AppError(E.VALIDATION, "Doctor not found")

    conflict = (
        db.query(models.DoctorShift)
        .filter(
            models.DoctorShift.doctor_id == doctor_id,
            models.DoctorShift.weekday == payload.weekday,
            models.DoctorShift.start_time == payload.start_time,
        )
        .first()
    )
    if conflict:
        raise AppError(E.VALIDATION, "Ca trực này đã được đăng ký")

    shift = models.DoctorShift(doctor_id=doctor_id, **payload.model_dump())
    db.add(shift)
    db.commit()
    db.refresh(shift)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "doctor_shifts", shift.id, payload.model_dump(), request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for doctor_shifts: %s", exc)

    return R.ok(shift)


@router.put(
    "/{doctor_id}/shifts/{shift_id}",
    response_model=schemas.StandardResponse[schemas.DoctorShift],
)
async def update_doctor_shift(
    doctor_id: int,
    shift_id: int,
    payload: schemas.DoctorShiftUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    shift = (
        db.query(models.DoctorShift)
        .filter(models.DoctorShift.id == shift_id, models.DoctorShift.doctor_id == doctor_id)
        .first()
    )
    if not shift:
        return R.empty()

    old = {c.name: getattr(shift, c.name) for c in shift.__table__.columns}
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(shift, field, value)

    if shift.end_time <= shift.start_time:
        raise AppError(E.VALIDATION, "end_time must be after start_time")

    db.commit()
    db.refresh(shift)

    try:
        audit.AuditLogger.log_update(db, current_user.id, "doctor_shifts", shift.id, old, update_data, request)
    except Exception as exc:
        logger.error("Audit logging failed for doctor_shifts: %s", exc)

    return R.ok(shift)


@router.delete(
    "/{doctor_id}/shifts/{shift_id}",
    response_model=schemas.StandardResponse[None],
)
async def delete_doctor_shift(
    doctor_id: int,
    shift_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_MANAGE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    shift = (
        db.query(models.DoctorShift)
        .filter(models.DoctorShift.id == shift_id, models.DoctorShift.doctor_id == doctor_id)
        .first()
    )
    if not shift:
        return R.empty()

    old = {"weekday": shift.weekday, "start_time": shift.start_time, "end_time": shift.end_time}
    db.delete(shift)
    db.commit()

    try:
        audit.AuditLogger.log_delete(db, current_user.id, "doctor_shifts", shift_id, old, request)
    except Exception as exc:
        logger.error("Audit logging failed for doctor_shifts delete: %s", exc)

    return R.ok()


@router.get(
    "/{doctor_id}/stats",
    response_model=schemas.StandardResponse[schemas.DoctorStats],
)
async def get_doctor_stats(
    doctor_id: int,
    month: str = Query(..., pattern=r"^\d{4}-\d{2}$", description="YYYY-MM"),
    current_user: models.User = Depends(perms.require_permission(perms.DOCTORS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Aggregate KPIs for a doctor over a given month (appointments / no-show rate / revenue)."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()

    try:
        year, mo = month.split("-")
        year_i, mo_i = int(year), int(mo)
        start_dt = datetime(year_i, mo_i, 1)
        if mo_i == 12:
            end_dt = datetime(year_i + 1, 1, 1)
        else:
            end_dt = datetime(year_i, mo_i + 1, 1)
    except (ValueError, TypeError):
        raise AppError(E.VALIDATION, "Invalid month format. Use YYYY-MM")

    from backend.models.appointment import AppointmentStatusEnum

    appts = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.doctor_id == doctor_id,
            models.Appointment.scheduled_datetime >= start_dt,
            models.Appointment.scheduled_datetime < end_dt,
        )
        .all()
    )

    total = len(appts)
    completed = sum(1 for a in appts if a.status == AppointmentStatusEnum.COMPLETED)
    no_shows = sum(1 for a in appts if a.status == AppointmentStatusEnum.NO_SHOW)
    cancelled = sum(1 for a in appts if a.status == AppointmentStatusEnum.CANCELLED)

    appt_ids = [a.id for a in appts]
    revenue_q = (
        db.query(func.coalesce(func.sum(models.Bill.paid_amount), 0.0))
        .filter(models.Bill.appointment_id.in_(appt_ids))
        if appt_ids else None
    )
    revenue = float(revenue_q.scalar() or 0.0) if revenue_q is not None else 0.0

    return R.ok(schemas.DoctorStats(
        appointments=total,
        completed=completed,
        no_shows=no_shows,
        cancelled=cancelled,
        revenue=revenue,
        no_show_rate=(no_shows / total) if total > 0 else 0.0,
    ))
