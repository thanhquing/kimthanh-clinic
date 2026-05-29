from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date

class QueuePatientBase(BaseModel):
    appointment_id: str            # public/queue display code, e.g. "APT-..."
    appointment_pk: Optional[int] = None   # numeric appointments.id for follow-up writes (TASK-UI-08)
    patient_pk: Optional[int] = None       # numeric patients.id for EHR / bill creation (TASK-UI-08)
    patient_name: str
    queue_number: Optional[str] = None
    queue_type: Optional[str] = None
    status: str
    check_in_time: Optional[datetime] = None
    gender: Optional[str] = None
    date_of_birth: Optional[date] = None
    blood_group: Optional[str] = None
    allergies: Optional[str] = None
    medical_history: Optional[str] = None
    phone: Optional[str] = None
    reason: Optional[str] = None
    symptoms: Optional[str] = None

class RoomDisplayResponse(BaseModel):
    doctor_name: str
    current_patient: Optional[QueuePatientBase] = None
    waiting_patients: List[QueuePatientBase] = []

class CallNextRequest(BaseModel):
    doctor_id: int

class NoShowRequest(BaseModel):
    appointment_id: str
