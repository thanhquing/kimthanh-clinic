from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date

class QueuePatientBase(BaseModel):
    appointment_id: str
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
