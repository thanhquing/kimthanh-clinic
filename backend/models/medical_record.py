from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Date, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from backend.core.database import Base


class MedicalRecord(Base):
    __tablename__ = "medical_records"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False, index=True)
    diagnosis = Column(String(255), nullable=False)
    prescription_notes = Column(Text)
    visit_date = Column(Date, nullable=False)
    chief_complaint = Column(Text)
    treatment_plan = Column(Text)
    notes = Column(Text)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    patient = relationship("Patient")
    doctor = relationship("Doctor")
    created_by_user = relationship("User")

    __table_args__ = (
        Index('idx_medical_record_visit_date', 'visit_date'),
    )
