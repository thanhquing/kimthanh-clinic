from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, field_validator


_TIME_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


class DoctorShiftBase(BaseModel):
    weekday: int = Field(..., ge=0, le=6, description="0=Mon, 6=Sun")
    start_time: str = Field(..., pattern=_TIME_PATTERN)
    end_time: str = Field(..., pattern=_TIME_PATTERN)
    note: Optional[str] = Field(None, max_length=200)

    @field_validator("end_time")
    @classmethod
    def end_after_start(cls, v: str, info) -> str:
        start = info.data.get("start_time")
        if start and v <= start:
            raise ValueError("end_time must be after start_time")
        return v


class DoctorShiftCreate(DoctorShiftBase):
    pass


class DoctorShiftUpdate(BaseModel):
    weekday: Optional[int] = Field(None, ge=0, le=6)
    start_time: Optional[str] = Field(None, pattern=_TIME_PATTERN)
    end_time: Optional[str] = Field(None, pattern=_TIME_PATTERN)
    note: Optional[str] = Field(None, max_length=200)


class DoctorShift(DoctorShiftBase):
    id: int
    doctor_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class DoctorStats(BaseModel):
    """Aggregated KPIs for a doctor over a month."""
    appointments: int          # all appointments in the month
    completed: int             # status=completed
    no_shows: int              # status=no_show
    cancelled: int             # status=cancelled
    revenue: float             # sum of paid_amount on bills linked via appointment_id
    no_show_rate: float        # no_shows / appointments  (0..1)
