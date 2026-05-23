# 🗄️ Kimthanh Clinic — Database Schema

Tài liệu mô tả toàn bộ database schema. **Hệ thống dùng PostgreSQL 16 cho cả dev và production** — SQLite đã bị loại bỏ và sẽ bị reject ở startup ([backend/core/config.py](../backend/core/config.py)). Tất cả models được định nghĩa trong `backend/models/`. Schema được quản lý qua Alembic ([alembic/versions/](../alembic/versions/)); xem [docs/docker-review.md](docker-review.md) cho startup flow.

---

## Entity Relationship Diagram

```
┌──────────┐     ┌───────────────┐     ┌──────────┐
│  users   │────→│  user_sessions │     │  doctors  │
└────┬─────┘     └───────────────┘     └─────┬─────┘
     │                                       │
     │ creates                               │ assigned to
     ▼                                       ▼
┌──────────────┐     ┌──────────────┐     ┌──────────┐
│ appointments │────→│    bills     │←────│ patients │
└──────────────┘     └──────┬───────┘     └──────────┘
                            │
                    ┌───────┼────────┐
                    ▼       ▼        ▼
              ┌─────────┐ ┌──────────┐ ┌────────────────┐
              │bill_items│ │ payments │ │insurance_claims│
              └─────────┘ └──────────┘ └────────────────┘

┌─────────────┐      ┌────────────────────┐
│ audit_logs  │      │ patient_documents  │
└─────────────┘      └────────────────────┘
```

---

## Tables

### 1. `users`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| username | VARCHAR(50) | UNIQUE, NOT NULL, INDEX | Tên đăng nhập |
| email | VARCHAR(100) | UNIQUE, NOT NULL, INDEX | Email |
| hashed_password | VARCHAR(255) | NOT NULL | Mật khẩu đã hash (bcrypt) |
| role | VARCHAR(20) | NOT NULL, DEFAULT 'staff' | `admin`, `doctor`, `nurse`, `receptionist`, `staff` |
| is_active | BOOLEAN | DEFAULT TRUE | Trạng thái active |
| mfa_enabled | BOOLEAN | DEFAULT FALSE | MFA enabled? |
| mfa_secret | VARCHAR(32) | NULLABLE | TOTP secret key |
| failed_login_attempts | INTEGER | DEFAULT 0 | Số lần login thất bại |
| locked_until | DATETIME | NULLABLE | Thời gian mở khóa |
| password_changed_at | DATETIME | DEFAULT NOW() | Lần cuối đổi password |
| last_login | DATETIME | NULLABLE | Lần login cuối |
| last_activity | DATETIME | NULLABLE | Hoạt động cuối |
| created_at | DATETIME | DEFAULT NOW() | Ngày tạo |
| updated_at | DATETIME | ON UPDATE NOW() | Ngày cập nhật |

**Indexes:**
- `idx_users_username` on `username`
- `idx_users_email` on `email`

---

### 2. `user_sessions`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| user_id | INTEGER | FK → users.id, NOT NULL | User liên kết |
| session_token | VARCHAR(255) | UNIQUE, NOT NULL, INDEX | Session token |
| refresh_token | VARCHAR(255) | UNIQUE, INDEX | Refresh token |
| expires_at | DATETIME | NOT NULL | Thời gian hết hạn |
| ip_address | VARCHAR(45) | NULLABLE | IP address |
| user_agent | TEXT | NULLABLE | User agent |
| is_active | BOOLEAN | DEFAULT TRUE | Session active? |
| created_at | DATETIME | DEFAULT NOW() | Ngày tạo |

**Indexes:**
- `idx_session_token` on `session_token`
- `idx_refresh_token` on `refresh_token`
- `idx_session_expires` on `expires_at`

---

### 3. `patients`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| patient_id | VARCHAR(20) | UNIQUE, NOT NULL, INDEX | ID bệnh nhân (P... format) |
| first_name | VARCHAR(50) | NOT NULL | Tên |
| last_name | VARCHAR(50) | NOT NULL | Họ |
| date_of_birth | DATE | NOT NULL | Ngày sinh |
| gender | ENUM | NOT NULL | `male`, `female`, `other` |
| blood_group | VARCHAR(5) | NULLABLE | Nhóm máu (A+, B+, etc.) |
| address | TEXT | NOT NULL | Địa chỉ |
| phone | VARCHAR(20) | NOT NULL | Số điện thoại |
| email | VARCHAR(100) | NULLABLE | Email |
| emergency_contact_name | VARCHAR(100) | NULLABLE | Tên liên hệ khẩn cấp |
| emergency_contact_phone | VARCHAR(20) | NULLABLE | SĐT liên hệ khẩn cấp |
| emergency_contact_relationship | VARCHAR(50) | NULLABLE | Mối quan hệ |
| insurance_provider | VARCHAR(100) | NULLABLE | Tên bảo hiểm |
| insurance_number | VARCHAR(50) | NULLABLE | Số bảo hiểm |
| allergies | TEXT | NULLABLE | Dị ứng (Pydantic max_length=2000) |
| medical_history | TEXT | NULLABLE | Tiền sử bệnh (Pydantic max_length=2000) |
| is_active | BOOLEAN | NOT NULL, DEFAULT TRUE | Soft-delete / lifecycle flag (TASK-AS-020) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Ngày tạo |
| updated_at | TIMESTAMPTZ | ON UPDATE NOW() | Ngày cập nhật |

**Indexes:**
- `idx_patient_name` on (`first_name`, `last_name`)
- `idx_patient_phone` on `phone`
- `idx_patient_email` on `email`

**Relationships:**
- `appointments` ← Appointment (one-to-many)
- `bills` ← Bill (one-to-many)
- `documents` ← PatientDocument (one-to-many)
- `medical_records` ← MedicalRecord (one-to-many)

---

### 4. `patient_documents`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| patient_id | INTEGER | FK → patients.id, NOT NULL | Patient |
| filename | VARCHAR(255) | NOT NULL | Tên file lưu trữ |
| original_filename | VARCHAR(255) | NOT NULL | Tên file gốc |
| file_path | VARCHAR(500) | NOT NULL | Đường dẫn file |
| document_type | VARCHAR(50) | NOT NULL | Loại tài liệu |
| description | TEXT | NULLABLE | Mô tả |
| file_size | INTEGER | NULLABLE | Kích thước file (bytes) |
| uploaded_by | INTEGER | FK → users.id, NOT NULL | Người upload |
| uploaded_at | DATETIME | DEFAULT NOW() | Ngày upload |

**Indexes:**
- `idx_document_type` on `document_type`
- `idx_uploaded_at` on `uploaded_at`

---

### 5. `doctors`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| doctor_id | VARCHAR(20) | UNIQUE, NOT NULL, INDEX | ID bác sĩ (D... format) |
| first_name | VARCHAR(50) | NOT NULL | Tên |
| last_name | VARCHAR(50) | NOT NULL | Họ |
| specialization | VARCHAR(100) | NOT NULL | Chuyên khoa |
| qualification | VARCHAR(100) | NOT NULL | Bằng cấp |
| license_number | VARCHAR(50) | UNIQUE, NOT NULL | Số giấy phép hành nghề |
| phone | VARCHAR(20) | NOT NULL | SĐT |
| email | VARCHAR(100) | NOT NULL | Email |
| address | TEXT | NULLABLE | Địa chỉ |
| consultation_fee | FLOAT | DEFAULT 0.0 | Phí khám |
| is_active | BOOLEAN | DEFAULT TRUE | Đang hoạt động? |
| created_at | DATETIME | DEFAULT NOW() | Ngày tạo |
| updated_at | DATETIME | ON UPDATE NOW() | Ngày cập nhật |

**Indexes:**
- `idx_doctor_name` on (`first_name`, `last_name`)
- `idx_doctor_specialization` on `specialization`
- `idx_doctor_license` on `license_number`

**Relationships:**
- `appointments` ← Appointment (one-to-many)

---

### 6. `appointments`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| appointment_id | VARCHAR(20) | UNIQUE, NOT NULL, INDEX | ID lịch hẹn (A... format) |
| patient_id | INTEGER | FK → patients.id, NOT NULL | Bệnh nhân |
| doctor_id | INTEGER | FK → doctors.id, NOT NULL | Bác sĩ |
| scheduled_datetime | TIMESTAMPTZ | NOT NULL | Thời gian hẹn (TASK-AS-023) |
| duration_minutes | INTEGER | DEFAULT 30 | Thời lượng (phút) |
| reason | TEXT | NOT NULL | Lý do khám (Pydantic max_length=2000) |
| status | ENUM | DEFAULT 'scheduled' | `scheduled`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show` |
| notes | TEXT | NULLABLE | Ghi chú (Pydantic max_length=2000) |
| created_by | INTEGER | FK → users.id, NULLABLE | Người tạo |
| booking_channel | VARCHAR(20) | DEFAULT 'WEB' | `WEB`, `PHONE`, `WALK_IN` (TASK-AS-022) |
| is_paid | BOOLEAN | DEFAULT FALSE | Đã thanh toán phí khám |
| queue_type | VARCHAR(20) | DEFAULT 'NORMAL' | `NORMAL`, `PRIORITY` (TASK-AS-022) |
| queue_number | VARCHAR(10) | NULLABLE | Số thứ tự (vd `KT-102`) |
| check_in_time | TIMESTAMPTZ | NULLABLE | Thời điểm check-in thực tế |
| symptoms | TEXT | NULLABLE | Triệu chứng ban đầu (Pydantic max_length=2000) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Ngày tạo |
| updated_at | TIMESTAMPTZ | ON UPDATE NOW() | Ngày cập nhật |

**Indexes:**
- `idx_appointment_datetime` on `scheduled_datetime`
- `idx_appointment_status` on `status`
- `idx_appointment_patient` on `patient_id`
- `idx_appointment_doctor` on `doctor_id`
- `idx_appointment_created_by` on `created_by` (TASK-AS-025)

**Relationships:**
- `patient` → Patient (many-to-one)
- `doctor` → Doctor (many-to-one)
- `created_by_user` → User (many-to-one)

---

### 7. `bills`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| bill_id | VARCHAR(20) | UNIQUE, NOT NULL, INDEX | ID hóa đơn (B... format) |
| patient_id | INTEGER | FK → patients.id, NOT NULL | Bệnh nhân |
| appointment_id | INTEGER | FK → appointments.id, NULLABLE | Lịch hẹn liên quan |
| bill_date | TIMESTAMPTZ | NOT NULL | Ngày xuất hóa đơn (TASK-AS-023) |
| due_date | TIMESTAMPTZ | NOT NULL | Ngày đáo hạn (TASK-AS-023) |
| subtotal | FLOAT | NOT NULL | Tổng phụ — **TODO: → NUMERIC(12,2)** (TASK-AS-021) |
| tax_amount | FLOAT | DEFAULT 0.0 | Thuế — **TODO: → NUMERIC(12,2)** |
| discount_amount | FLOAT | DEFAULT 0.0 | Giảm giá — **TODO: → NUMERIC(12,2)** |
| total_amount | FLOAT | NOT NULL | Tổng tiền — **TODO: → NUMERIC(12,2)** |
| paid_amount | FLOAT | DEFAULT 0.0 | Đã thanh toán — **TODO: → NUMERIC(12,2)** |
| payment_status | ENUM | DEFAULT 'pending' | `pending`, `paid`, `partial`, `cancelled` |
| notes | TEXT | NULLABLE | Ghi chú (Pydantic max_length=2000) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Ngày tạo |
| updated_at | TIMESTAMPTZ | ON UPDATE NOW() | Ngày cập nhật |

**Indexes:**
- `idx_bill_date` on `bill_date`
- `idx_bill_status` on `payment_status`
- `idx_bill_patient` on `patient_id`
- `idx_bill_appointment` on `appointment_id` (TASK-AS-025)

**Relationships:**
- `patient` → Patient (many-to-one)
- `appointment` → Appointment (many-to-one)
- `bill_items` ← BillItem (one-to-many)
- `payments` ← Payment (one-to-many)

---

### 8. `bill_items`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| bill_id | INTEGER | FK → bills.id, NOT NULL, INDEX | Hóa đơn (TASK-AS-025) |
| item_name | VARCHAR(100) | NOT NULL | Tên item |
| description | TEXT | NULLABLE | Mô tả (Pydantic max_length=1000) |
| quantity | INTEGER | DEFAULT 1 | Số lượng |
| unit_price | FLOAT | NOT NULL | Đơn giá — **TODO: → NUMERIC(12,2)** (TASK-AS-021) |
| total_price | FLOAT | NOT NULL | Thành tiền — **TODO: → NUMERIC(12,2)** |

**Indexes:**
- `idx_bill_item_bill` on `bill_id` (TASK-AS-025)

**Relationships:**
- `bill` → Bill (many-to-one)

---

### 9. `payments`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| payment_id | VARCHAR(20) | UNIQUE, NOT NULL, INDEX | ID thanh toán (PAY... format) |
| bill_id | INTEGER | FK → bills.id, NOT NULL | Hóa đơn |
| amount | FLOAT | NOT NULL | Số tiền — **TODO: → NUMERIC(12,2)** (TASK-AS-021) |
| payment_method | VARCHAR(50) | NOT NULL | `cash`, `card`, `insurance`, `bank_transfer`, `check` — **TODO: → ENUM** (TASK-AS-022) |
| payment_date | TIMESTAMPTZ | NOT NULL | Ngày thanh toán (TASK-AS-023) |
| reference_number | VARCHAR(100) | NULLABLE | Số tham chiếu |
| notes | TEXT | NULLABLE | Ghi chú (Pydantic max_length=1000) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Ngày tạo |

**Indexes:**
- `idx_payment_date` on `payment_date`
- `idx_payment_method` on `payment_method`

**Relationships:**
- `bill` → Bill (many-to-one)

---

### 10. `insurance_claims`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| bill_id | INTEGER | FK → bills.id, NOT NULL | Hóa đơn |
| insurance_provider | VARCHAR(100) | NOT NULL | Nhà bảo hiểm |
| insurance_number | VARCHAR(50) | NOT NULL | Số bảo hiểm |
| claim_amount | FLOAT | NOT NULL | Số tiền yêu cầu — **TODO: → NUMERIC(12,2)** (TASK-AS-021) |
| covered_amount | FLOAT | NOT NULL | Số tiền được chi trả — **TODO: → NUMERIC(12,2)** |
| patient_responsibility | FLOAT | NOT NULL | Bệnh nhân tự trả — **TODO: → NUMERIC(12,2)** |
| status | VARCHAR(20) | DEFAULT 'pending' | Trạng thái claim — **TODO: → ENUM** (TASK-AS-022) |
| claim_number | VARCHAR(50) | NULLABLE | Số claim |
| submitted_at | TIMESTAMPTZ | DEFAULT NOW() | Ngày nộp |
| processed_at | TIMESTAMPTZ | NULLABLE | Ngày xử lý |

**Indexes:**
- `idx_claim_status` on `status`
- `idx_claim_provider` on `insurance_provider`

**Relationships:**
- `bill` → Bill (many-to-one)

---

### 11. `audit_logs`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| user_id | INTEGER | FK → users.id, NULLABLE | User thực hiện |
| action | VARCHAR(50) | NOT NULL | Hành động (CREATE, UPDATE, DELETE, LOGIN, etc.) — **TODO: → ENUM** (TASK-AS-022) |
| table_name | VARCHAR(50) | NOT NULL | Bảng bị tác động |
| record_id | INTEGER | NOT NULL | ID record bị tác động |
| old_values | TEXT | NULLABLE | Giá trị cũ — **TODO: → JSONB** (TASK-AS-024) |
| new_values | TEXT | NULLABLE | Giá trị mới — **TODO: → JSONB** (TASK-AS-024) |
| ip_address | VARCHAR(45) | NULLABLE | IP |
| user_agent | TEXT | NULLABLE | User agent |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Thời gian |

**Indexes:**
- `idx_audit_user` on `user_id`
- `idx_audit_action` on `action`
- `idx_audit_table` on `table_name`
- `idx_audit_created` on `created_at`

---

### 12. `medical_records`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | INTEGER | PK, AUTOINCREMENT, INDEX | Primary key |
| patient_id | INTEGER | FK → patients.id, NOT NULL, INDEX | Bệnh nhân (TASK-AS-025) |
| doctor_id | INTEGER | FK → doctors.id, NOT NULL, INDEX | Bác sĩ khám (TASK-AS-025) |
| diagnosis | VARCHAR(255) | NOT NULL | Chẩn đoán |
| prescription_notes | TEXT | NULLABLE | Đơn thuốc (Pydantic max_length=2000) |
| visit_date | DATE | NOT NULL | Ngày khám |
| chief_complaint | TEXT | NULLABLE | Triệu chứng chính (Pydantic max_length=2000) |
| treatment_plan | TEXT | NULLABLE | Kế hoạch điều trị (Pydantic max_length=2000) |
| notes | TEXT | NULLABLE | Ghi chú (Pydantic max_length=2000) |
| created_by | INTEGER | FK → users.id, NULLABLE | Người tạo record |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Ngày tạo |
| updated_at | TIMESTAMPTZ | ON UPDATE NOW() | Ngày cập nhật |

**Indexes:**
- `idx_medical_record_patient` on `patient_id` (TASK-AS-025)
- `idx_medical_record_doctor` on `doctor_id` (TASK-AS-025)
- `idx_medical_record_visit_date` on `visit_date` (TASK-AS-025)

**Relationships:**
- `patient` → Patient (many-to-one)
- `doctor` → Doctor (many-to-one)
- `created_by_user` → User (many-to-one)

---

## Enum Values Summary

### GenderEnum
| Value | Description |
|-------|-------------|
| `male` | Nam |
| `female` | Nữ |
| `other` | Khác |

### AppointmentStatusEnum
| Value | Description |
|-------|-------------|
| `scheduled` | Đã lên lịch |
| `confirmed` | Đã xác nhận |
| `in_progress` | Đang diễn ra |
| `completed` | Hoàn thành |
| `cancelled` | Đã hủy |
| `no_show` | Không đến |

### PaymentStatusEnum
| Value | Description |
|-------|-------------|
| `pending` | Chờ thanh toán |
| `paid` | Đã thanh toán |
| `partial` | Thanh toán 1 phần |
| `cancelled` | Đã hủy |

---

## Key Relationships Summary

| Parent | Child | Type |
|--------|-------|------|
| User | UserSession | One-to-Many |
| User | Appointment (created_by) | One-to-Many |
| User | AuditLog | One-to-Many |
| Patient | Appointment | One-to-Many |
| Patient | Bill | One-to-Many |
| Patient | PatientDocument | One-to-Many |
| Doctor | Appointment | One-to-Many |
| Bill | BillItem | One-to-Many |
| Bill | Payment | One-to-Many |
| Bill | InsuranceClaim | One-to-Many |
| Appointment | Bill | One-to-One/Many |