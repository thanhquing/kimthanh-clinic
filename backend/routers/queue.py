import logging
from fastapi import APIRouter, Depends, BackgroundTasks, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List
from datetime import datetime

from backend import models, audit
from backend.core.database import get_db
from backend.core.websocket import manager
from backend.core import permissions as perms
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend.models.appointment import Appointment, AppointmentStatusEnum
from backend.models.doctor import Doctor
from backend.schemas.common import StandardResponse
from backend.schemas.queue import RoomDisplayResponse, QueuePatientBase, CallNextRequest, NoShowRequest

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin/queue", tags=["queue"])


@router.get("/room-display", response_model=StandardResponse[RoomDisplayResponse])
def get_room_display(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        return R.empty()

    doctor_name = f"{doctor.last_name} {doctor.first_name}".strip()

    now = datetime.now()
    start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    end_of_day = now.replace(hour=23, minute=59, second=59, microsecond=999999)

    appointments = db.query(Appointment).filter(
        Appointment.doctor_id == doctor_id,
        Appointment.scheduled_datetime >= start_of_day,
        Appointment.scheduled_datetime <= end_of_day,
        or_(
            Appointment.status == AppointmentStatusEnum.IN_PROGRESS,
            (Appointment.status == AppointmentStatusEnum.SCHEDULED) & (Appointment.check_in_time.isnot(None)),
        ),
    ).all()

    current_patient = None
    waiting_patients_raw = []

    for appt in appointments:
        patient_full_name = f"{appt.patient.last_name} {appt.patient.first_name}".strip()
        queue_patient = QueuePatientBase(
            appointment_id=appt.appointment_id,
            appointment_pk=appt.id,
            patient_pk=appt.patient_id,
            patient_name=patient_full_name,
            queue_number=appt.queue_number,
            queue_type=appt.queue_type,
            status=appt.status.value,
            check_in_time=appt.check_in_time,
            gender=appt.patient.gender,
            date_of_birth=appt.patient.date_of_birth,
            blood_group=appt.patient.blood_group,
            allergies=appt.patient.allergies,
            medical_history=appt.patient.medical_history,
            phone=appt.patient.phone,
            reason=appt.reason,
            symptoms=appt.symptoms,
        )
        if appt.status == AppointmentStatusEnum.IN_PROGRESS:
            current_patient = queue_patient
        else:
            waiting_patients_raw.append(queue_patient)

    waiting_patients_sorted = sorted(
        waiting_patients_raw,
        key=lambda x: (
            0 if x.queue_type == "PRIORITY" else 1,
            x.check_in_time.timestamp() if x.check_in_time else float("inf"),
        ),
    )

    return R.ok(RoomDisplayResponse(
        doctor_name=doctor_name,
        current_patient=current_patient,
        waiting_patients=waiting_patients_sorted[:10],
    ))


@router.post("/call-next", response_model=StandardResponse[dict])
def call_next_patient(
    req: CallNextRequest,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(perms.require_permission(perms.QUEUE_CALL_NEXT)),
    db: Session = Depends(get_db),
    request: Request = None,
):
    # RBAC-03: a doctor may only call next for their own room.
    perms.assert_doctor_owns(current_user, req.doctor_id)

    now = datetime.now()
    start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    end_of_day = now.replace(hour=23, minute=59, second=59, microsecond=999999)

    current_appt = db.query(Appointment).filter(
        Appointment.doctor_id == req.doctor_id,
        Appointment.scheduled_datetime >= start_of_day,
        Appointment.scheduled_datetime <= end_of_day,
        Appointment.status == AppointmentStatusEnum.IN_PROGRESS,
    ).first()

    if current_appt:
        current_appt.status = AppointmentStatusEnum.COMPLETED

    waiting_appts = db.query(Appointment).filter(
        Appointment.doctor_id == req.doctor_id,
        Appointment.scheduled_datetime >= start_of_day,
        Appointment.scheduled_datetime <= end_of_day,
        Appointment.status == AppointmentStatusEnum.SCHEDULED,
        Appointment.check_in_time.isnot(None),
    ).all()

    waiting_appts_sorted = sorted(
        waiting_appts,
        key=lambda x: (
            0 if x.queue_type == "PRIORITY" else 1,
            x.check_in_time.timestamp() if x.check_in_time else float("inf"),
        ),
    )

    next_patient = None
    if waiting_appts_sorted:
        next_appt = waiting_appts_sorted[0]
        next_appt.status = AppointmentStatusEnum.IN_PROGRESS
        next_patient = QueuePatientBase(
            appointment_id=next_appt.appointment_id,
            appointment_pk=next_appt.id,
            patient_pk=next_appt.patient_id,
            patient_name=f"{next_appt.patient.last_name} {next_appt.patient.first_name}".strip(),
            queue_number=next_appt.queue_number,
            queue_type=next_appt.queue_type,
            status=next_appt.status.value,
            check_in_time=next_appt.check_in_time,
            gender=next_appt.patient.gender,
            date_of_birth=next_appt.patient.date_of_birth,
            blood_group=next_appt.patient.blood_group,
            allergies=next_appt.patient.allergies,
            medical_history=next_appt.patient.medical_history,
            phone=next_appt.patient.phone,
            reason=next_appt.reason,
            symptoms=next_appt.symptoms,
        )

    db.commit()

    try:
        user_id = current_user.id if current_user else None
        if current_appt:
            audit.AuditLogger.log_update(
                db, user_id, "appointments", current_appt.id,
                {"status": AppointmentStatusEnum.IN_PROGRESS.value},
                {"status": AppointmentStatusEnum.COMPLETED.value},
                request,
            )
        if next_patient and waiting_appts_sorted:
            audit.AuditLogger.log_update(
                db, user_id, "appointments", waiting_appts_sorted[0].id,
                {"status": AppointmentStatusEnum.SCHEDULED.value},
                {"status": AppointmentStatusEnum.IN_PROGRESS.value},
                request,
            )
    except Exception as exc:
        logger.error("Audit logging failed for queue call-next: %s", exc)

    background_tasks.add_task(manager.broadcast_queue_update, req.doctor_id)

    return R.ok({"next_patient": next_patient})


@router.post("/no-show", response_model=StandardResponse[dict])
def mark_no_show(
    req: NoShowRequest,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(perms.require_permission(perms.QUEUE_MARK_NO_SHOW)),
    db: Session = Depends(get_db),
    request: Request = None,
):
    appt = db.query(Appointment).filter(Appointment.appointment_id == req.appointment_id).first()
    if not appt:
        return R.empty()

    old_status = appt.status.value
    appt.status = AppointmentStatusEnum.CANCELLED
    db.commit()

    try:
        user_id = current_user.id if current_user else None
        audit.AuditLogger.log_update(
            db, user_id, "appointments", appt.id,
            {"status": old_status},
            {"status": AppointmentStatusEnum.CANCELLED.value},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for queue no-show: %s", exc)

    background_tasks.add_task(manager.broadcast_queue_update, appt.doctor_id)

    return R.ok({})
