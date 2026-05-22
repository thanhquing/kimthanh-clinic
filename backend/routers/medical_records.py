import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend import models, schemas
from backend.core.database import get_db
from backend.core import security as auth

router = APIRouter(prefix="/medical-records", tags=["Medical Records"])
logger = logging.getLogger(__name__)


@router.post("/", response_model=schemas.MedicalRecord, status_code=201)
async def create_medical_record(
    record_data: schemas.MedicalRecordCreate,
    current_user: models.User = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Create a new medical record.
    """
    # Verify patient exists
    patient = db.query(models.Patient).filter(models.Patient.id == record_data.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Verify doctor exists
    doctor = db.query(models.Doctor).filter(models.Doctor.id == record_data.doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    new_record = models.MedicalRecord(
        **record_data.model_dump(),
        created_by=current_user.id
    )
    
    db.add(new_record)
    try:
        db.commit()
        db.refresh(new_record)
        logger.info(f"Medical record created with ID {new_record.id} by user {current_user.username}")
        return new_record
    except Exception as e:
        db.rollback()
        logger.error(f"Error creating medical record: {e}")
        raise HTTPException(
            status_code=500,
            detail="Failed to create medical record"
        )


@router.get("/patient/{patient_id}", response_model=List[schemas.MedicalRecord])
async def get_patient_records(
    patient_id: int,
    current_user: models.User = Depends(auth.get_current_active_user),
    db: Session = Depends(get_db)
):
    """
    Get all medical records for a specific patient.
    """
    records = db.query(models.MedicalRecord).filter(
        models.MedicalRecord.patient_id == patient_id
    ).order_by(models.MedicalRecord.visit_date.desc()).all()
    
    return records
