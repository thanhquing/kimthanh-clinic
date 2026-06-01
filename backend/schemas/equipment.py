"""Equipment asset schemas — TASK-UI-19.5."""
from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


EquipmentStatus = Literal["active", "maintenance", "retired", "lost"]


class EquipmentAssetBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    category: Optional[str] = Field(None, max_length=50)
    serial_number: Optional[str] = Field(None, max_length=100)
    purchase_date: Optional[date] = None
    purchase_price: Optional[float] = Field(None, ge=0)
    warranty_until: Optional[date] = None
    status: EquipmentStatus = "active"
    location: Optional[str] = Field(None, max_length=100)
    note: Optional[str] = Field(None, max_length=2000)


class EquipmentAssetCreate(EquipmentAssetBase):
    pass


class EquipmentAssetUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    category: Optional[str] = Field(None, max_length=50)
    serial_number: Optional[str] = Field(None, max_length=100)
    purchase_date: Optional[date] = None
    purchase_price: Optional[float] = Field(None, ge=0)
    warranty_until: Optional[date] = None
    status: Optional[EquipmentStatus] = None
    location: Optional[str] = Field(None, max_length=100)
    note: Optional[str] = Field(None, max_length=2000)


class EquipmentAsset(EquipmentAssetBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
