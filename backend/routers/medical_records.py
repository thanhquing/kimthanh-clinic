import logging
from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend import models, schemas
from backend.core.database import get_db
from backend.core import security as auth
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError

router = APIRouter(prefix="/medical-records", tags=["Medical Records"])
logger = logging.getLogger(__name__)


@router.post("/", response_model=schemas.StandardResponse[schemas.MedicalRecord], status_code=201)
async def create_medical_record(
    record_data: schemas.MedicalRecordCreate,
    current_user: models.User = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Create a new medical record."""
    if not db.query(models.Patient).filter(models.Patient.id == record_data.patient_id).first():
        raise AppError(E.VALIDATION, "Patient not found")

    if not db.query(models.Doctor).filter(models.Doctor.id == record_data.doctor_id).first():
        raise AppError(E.VALIDATION, "Doctor not found")

    new_record = models.MedicalRecord(**record_data.model_dump(), created_by=current_user.id)
    db.add(new_record)
    db.commit()
    db.refresh(new_record)

    return R.ok(new_record)


@router.get("/patient/{patient_id}", response_model=schemas.StandardResponse[List[schemas.MedicalRecord]])
async def get_patient_records(
    patient_id: int,
    current_user: models.User = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get all medical records for a specific patient."""
    records = (
        db.query(models.MedicalRecord)
        .filter(models.MedicalRecord.patient_id == patient_id)
        .order_by(models.MedicalRecord.visit_date.desc())
        .all()
    )
    return R.ok(records)
