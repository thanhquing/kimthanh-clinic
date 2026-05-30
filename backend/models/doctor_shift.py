from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Index, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from backend.core.database import Base


class DoctorShift(Base):
    """Recurring weekly shift slot for a doctor.

    Represents an availability window for one ``weekday`` (0=Monday .. 6=Sunday) with
    ``start_time`` / ``end_time`` stored as ``HH:MM`` strings. The (doctor_id, weekday,
    start_time) tuple is unique so the same shift can't be registered twice.
    """
    __tablename__ = "doctor_shifts"
    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    weekday = Column(Integer, nullable=False)        # 0=Mon, 6=Sun
    start_time = Column(String(5), nullable=False)   # "HH:MM"
    end_time = Column(String(5), nullable=False)     # "HH:MM"
    note = Column(String(200), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    doctor = relationship("Doctor")

    __table_args__ = (
        Index("idx_doctor_shift_doctor_weekday", "doctor_id", "weekday"),
        UniqueConstraint("doctor_id", "weekday", "start_time", name="uq_doctor_shift_slot"),
    )
