"""ClinicSettings — single-row table storing global clinic configuration.

Only one row should ever exist (id=1). The `core.clinic_settings.get_or_create()` helper
ensures this invariant and seeds defaults from `settings.VIETQR_*` on first read.

Working hours are stored as JSON: list of 7 dicts (Mon..Sun), each:
    {"open": bool, "start": "HH:MM", "end": "HH:MM"}
"""
from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from backend.core.database import Base


class ClinicSettings(Base):
    __tablename__ = "clinic_settings"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False, default="Phòng khám KimThanh")
    hotline = Column(String(30), nullable=False, default="1900 1234")
    address = Column(Text, nullable=False, default="")
    working_hours = Column(JSONB, nullable=False, default=list)  # 7-day array
    slot_duration_minutes = Column(Integer, nullable=False, default=30)
    queue_prefix = Column(String(10), nullable=False, default="KT")
    marquee_text = Column(Text, nullable=False, default="")

    # VietQR bank account
    vietqr_bank_id = Column(String(20), nullable=False, default="MB")
    vietqr_account_number = Column(String(30), nullable=False, default="")
    vietqr_account_name = Column(String(100), nullable=False, default="")

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    updated_by_user_id = Column(Integer, nullable=True)
