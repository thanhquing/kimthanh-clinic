"""Service catalog — dùng cho line items hoá đơn (TASK-UI-14 sẽ dùng dropdown thay vì nhập tay)."""
from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime, Float, Index
from sqlalchemy.sql import func

from backend.core.database import Base


class Service(Base):
    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text)
    price = Column(Float, nullable=False, default=0.0)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("idx_service_active", "is_active"),
        Index("idx_service_name", "name"),
    )
