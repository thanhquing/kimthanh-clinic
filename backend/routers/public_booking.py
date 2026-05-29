"""
Public Booking Router - API đặt lịch khám công khai (không cần đăng nhập).

Endpoints:
- GET  /public/specializations          : Danh sách chuyên khoa
- GET  /public/doctors                  : Danh sách bác sĩ (lọc theo chuyên khoa)
- GET  /public/slots                    : Khung giờ trống
- POST /public/patient-lookup           : Tra cứu bệnh nhân cũ
- POST /public/booking/create           : Đặt lịch khám mới
- GET  /public/payments/intent/{id}     : Trạng thái payment intent (polling)
"""
from typing import List, Optional
from datetime import datetime, timedelta, date, time
import secrets
from fastapi import APIRouter, Depends, Query, Request, Path
from sqlalchemy.orm import Session
from sqlalchemy import and_
from urllib.parse import quote

from backend import models
from backend.core.database import get_db
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend.core.security import generate_appointment_id, generate_patient_id
from backend.core.queue_service import generate_queue_number, generate_booking_qr
from backend.models.appointment import AppointmentStatusEnum
from backend.models.billing import PaymentIntent, PaymentIntentStatusEnum
from backend.models.patient import GenderEnum
from backend.schemas.common import StandardResponse
from backend.schemas.public_booking import (
    PatientLookupRequest,
    PatientLookupResponse,
    PublicDoctorResponse,
    TimeSlot,
    AvailableSlotsResponse,
    PublicBookingCreate,
    PublicBookingResponse,
    PaymentIntentResponse,
    AppointmentLookupResponse,
)
from backend.schemas.lead import LeadCreate, LeadResponse
from backend.core.rate_limiter import (
    check_booking_rate_limit,
    check_lookup_rate_limit,
    check_intent_poll_rate_limit,
    check_leads_rate_limit,
    check_appt_lookup_rate_limit,
)
from backend.core.turnstile import check_turnstile
from backend.core.config import settings


def _generate_intent_id() -> str:
    return "PI-" + secrets.token_hex(6).upper()


def _build_vietqr_url(bank_id: str, account_number: str, amount: float, memo: str, account_name: str) -> str:
    return (
        f"https://img.vietqr.io/image/{bank_id}-{account_number}-print.png"
        f"?amount={int(amount)}"
        f"&addInfo={quote(memo)}"
        f"&accountName={quote(account_name)}"
    )


def _intent_to_response(intent: PaymentIntent) -> PaymentIntentResponse:
    return PaymentIntentResponse(
        intent_id=intent.intent_id,
        appointment_id=intent.appointment_id,
        amount=intent.amount,
        bank_id=intent.bank_id,
        account_number=intent.account_number,
        account_name=intent.account_name,
        memo=intent.memo,
        status=intent.status.value,
        vietqr_url=_build_vietqr_url(
            intent.bank_id, intent.account_number,
            intent.amount, intent.memo, intent.account_name,
        ),
        expires_at=intent.expires_at,
    )


def _get_bank_config() -> tuple[str, str, str]:
    """Read bank config from settings (will later read from clinic_settings DB row)."""
    return settings.VIETQR_BANK_ID, settings.VIETQR_ACCOUNT_NUMBER, settings.VIETQR_ACCOUNT_NAME

router = APIRouter(prefix="/public", tags=["Public Booking"])


MORNING_SLOTS_START = time(7, 0)
MORNING_SLOTS_END = time(11, 30)
AFTERNOON_SLOTS_START = time(13, 30)
AFTERNOON_SLOTS_END = time(17, 0)
SLOT_DURATION_MINUTES = 30


def _generate_time_slots() -> list[dict]:
    """Sinh danh sách khung giờ khám trong ngày (buổi sáng + buổi chiều)."""
    slots: list[dict] = []

    current = datetime.combine(date.today(), MORNING_SLOTS_START)
    end_morning = datetime.combine(date.today(), MORNING_SLOTS_END)
    while current <= end_morning:
        slots.append({"time": current.strftime("%H:%M"), "period": "morning"})
        current += timedelta(minutes=SLOT_DURATION_MINUTES)

    current = datetime.combine(date.today(), AFTERNOON_SLOTS_START)
    end_afternoon = datetime.combine(date.today(), AFTERNOON_SLOTS_END)
    while current <= end_afternoon:
        slots.append({"time": current.strftime("%H:%M"), "period": "afternoon"})
        current += timedelta(minutes=SLOT_DURATION_MINUTES)

    return slots


@router.get("/specializations", response_model=StandardResponse[List[str]])
async def get_specializations(db: Session = Depends(get_db)):
    """Trả về danh sách chuyên khoa từ các bác sĩ đang hoạt động."""
    rows = (
        db.query(models.Doctor.specialization)
        .filter(models.Doctor.is_active == True)
        .distinct()
        .all()
    )
    return R.ok(sorted([row[0] for row in rows]))


@router.get("/doctors", response_model=StandardResponse[List[PublicDoctorResponse]])
async def get_doctors(
    specialization: Optional[str] = Query(None, description="Lọc theo chuyên khoa"),
    db: Session = Depends(get_db),
):
    """Trả về danh sách bác sĩ đang hoạt động, có thể lọc theo chuyên khoa."""
    query = db.query(models.Doctor).filter(models.Doctor.is_active == True)

    if specialization:
        query = query.filter(models.Doctor.specialization == specialization)

    return R.ok(query.order_by(models.Doctor.first_name).all())


@router.get("/slots", response_model=StandardResponse[AvailableSlotsResponse])
async def get_available_slots(
    doctor_id: int = Query(..., description="ID bác sĩ"),
    date: date = Query(..., description="Ngày cần xem (yyyy-mm-dd)"),
    db: Session = Depends(get_db),
):
    """Trả về khung giờ trống của bác sĩ trong ngày chỉ định."""
    doctor = (
        db.query(models.Doctor)
        .filter(models.Doctor.id == doctor_id, models.Doctor.is_active == True)
        .first()
    )
    if not doctor:
        return R.empty()

    start_dt = datetime.combine(date, datetime.min.time())
    end_dt = datetime.combine(date, datetime.max.time())

    existing_appointments = (
        db.query(models.Appointment)
        .filter(
            and_(
                models.Appointment.doctor_id == doctor_id,
                models.Appointment.scheduled_datetime >= start_dt,
                models.Appointment.scheduled_datetime <= end_dt,
                models.Appointment.status.in_([AppointmentStatusEnum.SCHEDULED, AppointmentStatusEnum.CONFIRMED]),
            )
        )
        .all()
    )

    booked_times: set[str] = {appt.scheduled_datetime.strftime("%H:%M") for appt in existing_appointments}

    all_slots = _generate_time_slots()
    time_slots = [
        TimeSlot(time=s["time"], available=s["time"] not in booked_times, period=s["period"])
        for s in all_slots
    ]

    return R.ok(AvailableSlotsResponse(
        doctor_id=doctor.id,
        doctor_name=f"{doctor.first_name} {doctor.last_name}",
        date=date,
        slots=time_slots,
    ))


@router.post("/patient-lookup", response_model=StandardResponse[PatientLookupResponse])
async def patient_lookup(
    payload: PatientLookupRequest,
    db: Session = Depends(get_db),
    _rl: None = Depends(check_lookup_rate_limit),
):
    """Tra cứu bệnh nhân cũ theo số điện thoại."""
    patient = db.query(models.Patient).filter(models.Patient.phone == payload.phone).first()

    if not patient:
        return R.ok(PatientLookupResponse(found=False))

    return R.ok(PatientLookupResponse(
        found=True,
        patient_id=patient.id,
        first_name=patient.first_name,
        last_name=patient.last_name,
        date_of_birth=patient.date_of_birth,
        gender=patient.gender.value if patient.gender else None,
    ))


@router.post("/booking/create", response_model=StandardResponse[PublicBookingResponse], status_code=201)
async def create_booking(
    booking: PublicBookingCreate,
    db: Session = Depends(get_db),
    request: Request = None,
    _rl: None = Depends(check_booking_rate_limit),
    _ts: None = Depends(check_turnstile),
):
    """Tạo lịch hẹn khám mới từ trang đặt lịch công khai."""
    if booking.existing_patient_id:
        patient = db.query(models.Patient).filter(models.Patient.id == booking.existing_patient_id).first()
        if not patient:
            raise AppError(E.VALIDATION, "Không tìm thấy bệnh nhân với ID đã cung cấp")
    else:
        try:
            gender_enum = GenderEnum(booking.patient_gender)
        except ValueError:
            raise AppError(E.VALIDATION, f"Giới tính không hợp lệ: {booking.patient_gender}. Chấp nhận: male, female, other")

        patient = models.Patient(
            patient_id=generate_patient_id(),
            first_name=booking.patient_first_name,
            last_name=booking.patient_last_name,
            date_of_birth=booking.patient_dob,
            gender=gender_enum,
            phone=booking.patient_phone,
            address=booking.patient_address,
        )
        db.add(patient)
        db.flush()

    doctor = db.query(models.Doctor).filter(
        models.Doctor.id == booking.doctor_id, models.Doctor.is_active == True
    ).first()
    if not doctor:
        raise AppError(E.VALIDATION, "Không tìm thấy bác sĩ hoặc bác sĩ không hoạt động")

    try:
        hour, minute = map(int, booking.scheduled_time.split(":"))
        scheduled_dt = datetime.combine(booking.scheduled_date, time(hour, minute))
    except (ValueError, TypeError):
        raise AppError(E.VALIDATION, f"Định dạng giờ không hợp lệ: {booking.scheduled_time}. Cần dạng HH:MM")

    conflict = db.query(models.Appointment).filter(
        and_(
            models.Appointment.doctor_id == booking.doctor_id,
            models.Appointment.scheduled_datetime == scheduled_dt,
            models.Appointment.status.in_([AppointmentStatusEnum.SCHEDULED, AppointmentStatusEnum.CONFIRMED]),
        )
    ).first()
    if conflict:
        raise AppError(E.APPOINTMENT_CONFLICT, "Khung giờ này đã được đặt. Vui lòng chọn khung giờ khác.")

    is_online = booking.payment_method == "ONLINE"
    queue_type = "PRIORITY" if is_online else "NORMAL"
    # ONLINE bookings start unpaid — confirmed after VietQR transfer is detected
    is_paid = False
    queue_number = generate_queue_number(db)
    appointment_id = generate_appointment_id()

    db_appointment = models.Appointment(
        appointment_id=appointment_id,
        patient_id=patient.id,
        doctor_id=doctor.id,
        scheduled_datetime=scheduled_dt,
        duration_minutes=SLOT_DURATION_MINUTES,
        reason=booking.symptoms,
        status=AppointmentStatusEnum.SCHEDULED,
        booking_channel="WEB",
        is_paid=is_paid,
        queue_type=queue_type,
        queue_number=queue_number,
        symptoms=booking.symptoms,
    )

    db.add(db_appointment)
    db.flush()  # get id without committing yet

    payment_intent = None
    if is_online:
        fee = doctor.consultation_fee or 0.0
        bank_id, account_number, account_name = _get_bank_config()
        intent_id = _generate_intent_id()
        db_intent = PaymentIntent(
            intent_id=intent_id,
            appointment_id=appointment_id,
            amount=fee,
            bank_id=bank_id,
            account_number=account_number,
            account_name=account_name,
            memo=appointment_id,
            status=PaymentIntentStatusEnum.PENDING,
            expires_at=datetime.utcnow() + timedelta(hours=settings.PAYMENT_INTENT_EXPIRY_HOURS),
        )
        db.add(db_intent)
        db.flush()
        payment_intent = _intent_to_response(db_intent)

    db.commit()
    db.refresh(db_appointment)

    qr_code = generate_booking_qr(appointment_id)

    return R.ok(PublicBookingResponse(
        success=True,
        booking_id=appointment_id,
        queue_number=queue_number,
        queue_type=queue_type,
        doctor_name=f"{doctor.first_name} {doctor.last_name}",
        scheduled_datetime=scheduled_dt,
        consultation_fee=doctor.consultation_fee or 0.0,
        is_paid=is_paid,
        qr_code_base64=qr_code,
        payment_intent=payment_intent,
    ))


@router.get(
    "/payments/intent/{intent_id}",
    response_model=StandardResponse[PaymentIntentResponse],
)
async def get_payment_intent(
    intent_id: str = Path(...),
    db: Session = Depends(get_db),
    _rl: None = Depends(check_intent_poll_rate_limit),
):
    """Lấy trạng thái payment intent — FE dùng để polling sau khi tạo lịch ONLINE."""
    intent = db.query(PaymentIntent).filter(PaymentIntent.intent_id == intent_id).first()
    if not intent:
        raise AppError(E.NOT_FOUND, "Không tìm thấy payment intent")

    # Auto-expire if past expiry
    if intent.status == PaymentIntentStatusEnum.PENDING and datetime.utcnow() > intent.expires_at:
        intent.status = PaymentIntentStatusEnum.EXPIRED
        db.commit()
        db.refresh(intent)

    return R.ok(_intent_to_response(intent))


@router.get(
    "/appointments/{appointment_id}",
    response_model=StandardResponse[AppointmentLookupResponse],
)
async def get_appointment_by_code(
    appointment_id: str = Path(..., description="Mã lịch hẹn (VD: APT-xxxx)"),
    db: Session = Depends(get_db),
    _rl: None = Depends(check_appt_lookup_rate_limit),
):
    """Tra cứu thông tin lịch hẹn công khai theo mã — dùng cho share link & page refresh."""
    appt = (
        db.query(models.Appointment)
        .filter(models.Appointment.appointment_id == appointment_id)
        .first()
    )
    if not appt:
        raise AppError(E.NOT_FOUND, "Không tìm thấy lịch hẹn")

    doctor = db.query(models.Doctor).filter(models.Doctor.id == appt.doctor_id).first()
    doctor_name = f"{doctor.first_name} {doctor.last_name}" if doctor else "N/A"

    intent = (
        db.query(PaymentIntent)
        .filter(PaymentIntent.appointment_id == appointment_id)
        .first()
    )

    # Auto-expire stale pending intents
    if intent and intent.status == PaymentIntentStatusEnum.PENDING and datetime.utcnow() > intent.expires_at:
        intent.status = PaymentIntentStatusEnum.EXPIRED
        db.commit()
        db.refresh(intent)

    return R.ok(AppointmentLookupResponse(
        booking_id=appt.appointment_id,
        queue_number=appt.queue_number or "",
        queue_type=appt.queue_type or "NORMAL",
        doctor_name=doctor_name,
        scheduled_datetime=appt.scheduled_datetime,
        consultation_fee=doctor.consultation_fee if doctor else 0.0,
        is_paid=appt.is_paid,
        payment_intent=_intent_to_response(intent) if intent else None,
    ))


@router.post("/leads", response_model=StandardResponse[LeadResponse], status_code=201)
async def create_lead(
    payload: LeadCreate,
    db: Session = Depends(get_db),
    _rl: None = Depends(check_leads_rate_limit),
    _ts: None = Depends(check_turnstile),
):
    """Ghi nhận thông tin liên hệ từ form trên trang landing."""
    lead = models.Lead(
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=payload.email,
        message=payload.message,
        source=payload.source or "landing",
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return R.ok(lead)
