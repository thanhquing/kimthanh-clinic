# 🔌 Kimthanh Clinic — API Overview

Tài liệu tổng quan toàn bộ API endpoints của hệ thống. Backend chạy trên FastAPI với auto-generated docs tại `/docs` (Swagger UI) và `/redoc` (ReDoc).

---

## Base URL

```
Development: http://localhost:8000
Production:  https://your-domain.com
```

## Authentication

### Header Format
```
Authorization: Bearer <access_token>
```

### Role Permissions Summary

| Role | Quyền |
|------|-------|
| `admin` | Toàn quyền (users, settings, audit, tất cả CRUD) |
| `doctor` | Xem/sửa appointments, patients, doctors |
| `nurse` | Xem patients, doctors, appointments |
| `receptionist` | Quản lý appointments, billing, patients |
| `staff` | Read-only hầu hết các module |

---

## 📋 Endpoints Reference

### 🏥 Health & Test

| Method | Path | Auth | Mô tả |
|--------|------|------|-------|
| GET | `/health` | No | Health check |
| GET | `/test` | No | Test endpoint cho frontend debug |
| GET | `/test/patients` | No | Mock patients data |
| GET | `/dev/patients` | No | Mock patients (đầy đủ fields) |
| GET | `/dev/doctors` | No | Mock doctors data |
| GET | `/patients/simple` | No | Simplified patients list |
| GET | `/doctors/simple` | No | Simplified doctors list |

---

### 🔐 Authentication (`/auth`)

| Method | Path | Auth | Role | Mô tả |
|--------|------|------|------|-------|
| POST | `/auth/register` | No | Public | Đăng ký user mới |
| POST | `/auth/login` | No | Public | Đăng nhập (OAuth2 form) |
| POST | `/auth/token` | No | Public | OAuth2 token endpoint |
| POST | `/auth/logout` | Yes | Any | Đăng xuất |
| GET | `/auth/me` | Yes | Any | Lấy thông tin user hiện tại |
| POST | `/auth/users` | Yes | admin | Tạo user mới |
| GET | `/auth/users` | Yes | admin | Danh sách users (paginated) |
| GET | `/auth/users/{user_id}` | Yes | admin | Chi tiết 1 user |
| PUT | `/auth/users/{user_id}` | Yes | admin | Cập nhật user |
| DELETE | `/auth/users/{user_id}` | Yes | admin | Xóa user |
| POST | `/auth/users/{user_id}/reset-password` | Yes | admin | Reset password user |
| POST | `/auth/change-password` | Yes | Any | Đổi mật khẩu cá nhân |
| GET | `/auth/audit-logs` | Yes | admin | Xem audit logs |
| GET | `/auth/user-activity/{user_id}` | Yes | admin | Activity summary của user |
| POST | `/auth/export-audit-logs` | Yes | admin | Export audit logs |

**Login Request:**
```
POST /auth/login
Content-Type: application/x-www-form-urlencoded

username=admin&password=admin123
```

**Login Response:**
```json
{
  "access_token": "eyJhbGciOi...",
  "token_type": "bearer",
  "expires_in": 1800,
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@kimthanh-clinic.vn",
    "role": "admin",
    "is_active": true
  }
}
```

**Register Request:**
```json
{
  "username": "newuser",
  "email": "newuser@example.com",
  "password": "securePassword123",
  "role": "staff"
}
```

---

### 👤 Patients (`/patients`)

| Method | Path | Auth | Role | Mô tả |
|--------|------|------|------|-------|
| GET | `/patients/` | Yes | doctor, nurse, receptionist, staff | Danh sách patients (paginated) |
| GET | `/patients/{patient_id}` | Yes | doctor, nurse, receptionist | Chi tiết patient |
| POST | `/patients/` | Yes | receptionist, admin | Tạo patient mới |
| PUT | `/patients/{patient_id}` | Yes | receptionist, admin | Cập nhật patient |
| DELETE | `/patients/{patient_id}` | Yes | admin | Xóa patient |

**Patient Object:**
```json
{
  "id": 1,
  "patient_id": "P20250101A1B2C3",
  "first_name": "John",
  "last_name": "Doe",
  "date_of_birth": "1990-01-01",
  "gender": "male",
  "blood_group": "A+",
  "address": "123 Main St",
  "phone": "555-0123",
  "email": "john@example.com",
  "emergency_contact_name": "Jane Doe",
  "emergency_contact_phone": "555-0124",
  "emergency_contact_relationship": "Spouse",
  "insurance_provider": "Blue Cross",
  "insurance_number": "BC123456",
  "allergies": "None",
  "medical_history": "Hypertension",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": null
}
```

**Pagination:** `GET /patients/?skip=0&limit=100`

---

### 👨‍⚕️ Doctors (`/doctors`)

| Method | Path | Auth | Role | Mô tả |
|--------|------|------|------|-------|
| GET | `/doctors/` | Yes | Any authenticated | Danh sách doctors |
| GET | `/doctors/{doctor_id}` | Yes | Any authenticated | Chi tiết doctor |
| POST | `/doctors/` | Yes | admin | Tạo doctor mới |
| PUT | `/doctors/{doctor_id}` | Yes | admin | Cập nhật doctor |
| DELETE | `/doctors/{doctor_id}` | Yes | admin | Xóa doctor |

**Doctor Object:**
```json
{
  "id": 1,
  "doctor_id": "D20250101A1B2C3",
  "first_name": "Dr. Sarah",
  "last_name": "Johnson",
  "specialization": "Cardiology",
  "qualification": "MD, FACC",
  "license_number": "MD123456",
  "phone": "555-0201",
  "email": "sarah.johnson@kimthanh-clinic.vn",
  "address": "789 Medical Center Dr",
  "consultation_fee": 150.00,
  "is_active": true,
  "created_at": "2024-01-01T00:00:00",
  "updated_at": null
}
```

---

### 📅 Appointments (`/appointments`)

| Method | Path | Auth | Role | Mô tả |
|--------|------|------|------|-------|
| GET | `/appointments/` | Yes | doctor, nurse, receptionist | Danh sách appointments |
| GET | `/appointments/{appointment_id}` | Yes | doctor, nurse, receptionist | Chi tiết appointment |
| POST | `/appointments/` | Yes | receptionist, admin | Tạo appointment mới |
| PUT | `/appointments/{appointment_id}` | Yes | receptionist, admin, doctor | Cập nhật appointment |
| DELETE | `/appointments/{appointment_id}` | Yes | admin | Xóa appointment |

**Appointment Object:**
```json
{
  "id": 1,
  "appointment_id": "A20250101A1B2C3",
  "patient_id": 1,
  "doctor_id": 1,
  "scheduled_datetime": "2025-01-15T10:00:00",
  "duration_minutes": 30,
  "reason": "Regular checkup",
  "status": "scheduled",
  "notes": null,
  "created_by": 1,
  "created_at": "2025-01-01T00:00:00",
  "updated_at": null
}
```

**Status values:** `scheduled`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show`

---

### 💰 Billing (`/billing`)

| Method | Path | Auth | Role | Mô tả |
|--------|------|------|------|-------|
| GET | `/billing/` | Yes | admin, receptionist | Danh sách bills |
| GET | `/billing/{bill_id}` | Yes | admin, receptionist | Chi tiết bill |
| POST | `/billing/` | Yes | admin, receptionist | Tạo bill mới |
| PUT | `/billing/{bill_id}` | Yes | admin, receptionist | Cập nhật bill |
| DELETE | `/billing/{bill_id}` | Yes | admin | Xóa bill |
| POST | `/billing/{bill_id}/items` | Yes | admin, receptionist | Thêm item vào bill |
| GET | `/billing/{bill_id}/payments` | Yes | admin, receptionist | Xem payments của bill |
| POST | `/billing/{bill_id}/payments` | Yes | admin, receptionist | Tạo payment mới |

**Bill Object:**
```json
{
  "id": 1,
  "bill_id": "B20250101A1B2C3",
  "patient_id": 1,
  "appointment_id": 1,
  "bill_date": "2025-01-15T10:30:00",
  "due_date": "2025-02-15T00:00:00",
  "subtotal": 150.00,
  "tax_amount": 15.00,
  "discount_amount": 0.00,
  "total_amount": 165.00,
  "paid_amount": 0.00,
  "payment_status": "pending",
  "notes": null
}
```

**Payment Status:** `pending`, `paid`, `partial`, `cancelled`

**BillItem Object:**
```json
{
  "id": 1,
  "bill_id": 1,
  "item_name": "Consultation",
  "description": "Cardiology consultation",
  "quantity": 1,
  "unit_price": 150.00,
  "total_price": 150.00
}
```

**Payment Object:**
```json
{
  "id": 1,
  "payment_id": "PAY20250101A1B2C3",
  "bill_id": 1,
  "amount": 165.00,
  "payment_method": "credit_card",
  "payment_date": "2025-01-15T11:00:00",
  "reference_number": "REF123456",
  "notes": null
}
```

---

### 📊 Dashboard (`/dashboard`)

| Method | Path | Auth | Role | Mô tả |
|--------|------|------|------|-------|
| GET | `/dashboard/summary` | Yes | Any | Tổng quan dashboard |
| GET | `/dashboard/analytics` | Yes | admin | Phân tích chi tiết |
| GET | `/dashboard/recent-activities` | Yes | Any | Hoạt động gần đây |

---

## Error Responses

### 400 Bad Request
```json
{
  "detail": "Username already registered"
}
```

### 401 Unauthorized
```json
{
  "detail": "Could not validate credentials"
}
```

### 403 Forbidden
```json
{
  "detail": "Access denied. Required roles: admin"
}
```

### 404 Not Found
```json
{
  "detail": "Patient not found"
}
```

### 500 Internal Server Error
```json
{
  "message": "Internal server error",
  "error_code": "INTERNAL_ERROR",
  "detail": "An unexpected error occurred"
}
```

---

## API Documentation

- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`
- **OpenAPI Schema:** `http://localhost:8000/openapi.json`