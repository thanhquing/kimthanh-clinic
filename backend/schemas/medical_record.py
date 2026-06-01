from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date, datetime

from backend.schemas.inventory import DispenseLine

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
    # TASK-UI-19.5 Sprint 3: optional structured prescription lines. When present,
    # the BE pre-flight checks stock then auto-dispenses via FIFO after the record
    # commits, with reference_type="medical_record" + reference_id=record.id.
    dispensed_items: Optional[List[DispenseLine]] = None

class MedicalRecord(MedicalRecordBase):
    id: int
    created_by: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
