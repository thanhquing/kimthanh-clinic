"""
Public Booking Schemas - Schema cho đặt lịch khám online (không cần đăng nhập).
"""
from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel


class PaymentIntentResponse(BaseModel):
    """Thông tin payment intent VietQR trả về cho FE."""
    intent_id: str
    appointment_id: str
    amount: float
    bank_id: str
    account_number: str
    account_name: str
    memo: str
    status: str          # pending | paid | expired | cancelled
    vietqr_url: str      # img.vietqr.io deep-link
    expires_at: datetime

    class Config:
        from_attributes = True


class PatientLookupRequest(BaseModel):
    """Yêu cầu tra cứu bệnh nhân theo SĐT."""
    phone: str  # SĐT để tra cứu bệnh nhân cũ


class PatientLookupResponse(BaseModel):
    """Kết quả tra cứu bệnh nhân."""
    found: bool
    patient_id: Optional[int] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None


class PublicDoctorResponse(BaseModel):
    """Thông tin bác sĩ hiển thị công khai."""
    id: int
    doctor_id: str
    first_name: str
    last_name: str
    specialization: str
    consultation_fee: float

    class Config:
        from_attributes = True


class TimeSlot(BaseModel):
    """Khung giờ khám."""
    time: str           # "07:00"
    available: bool
    period: str         # "morning" or "afternoon"


class AvailableSlotsResponse(BaseModel):
    """Danh sách khung giờ còn trống của bác sĩ."""
    doctor_id: int
    doctor_name: str
    date: date
    slots: list[TimeSlot]


class PublicBookingCreate(BaseModel):
    """Dữ liệu đặt lịch khám từ bệnh nhân."""
    # Thông tin bệnh nhân
    patient_phone: str
    patient_first_name: str
    patient_last_name: str
    patient_dob: date
    patient_gender: str  # male, female, other
    patient_address: str
    # ID bệnh nhân cũ (nếu đã tra cứu)
    existing_patient_id: Optional[int] = None
    # Thông tin đặt lịch
    doctor_id: int
    scheduled_date: date
    scheduled_time: str  # "07:00"
    symptoms: str
    payment_method: str  # "ONLINE" or "AT_CLINIC"


class PublicBookingResponse(BaseModel):
    """Kết quả đặt lịch khám thành công."""
    success: bool
    booking_id: str        # appointment_id like "APT-xxxx"
    queue_number: str      # "KT-102"
    queue_type: str        # "PRIORITY" or "NORMAL"
    doctor_name: str
    scheduled_datetime: datetime
    consultation_fee: float
    is_paid: bool
    qr_code_base64: str
    payment_intent: Optional[PaymentIntentResponse] = None


class AppointmentLookupResponse(BaseModel):
    """Thông tin lịch hẹn công khai (non-PHI) — dùng cho share link / page refresh."""
    booking_id: str
    queue_number: str
    queue_type: str        # "PRIORITY" or "NORMAL"
    doctor_name: str
    scheduled_datetime: datetime
    consultation_fee: float
    is_paid: bool
    payment_intent: Optional[PaymentIntentResponse] = None
