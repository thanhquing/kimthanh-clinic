from fastapi import APIRouter

router = APIRouter(prefix="/dev", tags=["Development"])

@router.get("/test")
async def test_endpoint():
    """Test endpoint for frontend debugging."""
    return {
        "message": "Backend is working!",
        "timestamp": "2025-08-06T20:22:27Z",
    }

@router.get("/test/patients")
async def test_patients():
    """Test patients endpoint for frontend debugging."""
    return [
        {
            "id": 1,
            "first_name": "John",
            "last_name": "Doe",
            "date_of_birth": "1990-01-01",
            "gender": "male",
            "address": "123 Main St",
            "phone": "555-1234",
            "email": "john@example.com",
        },
        {
            "id": 2,
            "first_name": "Jane",
            "last_name": "Smith",
            "date_of_birth": "1985-05-15",
            "gender": "female",
            "address": "456 Oak Ave",
            "phone": "555-5678",
            "email": "jane@example.com",
        },
    ]

@router.get("/patients")
async def get_dev_patients():
    """Get development patients data."""
    return [
        {
            "id": 1,
            "patient_id": "P001",
            "first_name": "John",
            "last_name": "Doe",
            "date_of_birth": "1990-01-01",
            "gender": "male",
            "blood_group": "A+",
            "address": "123 Main St",
            "phone": "555-0123",
            "email": "john.doe@email.com",
            "emergency_contact_name": "Jane Doe",
            "emergency_contact_phone": "555-0124",
            "emergency_contact_relationship": "Spouse",
            "insurance_provider": "Blue Cross",
            "insurance_number": "BC123456",
            "allergies": "None",
            "medical_history": "Hypertension",
            "created_at": "2024-01-01T00:00:00",
            "updated_at": None,
        },
        {
            "id": 2,
            "patient_id": "P002",
            "first_name": "Jane",
            "last_name": "Smith",
            "date_of_birth": "1985-05-15",
            "gender": "female",
            "blood_group": "O+",
            "address": "456 Oak Ave",
            "phone": "555-0125",
            "email": "jane.smith@email.com",
            "emergency_contact_name": "John Smith",
            "emergency_contact_phone": "555-0126",
            "emergency_contact_relationship": "Spouse",
            "insurance_provider": "Aetna",
            "insurance_number": "AE789012",
            "allergies": "Penicillin",
            "medical_history": "Diabetes Type 2",
            "created_at": "2024-01-02T00:00:00",
            "updated_at": None,
        },
    ]

@router.get("/doctors")
async def get_dev_doctors():
    """Get development doctors data."""
    return [
        {
            "id": 1,
            "doctor_id": "D001",
            "first_name": "Dr. Sarah",
            "last_name": "Johnson",
            "specialization": "Cardiology",
            "qualification": "MD, FACC",
            "license_number": "MD123456",
            "phone": "555-0201",
            "email": "sarah.johnson@kimthanh-clinic.vn",
            "address": "789 Medical Center Dr",
            "consultation_fee": 150.00,
            "is_active": True,
            "created_at": "2024-01-01T00:00:00",
            "updated_at": None,
        },
        {
            "id": 2,
            "doctor_id": "D002",
            "first_name": "Dr. Michael",
            "last_name": "Chen",
            "specialization": "Neurology",
            "qualification": "MD, PhD",
            "license_number": "MD789012",
            "phone": "555-0202",
            "email": "michael.chen@kimthanh-clinic.vn",
            "address": "321 Neurology Ave",
            "consultation_fee": 200.00,
            "is_active": True,
            "created_at": "2024-01-02T00:00:00",
            "updated_at": None,
        },
    ]

@router.get("/patients/simple")
async def get_patients_simple():
    """Get simple patients list for development."""
    return [
        {
            "id": 1,
            "patient_id": "P001",
            "first_name": "John",
            "last_name": "Doe",
            "date_of_birth": "1990-01-01",
            "gender": "male",
            "blood_group": "A+",
            "address": "123 Main St",
            "phone": "555-0123",
            "email": "john.doe@email.com",
            "emergency_contact_name": "Jane Doe",
            "emergency_contact_phone": "555-0124",
            "emergency_contact_relationship": "Spouse",
            "insurance_provider": "Blue Cross",
            "insurance_number": "BC123456",
            "allergies": "None",
            "medical_history": "Hypertension",
            "created_at": "2024-01-01T00:00:00",
            "updated_at": None,
        },
        {
            "id": 2,
            "patient_id": "P002",
            "first_name": "Jane",
            "last_name": "Smith",
            "date_of_birth": "1985-05-15",
            "gender": "female",
            "blood_group": "O+",
            "address": "456 Oak Ave",
            "phone": "555-0125",
            "email": "jane.smith@email.com",
            "emergency_contact_name": "John Smith",
            "emergency_contact_phone": "555-0126",
            "emergency_contact_relationship": "Spouse",
            "insurance_provider": "Aetna",
            "insurance_number": "AE789012",
            "allergies": "Penicillin",
            "medical_history": "Diabetes Type 2",
            "created_at": "2024-01-02T00:00:00",
            "updated_at": None,
        },
    ]

@router.get("/doctors/simple")
async def get_doctors_simple():
    """Get simple doctors list for development."""
    return [
        {
            "id": 1,
            "doctor_id": "D001",
            "first_name": "Dr. Sarah",
            "last_name": "Johnson",
            "specialization": "Cardiology",
            "qualification": "MD, FACC",
            "license_number": "MD123456",
            "phone": "555-0201",
            "email": "sarah.johnson@kimthanh-clinic.vn",
            "address": "789 Medical Center Dr",
            "consultation_fee": 150.00,
            "is_active": True,
            "created_at": "2024-01-01T00:00:00",
            "updated_at": None,
        },
        {
            "id": 2,
            "doctor_id": "D002",
            "first_name": "Dr. Michael",
            "last_name": "Chen",
            "specialization": "Neurology",
            "qualification": "MD, PhD",
            "license_number": "MD789012",
            "phone": "555-0202",
            "email": "michael.chen@kimthanh-clinic.vn",
            "address": "321 Neurology Ave",
            "consultation_fee": 200.00,
            "is_active": True,
            "created_at": "2024-01-02T00:00:00",
            "updated_at": None,
        },
    ]
