# 🧩 Kimthanh Clinic — Modules Reference

Tài liệu này mô tả chi tiết từng module trong hệ thống, bao gồm cả backend và frontend.

---

## 1. Module: Authentication (Auth)

### Backend
- **Router:** `backend/routers/auth.py`
- **Prefix:** `/auth`
- **Tags:** `Authentication`
- **Models:** `User`, `UserSession`, `AuditLog` (`backend/models/user.py`)
- **Schemas:** `backend/schemas/auth.py`

### Endpoints chính

| Method | Path | Auth Required | Mô tả |
|--------|------|---------------|-------|
| POST | `/auth/register` | No | Đăng ký user mới |
| POST | `/auth/login` | No | Đăng nhập (OAuth2 form) |
| POST | `/auth/token` | No | OAuth2 compatible token endpoint |
| POST | `/auth/logout` | Yes | Đăng xuất |
| GET | `/auth/me` | Yes | Lấy thông tin user hiện tại |
| POST | `/auth/users` | Admin | Tạo user mới (admin) |
| GET | `/auth/users` | Admin | Danh sách users |
| GET | `/auth/users/{user_id}` | Admin | Chi tiết user |
| PUT | `/auth/users/{user_id}` | Admin | Cập nhật user |
| DELETE | `/auth/users/{user_id}` | Admin | Xóa user |
| POST | `/auth/users/{user_id}/reset-password` | Admin | Reset password user |
| POST | `/auth/change-password` | Yes | Đổi mật khẩu cá nhân |
| GET | `/auth/audit-logs` | Admin | Xem audit logs |
| GET | `/auth/user-activity/{user_id}` | Admin | Activity summary |
| POST | `/auth/export-audit-logs` | Admin | Export audit logs |

### Cơ chế đặc biệt
- **Dev mode credentials:** Hỗ trợ hardcoded credentials cho development:
  - `admin:admin123`
  - `doctor:doctor123`
  - `staff:staff123`
- Khi login bằng credentials trên, token được tạo với `user_id=1` và role tương ứng
- `AuditLogger` được gọi cho mọi hành động quan trọng (login, logout, CRUD users)

### Frontend
- **Page:** `frontend/src/app/auth/login/page.tsx`
- **Component:** `frontend/src/components/forms/LoginForm.tsx`
- **Hook:** `frontend/src/hooks/use-auth.ts`

---

## 2. Module: Patients

### Backend
- **Router:** `backend/routers/patients.py`
- **Prefix:** `/patients`
- **Models:** `Patient`, `PatientDocument` (`backend/models/patient.py`)
- **Schemas:** `backend/schemas/patient.py`

### Model `Patient`
| Column | Type | Constraints |
|--------|------|-------------|
| id | Integer | PK, Index |
| patient_id | String(20) | Unique, Index, Not Null |
| first_name | String(50) | Not Null |
| last_name | String(50) | Not Null |
| date_of_birth | Date | Not Null |
| gender | Enum(GenderEnum) | Not Null (male/female/other) |
| blood_group | String(5) | Nullable |
| address | Text | Not Null |
| phone | String(20) | Not Null |
| email | String(100) | Nullable |
| emergency_contact_name | String(100) | Nullable |
| emergency_contact_phone | String(20) | Nullable |
| emergency_contact_relationship | String(50) | Nullable |
| insurance_provider | String(100) | Nullable |
| insurance_number | String(50) | Nullable |
| allergies | Text | Nullable |
| medical_history | Text | Nullable |
| created_at | DateTime | Auto |
| updated_at | DateTime | Auto on update |

### Relationships
- `appointments` → Appointment (one-to-many)
- `bills` → Bill (one-to-many)

### Frontend
- **Page:** `frontend/src/app/dashboard/patients/page.tsx`
- **Components:**
  - `frontend/src/components/forms/PatientForm.tsx`
  - `frontend/src/components/Patients/PatientList.tsx`
- **Hook:** `frontend/src/hooks/use-patients.ts`

---

## 3. Module: Doctors

### Backend
- **Router:** `backend/routers/doctors.py`
- **Prefix:** `/doctors`
- **Models:** `Doctor` (`backend/models/doctor.py`)
- **Schemas:** `backend/schemas/doctor.py`

### Model `Doctor`
| Column | Type | Constraints |
|--------|------|-------------|
| id | Integer | PK, Index |
| doctor_id | String(20) | Unique, Index, Not Null |
| first_name | String(50) | Not Null |
| last_name | String(50) | Not Null |
| specialization | String(100) | Not Null |
| qualification | String(100) | Not Null |
| license_number | String(50) | Unique, Not Null |
| phone | String(20) | Not Null |
| email | String(100) | Not Null |
| address | Text | Nullable |
| consultation_fee | Float | Default 0.0 |
| is_active | Boolean | Default True |
| created_at | DateTime | Auto |
| updated_at | DateTime | Auto on update |

### Relationships
- `appointments` → Appointment (one-to-many)

### Frontend
- **Page:** `frontend/src/app/dashboard/doctors/page.tsx`
- **Components:**
  - `frontend/src/components/forms/DoctorForm.tsx`
  - `frontend/src/components/doctors/DoctorList.tsx`
- **Hook:** `frontend/src/hooks/use-doctors.ts`

---

## 4. Module: Appointments

### Backend
- **Router:** `backend/routers/appointments.py`
- **Prefix:** `/appointments`
- **Models:** `Appointment` (`backend/models/appointment.py`)
- **Schemas:** `backend/schemas/appointment.py`

### Model `Appointment`
| Column | Type | Constraints |
|--------|------|-------------|
| id | Integer | PK, Index |
| appointment_id | String(20) | Unique, Index, Not Null |
| patient_id | Integer | FK → patients.id |
| doctor_id | Integer | FK → doctors.id |
| scheduled_datetime | DateTime | Not Null |
| duration_minutes | Integer | Default 30 |
| reason | Text | Not Null |
| status | Enum(AppointmentStatusEnum) | Default SCHEDULED |
| notes | Text | Nullable |
| created_by | Integer | FK → users.id (nullable) |
| created_at | DateTime | Auto |
| updated_at | DateTime | Auto on update |

### Status Enum
`scheduled` → `confirmed` → `in_progress` → `completed` / `cancelled` / `no_show`

### Relationships
- `patient` → Patient (many-to-one)
- `doctor` → Doctor (many-to-one)
- `created_by_user` → User (many-to-one)

### Frontend
- **Page:** `frontend/src/app/dashboard/appointments/page.tsx`
- **Components:**
  - `frontend/src/components/forms/AppointmentForm.tsx`
  - `frontend/src/components/appointments/AppointmentList.tsx`

---

## 5. Module: Billing

### Backend
- **Router:** `backend/routers/billing.py`
- **Prefix:** `/billing`
- **Models:** `Bill`, `BillItem`, `Payment`, `InsuranceClaim` (`backend/models/billing.py`)
- **Schemas:** `backend/schemas/billing.py`

### Model `Bill`
| Column | Type | Constraints |
|--------|------|-------------|
| id | Integer | PK, Index |
| bill_id | String(20) | Unique, Index, Not Null |
| patient_id | Integer | FK → patients.id |
| appointment_id | Integer | FK → appointments.id (nullable) |
| bill_date | DateTime | Not Null |
| due_date | DateTime | Not Null |
| subtotal | Float | Not Null |
| tax_amount | Float | Default 0.0 |
| discount_amount | Float | Default 0.0 |
| total_amount | Float | Not Null |
| paid_amount | Float | Default 0.0 |
| payment_status | Enum(PaymentStatusEnum) | Default PENDING |
| notes | Text | Nullable |

### Payment Status Enum
`pending` → `paid` / `partial` / `cancelled`

### Model `BillItem`
| Column | Type |
|--------|------|
| id | Integer PK |
| bill_id | FK → bills.id |
| item_name | String(100) |
| description | Text |
| quantity | Integer (default 1) |
| unit_price | Float |
| total_price | Float |

### Model `Payment`
| Column | Type |
|--------|------|
| id | Integer PK |
| payment_id | String(20) Unique |
| bill_id | FK → bills.id |
| amount | Float |
| payment_method | String(50) |
| payment_date | DateTime |
| reference_number | String(100) |
| notes | Text |

### Model `InsuranceClaim`
| Column | Type |
|--------|------|
| id | Integer PK |
| bill_id | FK → bills.id |
| insurance_provider | String(100) |
| insurance_number | String(50) |
| claim_amount | Float |
| covered_amount | Float |
| patient_responsibility | Float |
| status | String(20) |
| claim_number | String(50) |
| submitted_at | DateTime |
| processed_at | DateTime |

### Frontend
- **Page:** `frontend/src/app/dashboard/billing/page.tsx`
- **Components:**
  - `frontend/src/components/forms/BillForm.tsx`
  - `frontend/src/components/bills/BillList.tsx`
  - `frontend/src/components/bills/BillDetails.tsx`

---

## 6. Module: Dashboard

### Backend
- **Router:** `backend/routers/dashboard.py`
- **Prefix:** `/dashboard`
- Là module tổng hợp, cung cấp dữ liệu thống kê cho dashboard

### Frontend
- **Layout:** `frontend/src/app/dashboard/layout.tsx`
- **Pages:**
  - `frontend/src/app/dashboard/page.tsx` (Dashboard chính)
  - `frontend/src/app/dashboard/analytics/page.tsx`
  - `frontend/src/app/dashboard/inventory/page.tsx`
  - `frontend/src/app/dashboard/records/page.tsx`
  - `frontend/src/app/dashboard/system/page.tsx`

---

## 7. Module: Inventory

### Frontend-only (Backend chưa có router riêng)
- **Page:** `frontend/src/app/dashboard/inventory/page.tsx`
- **Components:**
  - `frontend/src/components/inventory/InventoryForm.tsx`
  - `frontend/src/components/inventory/InventoryList.tsx`

---

## 8. Module: Records

### Frontend-only (Backend chưa có router riêng)
- **Page:** `frontend/src/app/dashboard/records/page.tsx`
- **Components:**
  - `frontend/src/components/records/RecordForm.tsx`
  - `frontend/src/components/records/RecordList.tsx`

---

## 9. Core Infrastructure

### `backend/core/`
| File | Chức năng |
|------|-----------|
| `config.py` | Cấu hình ứng dụng (Settings class với Pydantic) |
| `database.py` | SQLAlchemy engine, session, Base |
| `security.py` | JWT, password hashing, role-based access |
| `encryption.py` | Mã hóa dữ liệu |
| `mfa.py` | Multi-Factor Authentication |
| `audit.py` | Audit logging system |
| `rate_limiter.py` | Rate limiting |
| `exceptions.py` | Custom exceptions |

### ID Generation Pattern
Tất cả entity IDs được generate theo format: `{Prefix}{YYYYMMDD}{6 ký tự hex random}`
- Patient: `P20250101A1B2C3`
- Doctor: `D20250101A1B2C3`
- Appointment: `A20250101A1B2C3`
- Bill: `B20250101A1B2C3`
- Payment: `PAY20250101A1B2C3`

---

## Sơ đồ quan hệ giữa các module

```
User ──creates──▶ Appointment ◀──belongs to── Patient
                      │                           │
                      ▼                           │
                   Doctor ◀────────────────────────┘
                                                  │
                                                  ▼
                                                Bill ──has──▶ BillItem
                                                  │
                                                  ├──has──▶ Payment
                                                  │
                                                  └──has──▶ InsuranceClaim