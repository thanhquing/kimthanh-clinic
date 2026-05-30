"""Schemas for TASK-UI-19 Settings — Clinic, Services, Notification config."""
from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field, field_validator


# ── Working hours ────────────────────────────────────────────────────────────

class WorkingHourDay(BaseModel):
    """One row in the 7-day working-hours array (Mon=0..Sun=6)."""
    open: bool = True
    start: str = Field(default="07:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end: str = Field(default="17:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")

    @field_validator("end")
    @classmethod
    def end_after_start(cls, v: str, info):
        start = info.data.get("start")
        if start and v <= start:
            raise ValueError("end must be after start")
        return v


# ── Clinic Settings ─────────────────────────────────────────────────────────

class ClinicSettingsRead(BaseModel):
    name: str
    hotline: str
    address: str
    working_hours: List[WorkingHourDay] = Field(default_factory=list)
    slot_duration_minutes: int
    queue_prefix: str
    marquee_text: str
    vietqr_bank_id: str
    vietqr_account_number: str
    vietqr_account_name: str
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ClinicSettingsUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    hotline: Optional[str] = Field(None, max_length=30)
    address: Optional[str] = Field(None, max_length=2000)
    working_hours: Optional[List[WorkingHourDay]] = None
    slot_duration_minutes: Optional[int] = Field(None, ge=5, le=240)
    queue_prefix: Optional[str] = Field(None, min_length=1, max_length=10)
    marquee_text: Optional[str] = Field(None, max_length=1000)
    vietqr_bank_id: Optional[str] = Field(None, max_length=20)
    vietqr_account_number: Optional[str] = Field(None, max_length=30)
    vietqr_account_name: Optional[str] = Field(None, max_length=100)


# ── Services ────────────────────────────────────────────────────────────────

class ServiceBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    price: float = Field(ge=0)
    is_active: bool = True


class ServiceCreate(ServiceBase):
    pass


class ServiceUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    price: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None


class ServiceRead(ServiceBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Notification Config ─────────────────────────────────────────────────────

class NotificationConfigRead(BaseModel):
    sms_enabled: bool
    sms_provider: Optional[str] = None
    sms_api_key_masked: Optional[str] = None  # only last 4 chars
    sms_sender_name: Optional[str] = None
    sms_template_appointment: str

    zalo_enabled: bool
    zalo_oa_id: Optional[str] = None
    zalo_access_token_masked: Optional[str] = None
    zalo_template_appointment: str

    email_enabled: bool
    email_template_appointment_subject: str
    email_template_appointment_body: str

    updated_at: Optional[datetime] = None


class NotificationConfigUpdate(BaseModel):
    sms_enabled: Optional[bool] = None
    sms_provider: Optional[str] = Field(None, max_length=50)
    sms_api_key: Optional[str] = None  # set to non-null replace; empty string = clear
    sms_sender_name: Optional[str] = Field(None, max_length=50)
    sms_template_appointment: Optional[str] = Field(None, max_length=1000)

    zalo_enabled: Optional[bool] = None
    zalo_oa_id: Optional[str] = Field(None, max_length=50)
    zalo_access_token: Optional[str] = None
    zalo_template_appointment: Optional[str] = Field(None, max_length=1000)

    email_enabled: Optional[bool] = None
    email_template_appointment_subject: Optional[str] = Field(None, max_length=200)
    email_template_appointment_body: Optional[str] = Field(None, max_length=5000)
