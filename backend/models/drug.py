from sqlalchemy import Column, Integer, String, Boolean, DateTime, Index
from sqlalchemy.sql import func
from backend.core.database import Base


class Drug(Base):
    """Drug catalog used by consultation prescriptions (autocomplete + structured Rx)."""
    __tablename__ = "drugs"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)            # "Paracetamol 500mg"
    generic_name = Column(String(150), nullable=True)                  # "Paracetamol"
    form = Column(String(50), nullable=True)                           # tablet, capsule, syrup
    strength = Column(String(50), nullable=True)                       # "500mg"
    unit = Column(String(20), nullable=True, default="viên")          # viên, gói, ml
    default_dosage = Column(String(100), nullable=True)               # "1 viên"
    default_frequency = Column(String(100), nullable=True)            # "3 lần/ngày"
    default_duration = Column(String(100), nullable=True)             # "5 ngày"
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    __table_args__ = (
        Index("idx_drug_name", "name"),
        Index("idx_drug_generic_name", "generic_name"),
    )
