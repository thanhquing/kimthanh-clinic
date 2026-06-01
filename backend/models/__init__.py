from .user import User, UserSession, AuditLog, PasswordResetToken
from .patient import Patient, PatientDocument
from .doctor import Doctor
from .appointment import Appointment, AppointmentStatusEnum
from .billing import Bill, BillItem, Payment, InsuranceClaim, PaymentStatusEnum, PaymentIntent, PaymentIntentStatusEnum
from .medical_record import MedicalRecord
from .lead import Lead
from .drug import Drug
from .doctor_shift import DoctorShift
from .clinic_setting import ClinicSettings
from .service import Service
from .notification_config import NotificationConfig
from .inventory import InventoryItem, InventoryBatch, StockMovement, ITEM_TYPES, MOVEMENT_TYPES
from .equipment import EquipmentAsset, EQUIPMENT_STATUSES
from backend.core.database import Base

__all__ = [
    # User models
    "User",
    "UserSession",
    "AuditLog",
    "PasswordResetToken",

    # Patient models
    "Patient",
    "PatientDocument",
    
    # Doctor models
    "Doctor",
    
    # Appointment models
    "Appointment",
    
    # Billing models
    "Bill",
    "BillItem",
    "Payment",
    "InsuranceClaim",
    "PaymentIntent",
    "PaymentIntentStatusEnum",
    
    # Medical Record models
    "MedicalRecord",

    # Marketing models
    "Lead",

    # Catalog models
    "Drug",
    "DoctorShift",

    # Settings models (TASK-UI-19)
    "ClinicSettings",
    "Service",
    "NotificationConfig",

    # Inventory models (TASK-UI-19.5)
    "InventoryItem",
    "InventoryBatch",
    "StockMovement",
    "EquipmentAsset",
    "ITEM_TYPES",
    "MOVEMENT_TYPES",
    "EQUIPMENT_STATUSES",

    "Base",
]
