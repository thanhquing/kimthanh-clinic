import logging
from typing import List, Optional
from datetime import datetime, timedelta, date
from fastapi import APIRouter, BackgroundTasks, Depends, Request, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func
from backend import models, schemas
from backend.core import database
from backend.core import permissions as perms
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend import audit
from backend.core.security import generate_appointment_id
from backend.core.queue_service import generate_queue_number
from backend.core.websocket import manager
from backend.models.appointment import AppointmentStatusEnum

router = APIRouter(prefix="/appointments", tags=["Appointments"])
logger = logging.getLogger(__name__)


@router.post("/", response_model=schemas.StandardResponse[schemas.Appointment], status_code=201)
async def create_appointment(
    appointment_data: schemas.AppointmentCreate,
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_CREATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a new appointment with conflict detection."""
    patient = db.query(models.Patient).filter(models.Patient.id == appointment_data.patient_id).first()
    if not patient:
        raise AppError(E.VALIDATION, "Patient not found")

    doctor = db.query(models.Doctor).filter(
        models.Doctor.id == appointment_data.doctor_id,
        models.Doctor.is_active == True,
    ).first()
    if not doctor:
        raise AppError(E.VALIDATION, "Doctor not found or inactive")

    appointment_start = appointment_data.scheduled_datetime
    appointment_end = appointment_start + timedelta(minutes=appointment_data.duration_minutes)

    doctor_conflict = db.query(models.Appointment).filter(
        and_(
            models.Appointment.doctor_id == appointment_data.doctor_id,
            models.Appointment.status.in_([AppointmentStatusEnum.SCHEDULED, AppointmentStatusEnum.CONFIRMED]),
            models.Appointment.scheduled_datetime < appointment_end,
        )
    ).first()
    if doctor_conflict:
        raise AppError(E.APPOINTMENT_CONFLICT, "Doctor has a conflicting appointment at this time")

    patient_conflict = db.query(models.Appointment).filter(
        and_(
            models.Appointment.patient_id == appointment_data.patient_id,
            models.Appointment.status.in_([AppointmentStatusEnum.SCHEDULED, AppointmentStatusEnum.CONFIRMED]),
            models.Appointment.scheduled_datetime < appointment_end,
        )
    ).first()
    if patient_conflict:
        raise AppError(E.APPOINTMENT_CONFLICT, "Patient has a conflicting appointment at this time")

    db_appointment = models.Appointment(
        appointment_id=generate_appointment_id(),
        patient_id=appointment_data.patient_id,
        doctor_id=appointment_data.doctor_id,
        scheduled_datetime=appointment_data.scheduled_datetime,
        duration_minutes=appointment_data.duration_minutes,
        reason=appointment_data.reason,
        status=AppointmentStatusEnum.SCHEDULED,
        notes=appointment_data.notes,
        created_by=current_user.id if current_user else None,
    )

    db.add(db_appointment)
    db.commit()
    db.refresh(db_appointment)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id if current_user else None, "appointments", db_appointment.id,
            {
                "appointment_id": db_appointment.appointment_id,
                "patient_id": appointment_data.patient_id,
                "doctor_id": appointment_data.doctor_id,
                "scheduled_datetime": appointment_data.scheduled_datetime.isoformat(),
                "duration_minutes": appointment_data.duration_minutes,
            },
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for appointments: %s", exc)

    return R.ok(db_appointment)


@router.get("/", response_model=schemas.StandardResponse[List[schemas.Appointment]])
async def get_appointments(
    skip: int = 0,
    limit: int = 100,
    patient_id: Optional[int] = Query(None),
    doctor_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status_filter"),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get appointments with optional filtering."""
    query = db.query(models.Appointment)

    if patient_id:
        query = query.filter(models.Appointment.patient_id == patient_id)
    if doctor_id:
        query = query.filter(models.Appointment.doctor_id == doctor_id)
    if status_filter:
        query = query.filter(models.Appointment.status == status_filter)
    if start_date:
        query = query.filter(models.Appointment.scheduled_datetime >= start_date)
    if end_date:
        query = query.filter(models.Appointment.scheduled_datetime <= end_date)

    return R.ok(query.order_by(models.Appointment.scheduled_datetime).offset(skip).limit(limit).all())


@router.get("/calendar/{doctor_id}", response_model=schemas.StandardResponse[dict])
async def get_doctor_calendar(
    doctor_id: int,
    date: date = Query(..., description="Date to get calendar for"),
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get doctor's calendar for a specific date."""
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

    time_slots = []
    start_time = datetime.combine(date, datetime.min.time().replace(hour=8))
    end_time = datetime.combine(date, datetime.min.time().replace(hour=18))

    current_time = start_time
    while current_time < end_time:
        slot_end = current_time + timedelta(minutes=30)
        occupied_appointment = None
        for appointment in appointments:
            appointment_end = appointment.scheduled_datetime + timedelta(minutes=appointment.duration_minutes)
            if appointment.scheduled_datetime < slot_end and appointment_end > current_time:
                occupied_appointment = appointment
                break
        time_slots.append({
            "time": current_time.strftime("%H:%M"),
            "datetime": current_time.isoformat(),
            "available": occupied_appointment is None,
            "appointment": occupied_appointment,
        })
        current_time = slot_end

    return R.ok({"doctor": doctor, "date": date.isoformat(), "time_slots": time_slots, "appointments": appointments})


@router.get("/conflicts/check", response_model=schemas.StandardResponse[dict])
async def check_scheduling_conflicts(
    doctor_id: int,
    start_datetime: datetime,
    duration_minutes: int = 30,
    exclude_appointment_id: Optional[int] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Check for scheduling conflicts."""
    doctor = db.query(models.Doctor).filter(
        models.Doctor.id == doctor_id,
        models.Doctor.is_active == True,
    ).first()
    if not doctor:
        return R.empty()

    appointment_end = start_datetime + timedelta(minutes=duration_minutes)

    query = db.query(models.Appointment).filter(
        and_(
            models.Appointment.doctor_id == doctor_id,
            models.Appointment.status.in_([AppointmentStatusEnum.SCHEDULED, AppointmentStatusEnum.CONFIRMED]),
            or_(
                and_(
                    models.Appointment.scheduled_datetime < appointment_end,
                    models.Appointment.scheduled_datetime +
                    func.cast(models.Appointment.duration_minutes, func.Integer) *
                    func.interval("1 minute") > start_datetime,
                )
            ),
        )
    )

    if exclude_appointment_id:
        query = query.filter(models.Appointment.id != exclude_appointment_id)

    conflicting = query.all()

    return R.ok({
        "has_conflicts": len(conflicting) > 0,
        "conflicting_appointments": conflicting,
        "requested_slot": {
            "start": start_datetime.isoformat(),
            "end": appointment_end.isoformat(),
            "duration_minutes": duration_minutes,
        },
    })


@router.get("/reports/daily", response_model=schemas.StandardResponse[dict])
async def get_daily_appointments_report(
    date: date = Query(..., description="Date for report"),
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get daily appointments report."""
    start_datetime = datetime.combine(date, datetime.min.time())
    end_datetime = datetime.combine(date, datetime.max.time())

    appointments = (
        db.query(models.Appointment)
        .filter(
            and_(
                models.Appointment.scheduled_datetime >= start_datetime,
                models.Appointment.scheduled_datetime <= end_datetime,
            )
        )
        .order_by(models.Appointment.scheduled_datetime)
        .all()
    )

    status_counts: dict = {}
    doctor_counts: dict = {}

    for appt in appointments:
        s = appt.status.value
        status_counts[s] = status_counts.get(s, 0) + 1
        doctor_counts[appt.doctor_id] = doctor_counts.get(appt.doctor_id, 0) + 1

    return R.ok({
        "date": date.isoformat(),
        "total_appointments": len(appointments),
        "status_breakdown": status_counts,
        "doctor_breakdown": doctor_counts,
        "appointments": appointments,
    })


def _to_checkin_lookup(appt: models.Appointment) -> schemas.AppointmentCheckinLookup:
    """Map an Appointment ORM row to the compact check-in payload (with patient + doctor)."""
    patient_full = f"{appt.patient.last_name} {appt.patient.first_name}".strip() if appt.patient else ""
    doctor_full = f"BS. {appt.doctor.last_name} {appt.doctor.first_name}".strip() if appt.doctor else ""
    return schemas.AppointmentCheckinLookup(
        id=appt.id,
        appointment_id=appt.appointment_id,
        scheduled_datetime=appt.scheduled_datetime,
        status=appt.status,
        queue_number=appt.queue_number,
        queue_type=appt.queue_type,
        is_paid=bool(appt.is_paid),
        check_in_time=appt.check_in_time,
        reason=appt.reason,
        patient_id=appt.patient_id,
        patient_code=appt.patient.patient_id if appt.patient else "",
        patient_name=patient_full,
        patient_phone=appt.patient.phone if appt.patient else None,
        doctor_id=appt.doctor_id,
        doctor_name=doctor_full,
        doctor_specialization=appt.doctor.specialization if appt.doctor else None,
    )


@router.get(
    "/lookup",
    response_model=schemas.StandardResponse[List[schemas.AppointmentCheckinLookup]],
)
async def lookup_appointments(
    q: str = Query(..., min_length=3, max_length=50, description="Phone, appointment code, queue number, or patient code"),
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Search today's appointments by phone, appointment code, queue number, or patient code.

    Used by the reception check-in screen. Matches are limited to today's date so that
    receptionists can't accidentally check in a future appointment.
    """
    today = datetime.now().date()
    day_start = datetime.combine(today, datetime.min.time())
    day_end = datetime.combine(today, datetime.max.time())
    needle = f"%{q.strip()}%"

    rows = (
        db.query(models.Appointment)
        .join(models.Patient, models.Appointment.patient_id == models.Patient.id)
        .filter(
            models.Appointment.scheduled_datetime >= day_start,
            models.Appointment.scheduled_datetime <= day_end,
            or_(
                models.Patient.phone.ilike(needle),
                models.Patient.patient_id.ilike(needle),
                models.Appointment.appointment_id.ilike(needle),
                models.Appointment.queue_number.ilike(needle),
            ),
        )
        .order_by(models.Appointment.scheduled_datetime)
        .limit(20)
        .all()
    )

    return R.ok([_to_checkin_lookup(a) for a in rows])


@router.get(
    "/today",
    response_model=schemas.StandardResponse[List[schemas.AppointmentCheckinLookup]],
)
async def list_today_appointments(
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Return all appointments scheduled for today, joined with patient + doctor for the check-in screen."""
    today = datetime.now().date()
    day_start = datetime.combine(today, datetime.min.time())
    day_end = datetime.combine(today, datetime.max.time())

    rows = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.scheduled_datetime >= day_start,
            models.Appointment.scheduled_datetime <= day_end,
        )
        .order_by(models.Appointment.scheduled_datetime)
        .all()
    )

    return R.ok([_to_checkin_lookup(a) for a in rows])


@router.post(
    "/{appointment_id}/check-in",
    response_model=schemas.StandardResponse[schemas.AppointmentCheckinLookup],
)
async def check_in_appointment(
    appointment_id: int,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_CHECK_IN)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Mark an appointment as checked in.

    Sets ``check_in_time`` to now and assigns a queue number if missing. The combination
    ``status == SCHEDULED`` + ``check_in_time IS NOT NULL`` is what ``/admin/queue/room-display``
    treats as a waiting patient, so no separate queue table is needed.
    """
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        return R.empty()

    if appointment.status in (
        AppointmentStatusEnum.COMPLETED,
        AppointmentStatusEnum.CANCELLED,
        AppointmentStatusEnum.NO_SHOW,
    ):
        raise AppError(E.VALIDATION, "Không thể check-in lịch hẹn đã kết thúc hoặc đã huỷ")

    if appointment.check_in_time is not None:
        # Idempotent — already checked in; just return current state.
        return R.ok(_to_checkin_lookup(appointment))

    now = datetime.now()
    old_status = appointment.status.value
    appointment.check_in_time = now
    if not appointment.queue_number:
        appointment.queue_number = generate_queue_number(db)
    # Reception flow always lands a patient back in the waiting queue (status=SCHEDULED + check_in_time)
    if appointment.status == AppointmentStatusEnum.CONFIRMED:
        appointment.status = AppointmentStatusEnum.SCHEDULED

    db.commit()
    db.refresh(appointment)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "appointments", appointment.id,
            {"status": old_status, "check_in_time": None},
            {"status": appointment.status.value, "check_in_time": now.isoformat(), "queue_number": appointment.queue_number},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for appointments check-in: %s", exc)

    background_tasks.add_task(manager.broadcast_queue_update, appointment.doctor_id)

    return R.ok(_to_checkin_lookup(appointment))


@router.get("/{appointment_id}", response_model=schemas.StandardResponse[schemas.Appointment])
async def get_appointment(
    appointment_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a specific appointment by ID."""
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        return R.empty()
    return R.ok(appointment)


@router.put("/{appointment_id}", response_model=schemas.StandardResponse[schemas.Appointment])
async def update_appointment(
    appointment_id: int,
    appointment_data: schemas.AppointmentUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update an appointment."""
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        return R.empty()

    old_values = {
        "patient_id": appointment.patient_id, "doctor_id": appointment.doctor_id,
        "scheduled_datetime": appointment.scheduled_datetime,
        "duration_minutes": appointment.duration_minutes,
        "reason": appointment.reason, "status": appointment.status.value,
        "notes": appointment.notes,
    }

    if appointment_data.scheduled_datetime or appointment_data.doctor_id or appointment_data.duration_minutes:
        new_datetime = appointment_data.scheduled_datetime or appointment.scheduled_datetime
        new_doctor_id = appointment_data.doctor_id or appointment.doctor_id
        new_duration = appointment_data.duration_minutes or appointment.duration_minutes
        appointment_end = new_datetime + timedelta(minutes=new_duration)

        conflict = db.query(models.Appointment).filter(
            and_(
                models.Appointment.id != appointment_id,
                models.Appointment.doctor_id == new_doctor_id,
                models.Appointment.status.in_([AppointmentStatusEnum.SCHEDULED, AppointmentStatusEnum.CONFIRMED]),
                or_(
                    and_(
                        models.Appointment.scheduled_datetime < appointment_end,
                        models.Appointment.scheduled_datetime +
                        func.cast(models.Appointment.duration_minutes, func.Integer) *
                        func.interval("1 minute") > new_datetime,
                    )
                ),
            )
        ).first()
        if conflict:
            raise AppError(E.APPOINTMENT_CONFLICT, "Doctor has a conflicting appointment at this time")

    update_data = appointment_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(appointment, field, value)

    db.commit()
    db.refresh(appointment)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "appointments", appointment.id,
            old_values, update_data, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for appointments: %s", exc)

    return R.ok(appointment)


@router.delete("/{appointment_id}", response_model=schemas.StandardResponse[None])
async def delete_appointment(
    appointment_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_DELETE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Delete an appointment."""
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        return R.empty()

    if appointment.status in [AppointmentStatusEnum.COMPLETED, AppointmentStatusEnum.IN_PROGRESS]:
        raise AppError(E.VALIDATION, "Cannot delete completed or in-progress appointment")

    old_values = {
        "appointment_id": appointment.appointment_id,
        "patient_id": appointment.patient_id,
        "doctor_id": appointment.doctor_id,
        "scheduled_datetime": appointment.scheduled_datetime,
        "status": appointment.status.value,
    }

    db.delete(appointment)
    db.commit()

    try:
        audit.AuditLogger.log_delete(
            db, current_user.id, "appointments", appointment_id,
            old_values, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for appointments: %s", exc)

    return R.ok()


from pydantic import BaseModel as _BaseModel


class _AppointmentStatusBody(_BaseModel):
    status: AppointmentStatusEnum


@router.put("/{appointment_id}/status", response_model=schemas.StandardResponse[schemas.Appointment])
async def update_appointment_status(
    appointment_id: int,
    payload: _AppointmentStatusBody,
    current_user: models.User = Depends(perms.require_permission(perms.APPOINTMENTS_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update appointment status. Accepts ``{ "status": "<enum value>" }`` JSON body."""
    appointment = db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    if not appointment:
        return R.empty()

    old_status = appointment.status
    appointment.status = payload.status
    db.commit()
    db.refresh(appointment)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "appointments", appointment.id,
            {"status": old_status.value}, {"status": payload.status.value}, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for appointments: %s", exc)

    return R.ok(appointment)
