"""
Public Booking Router - API đặt lịch khám công khai (không cần đăng nhập).

Endpoints:
- GET  /public/specializations    : Danh sách chuyên khoa
- GET  /public/doctors            : Danh sách bác sĩ (lọc theo chuyên khoa)
- GET  /public/slots              : Khung giờ trống
- POST /public/patient-lookup     : Tra cứu bệnh nhân cũ
- POST /public/booking/create     : Đặt lịch khám mới
"""
from typing import List, Optional
from datetime import datetime, timedelta, date, time
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_

from backend import models
from backend.core.database import get_db
from backend.core.security import generate_appointment_id, generate_patient_id
from backend.core.queue_service import generate_queue_number, generate_booking_qr
from backend.models.appointment import AppointmentStatusEnum
from backend.models.patient import GenderEnum
from backend.schemas.public_booking import (
    PatientLookupRequest,
    PatientLookupResponse,
    PublicDoctorResponse,
    TimeSlot,
    AvailableSlotsResponse,
    PublicBookingCreate,
    PublicBookingResponse,
)
from backend.schemas.lead import LeadCreate, LeadResponse

router = APIRouter(prefix="/public", tags=["Public Booking"])


# -- Khung giờ khám mặc định --
MORNING_SLOTS_START = time(7, 0)
MORNING_SLOTS_END = time(11, 30)
AFTERNOON_SLOTS_START = time(13, 30)
AFTERNOON_SLOTS_END = time(17, 0)
SLOT_DURATION_MINUTES = 30


def _generate_time_slots() -> list[dict]:
    """Sinh danh sách khung giờ khám trong ngày (buổi sáng + buổi chiều)."""
    slots: list[dict] = []

    # Buổi sáng: 07:00 - 11:30
    current = datetime.combine(date.today(), MORNING_SLOTS_START)
    end_morning = datetime.combine(date.today(), MORNING_SLOTS_END)
    while current <= end_morning:
        slots.append({
            "time": current.strftime("%H:%M"),
            "period": "morning",
        })
        current += timedelta(minutes=SLOT_DURATION_MINUTES)

    # Buổi chiều: 13:30 - 17:00
    current = datetime.combine(date.today(), AFTERNOON_SLOTS_START)
    end_afternoon = datetime.combine(date.today(), AFTERNOON_SLOTS_END)
    while current <= end_afternoon:
        slots.append({
            "time": current.strftime("%H:%M"),
            "period": "afternoon",
        })
        current += timedelta(minutes=SLOT_DURATION_MINUTES)

    return slots


# ---------------------------------------------------------------------------
# 1. GET /public/specializations
# ---------------------------------------------------------------------------
@router.get("/specializations", response_model=List[str])
async def get_specializations(db: Session = Depends(get_db)):
    """Trả về danh sách chuyên khoa từ các bác sĩ đang hoạt động."""
    rows = (
        db.query(models.Doctor.specialization)
        .filter(models.Doctor.is_active == True)
        .distinct()
        .all()
    )
    return sorted([row[0] for row in rows])


# ---------------------------------------------------------------------------
# 2. GET /public/doctors?specialization=xxx
# ---------------------------------------------------------------------------
@router.get("/doctors", response_model=List[PublicDoctorResponse])
async def get_doctors(
    specialization: Optional[str] = Query(None, description="Lọc theo chuyên khoa"),
    db: Session = Depends(get_db),
):
    """Trả về danh sách bác sĩ đang hoạt động, có thể lọc theo chuyên khoa."""
    query = db.query(models.Doctor).filter(models.Doctor.is_active == True)

    if specialization:
        query = query.filter(models.Doctor.specialization == specialization)

    doctors = query.order_by(models.Doctor.first_name).all()
    return doctors


# ---------------------------------------------------------------------------
# 3. GET /public/slots?doctor_id=xxx&date=yyyy-mm-dd
# ---------------------------------------------------------------------------
@router.get("/slots", response_model=AvailableSlotsResponse)
async def get_available_slots(
    doctor_id: int = Query(..., description="ID bác sĩ"),
    date: date = Query(..., description="Ngày cần xem (yyyy-mm-dd)"),
    db: Session = Depends(get_db),
):
    """Trả về khung giờ trống của bác sĩ trong ngày chỉ định."""
    # Kiểm tra bác sĩ tồn tại
    doctor = (
        db.query(models.Doctor)
        .filter(models.Doctor.id == doctor_id, models.Doctor.is_active == True)
        .first()
    )
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy bác sĩ hoặc bác sĩ không hoạt động",
        )

    # Lấy các lịch hẹn đã đặt trong ngày
    start_dt = datetime.combine(date, datetime.min.time())
    end_dt = datetime.combine(date, datetime.max.time())

    existing_appointments = (
        db.query(models.Appointment)
        .filter(
            and_(
                models.Appointment.doctor_id == doctor_id,
                models.Appointment.scheduled_datetime >= start_dt,
                models.Appointment.scheduled_datetime <= end_dt,
                models.Appointment.status.in_([
                    AppointmentStatusEnum.SCHEDULED,
                    AppointmentStatusEnum.CONFIRMED,
                ]),
            )
        )
        .all()
    )

    # Tập hợp các giờ đã bận
    booked_times: set[str] = set()
    for appt in existing_appointments:
        booked_times.add(appt.scheduled_datetime.strftime("%H:%M"))

    # Sinh danh sách slot và đánh dấu available
    all_slots = _generate_time_slots()
    time_slots = [
        TimeSlot(
            time=s["time"],
            available=s["time"] not in booked_times,
            period=s["period"],
        )
        for s in all_slots
    ]

    return AvailableSlotsResponse(
        doctor_id=doctor.id,
        doctor_name=f"{doctor.first_name} {doctor.last_name}",
        date=date,
        slots=time_slots,
    )


# ---------------------------------------------------------------------------
# 4. POST /public/patient-lookup
# ---------------------------------------------------------------------------
@router.post("/patient-lookup", response_model=PatientLookupResponse)
async def patient_lookup(
    payload: PatientLookupRequest,
    db: Session = Depends(get_db),
):
    """Tra cứu bệnh nhân cũ theo số điện thoại."""
    patient = (
        db.query(models.Patient)
        .filter(models.Patient.phone == payload.phone)
        .first()
    )

    if not patient:
        return PatientLookupResponse(found=False)

    return PatientLookupResponse(
        found=True,
        patient_id=patient.id,
        first_name=patient.first_name,
        last_name=patient.last_name,
        date_of_birth=patient.date_of_birth,
        gender=patient.gender.value if patient.gender else None,
    )


# ---------------------------------------------------------------------------
# 5. POST /public/booking/create
# ---------------------------------------------------------------------------
@router.post("/booking/create", response_model=PublicBookingResponse, status_code=201)
async def create_booking(
    booking: PublicBookingCreate,
    db: Session = Depends(get_db),
):
    """Tạo lịch hẹn khám mới từ trang đặt lịch công khai.

    - Nếu có existing_patient_id → dùng bệnh nhân cũ
    - Nếu không → tạo bệnh nhân mới
    - Sinh queue_number, mã QR
    """
    # --- Xác định bệnh nhân ---
    if booking.existing_patient_id:
        patient = (
            db.query(models.Patient)
            .filter(models.Patient.id == booking.existing_patient_id)
            .first()
        )
        if not patient:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy bệnh nhân với ID đã cung cấp",
            )
    else:
        # Tạo bệnh nhân mới
        try:
            gender_enum = GenderEnum(booking.patient_gender)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Giới tính không hợp lệ: {booking.patient_gender}. Chấp nhận: male, female, other",
            )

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
        db.flush()  # Lấy patient.id mà chưa commit

    # --- Kiểm tra bác sĩ ---
    doctor = (
        db.query(models.Doctor)
        .filter(models.Doctor.id == booking.doctor_id, models.Doctor.is_active == True)
        .first()
    )
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy bác sĩ hoặc bác sĩ không hoạt động",
        )

    # --- Tạo scheduled_datetime ---
    try:
        hour, minute = map(int, booking.scheduled_time.split(":"))
        scheduled_dt = datetime.combine(
            booking.scheduled_date, time(hour, minute)
        )
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Định dạng giờ không hợp lệ: {booking.scheduled_time}. Cần dạng HH:MM",
        )

    # --- Kiểm tra trùng lịch ---
    conflict = (
        db.query(models.Appointment)
        .filter(
            and_(
                models.Appointment.doctor_id == booking.doctor_id,
                models.Appointment.scheduled_datetime == scheduled_dt,
                models.Appointment.status.in_([
                    AppointmentStatusEnum.SCHEDULED,
                    AppointmentStatusEnum.CONFIRMED,
                ]),
            )
        )
        .first()
    )
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Khung giờ này đã được đặt. Vui lòng chọn khung giờ khác.",
        )

    # --- Xác định queue_type dựa trên payment_method ---
    # Thanh toán online → ưu tiên (PRIORITY), tại phòng khám → bình thường (NORMAL)
    queue_type = "PRIORITY" if booking.payment_method == "ONLINE" else "NORMAL"
    is_paid = booking.payment_method == "ONLINE"

    # --- Sinh queue_number ---
    queue_number = generate_queue_number(db)

    # --- Sinh appointment_id ---
    appointment_id = generate_appointment_id()

    # --- Tạo Appointment ---
    db_appointment = models.Appointment(
        appointment_id=appointment_id,
        patient_id=patient.id,
        doctor_id=doctor.id,
        scheduled_datetime=scheduled_dt,
        duration_minutes=SLOT_DURATION_MINUTES,
        reason=booking.symptoms,
        status=AppointmentStatusEnum.SCHEDULED,
        booking_channel='WEB',
        is_paid=is_paid,
        queue_type=queue_type,
        queue_number=queue_number,
        symptoms=booking.symptoms,
    )

    db.add(db_appointment)
    db.commit()
    db.refresh(db_appointment)

    # --- Sinh QR code ---
    qr_code = generate_booking_qr(appointment_id)

    return PublicBookingResponse(
        success=True,
        booking_id=appointment_id,
        queue_number=queue_number,
        queue_type=queue_type,
        doctor_name=f"{doctor.first_name} {doctor.last_name}",
        scheduled_datetime=scheduled_dt,
        consultation_fee=doctor.consultation_fee or 0.0,
        is_paid=is_paid,
        qr_code_base64=qr_code,
    )


# ---------------------------------------------------------------------------
# 6. POST /public/leads — Marketing lead form (landing page contact)
# ---------------------------------------------------------------------------
@router.post("/leads", response_model=LeadResponse, status_code=201)
async def create_lead(payload: LeadCreate, db: Session = Depends(get_db)):
    """Ghi nhận thông tin liên hệ từ form trên trang landing.

    Public endpoint, không cần đăng nhập. Rate limit đã áp dụng ở middleware.
    """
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
    return lead
