"""Equipment asset register — TASK-UI-19.5.

Equipment is fundamentally different from stock: each row is one physical unit
(serial, purchase price, warranty). Quantities don't apply, FIFO doesn't apply.
Kept in a separate table so the inventory router/UI can specialize.
"""
from sqlalchemy import Column, Date, DateTime, Float, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.sql import func

from backend.core.database import Base


EQUIPMENT_STATUSES = ("active", "maintenance", "retired", "lost")


class EquipmentAsset(Base):
    __tablename__ = "equipment_assets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    category = Column(String(50), nullable=True)
    serial_number = Column(String(100), nullable=True, unique=True)
    purchase_date = Column(Date, nullable=True)
    purchase_price = Column(Float, nullable=True)
    warranty_until = Column(Date, nullable=True)
    status = Column(String(20), nullable=False, default="active")  # one of EQUIPMENT_STATUSES
    location = Column(String(100), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    __table_args__ = (
        Index("idx_equipment_status", "status"),
        Index("idx_equipment_category", "category"),
    )
