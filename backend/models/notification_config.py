"""NotificationConfig — single-row, stores adapter config + templates.

Like ClinicSettings, only one row exists (id=1). API keys stored encrypted-at-rest is
out-of-scope for MVP — they are masked on read via the schema layer.

Channels:
- SMS: provider-agnostic API key + sender name (target: eSMS / Stringee / etc.)
- Zalo OA: access_token + oa_id (target: zalo-cloudapi.com)
- Email: SMTP already configured in env, this table holds template + on/off

Templates support {{patient_name}}, {{doctor}}, {{date}}, {{time}}, {{clinic_name}}.
"""
from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime
from sqlalchemy.sql import func

from backend.core.database import Base


class NotificationConfig(Base):
    __tablename__ = "notification_config"

    id = Column(Integer, primary_key=True)

    # SMS
    sms_enabled = Column(Boolean, nullable=False, default=False)
    sms_provider = Column(String(50), nullable=True)  # 'esms', 'stringee', 'manual', ...
    sms_api_key = Column(Text, nullable=True)
    sms_sender_name = Column(String(50), nullable=True)
    sms_template_appointment = Column(Text, nullable=False, default="")

    # Zalo OA
    zalo_enabled = Column(Boolean, nullable=False, default=False)
    zalo_oa_id = Column(String(50), nullable=True)
    zalo_access_token = Column(Text, nullable=True)
    zalo_template_appointment = Column(Text, nullable=False, default="")

    # Email (SMTP already configured via env / settings)
    email_enabled = Column(Boolean, nullable=False, default=False)
    email_template_appointment_subject = Column(String(200), nullable=False, default="")
    email_template_appointment_body = Column(Text, nullable=False, default="")

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    updated_by_user_id = Column(Integer, nullable=True)
