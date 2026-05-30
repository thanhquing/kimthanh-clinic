"""Single-row helpers cho ClinicSettings & NotificationConfig.

Idempotently fetch-or-create the singleton row (id=1) on first access. Seeds defaults
from `settings.VIETQR_*` and a sane working-hours layout (Mon–Sat open, Sun closed).
Other code paths only call ``get_clinic_settings(db)`` / ``get_notification_config(db)``
and never deal with the bootstrap branch directly.
"""
from typing import List
from sqlalchemy.orm import Session

from backend import models
from backend.core.config import settings


_DEFAULT_WORKING_HOURS: List[dict] = [
    {"open": True, "start": "07:00", "end": "17:00"},   # Mon
    {"open": True, "start": "07:00", "end": "17:00"},   # Tue
    {"open": True, "start": "07:00", "end": "17:00"},   # Wed
    {"open": True, "start": "07:00", "end": "17:00"},   # Thu
    {"open": True, "start": "07:00", "end": "17:00"},   # Fri
    {"open": True, "start": "07:00", "end": "12:00"},   # Sat
    {"open": False, "start": "07:00", "end": "17:00"},  # Sun
]


_DEFAULT_MARQUEE = (
    "📢 VUI LÒNG LẮNG NGHE GỌI TÊN VÀ CHUẨN BỊ HỒ SƠ Y TẾ  ·  "
    "Khi đến lượt, vui lòng vào phòng khám  ·  "
    "Mọi thắc mắc liên hệ quầy lễ tân  ·  "
)


def get_clinic_settings(db: Session) -> models.ClinicSettings:
    """Return the singleton ClinicSettings row, creating + seeding it on first call."""
    row = db.query(models.ClinicSettings).filter(models.ClinicSettings.id == 1).first()
    if row is None:
        row = models.ClinicSettings(
            id=1,
            name="Phòng khám KimThanh",
            hotline="1900 1234",
            address="",
            working_hours=_DEFAULT_WORKING_HOURS,
            slot_duration_minutes=30,
            queue_prefix="KT",
            marquee_text=_DEFAULT_MARQUEE,
            vietqr_bank_id=settings.VIETQR_BANK_ID,
            vietqr_account_number=settings.VIETQR_ACCOUNT_NUMBER,
            vietqr_account_name=settings.VIETQR_ACCOUNT_NAME,
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def get_notification_config(db: Session) -> models.NotificationConfig:
    """Return the singleton NotificationConfig row, creating it on first call."""
    row = db.query(models.NotificationConfig).filter(models.NotificationConfig.id == 1).first()
    if row is None:
        row = models.NotificationConfig(
            id=1,
            sms_template_appointment=(
                "Phòng khám {{clinic_name}} nhắc bạn: lịch khám với {{doctor}} "
                "lúc {{time}} ngày {{date}}. Vui lòng đến trước 15 phút."
            ),
            zalo_template_appointment=(
                "Lịch khám của bạn tại {{clinic_name}}: BS {{doctor}}, "
                "{{date}} {{time}}. Xem chi tiết trong app Zalo."
            ),
            email_template_appointment_subject="Xác nhận lịch hẹn — {{clinic_name}}",
            email_template_appointment_body=(
                "Xin chào {{patient_name}},\n\n"
                "Chúng tôi xác nhận lịch hẹn của bạn:\n"
                "- Bác sĩ: {{doctor}}\n"
                "- Thời gian: {{date}} {{time}}\n\n"
                "Cảm ơn bạn đã chọn {{clinic_name}}."
            ),
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def mask_secret(secret: str | None) -> str | None:
    """Show last 4 chars + bullets in front. None → None."""
    if not secret:
        return None
    if len(secret) <= 4:
        return "••••"
    return "••••" + secret[-4:]
