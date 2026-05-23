from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime

class MedicalRecordBase(BaseModel):
    patient_id: int
    doctor_id: int
    diagnosis: str = Field(..., min_length=1, max_length=255)
    prescription_notes: Optional[str] = Field(None, max_length=2000)
    visit_date: date
    chief_complaint: Optional[str] = Field(None, max_length=2000)
    treatment_plan: Optional[str] = Field(None, max_length=2000)
    notes: Optional[str] = Field(None, max_length=2000)

class MedicalRecordCreate(MedicalRecordBase):
    pass

class MedicalRecord(MedicalRecordBase):
    id: int
    created_by: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
