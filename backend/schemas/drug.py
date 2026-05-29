from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field


class DrugBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    generic_name: Optional[str] = Field(None, max_length=150)
    form: Optional[str] = Field(None, max_length=50)
    strength: Optional[str] = Field(None, max_length=50)
    unit: Optional[str] = Field("viên", max_length=20)
    default_dosage: Optional[str] = Field(None, max_length=100)
    default_frequency: Optional[str] = Field(None, max_length=100)
    default_duration: Optional[str] = Field(None, max_length=100)
    is_active: bool = True


class DrugCreate(DrugBase):
    pass


class DrugUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    generic_name: Optional[str] = Field(None, max_length=150)
    form: Optional[str] = Field(None, max_length=50)
    strength: Optional[str] = Field(None, max_length=50)
    unit: Optional[str] = Field(None, max_length=20)
    default_dosage: Optional[str] = Field(None, max_length=100)
    default_frequency: Optional[str] = Field(None, max_length=100)
    default_duration: Optional[str] = Field(None, max_length=100)
    is_active: Optional[bool] = None


class Drug(DrugBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
