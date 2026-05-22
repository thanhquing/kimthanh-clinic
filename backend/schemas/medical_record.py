from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

class MedicalRecordBase(BaseModel):
    patient_id: int
    doctor_id: int
    diagnosis: str
    prescription_notes: Optional[str] = None
    visit_date: date
    chief_complaint: Optional[str] = None
    treatment_plan: Optional[str] = None
    notes: Optional[str] = None

class MedicalRecordCreate(MedicalRecordBase):
    pass

class MedicalRecord(MedicalRecordBase):
    id: int
    created_by: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
