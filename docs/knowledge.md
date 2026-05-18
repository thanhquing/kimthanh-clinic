# 🧠 Kimthanh Clinic — Critical Knowledge

Tài liệu này chứa các kiến thức quan trọng, conventions, best practices, các quyết định kiến trúc và "gotchas" khi làm việc với dự án. Đây là file QUAN TRỌNG NHẤT cho AI model tham khảo trước khi bắt đầu code.

---

## 1. Tech Stack Versions

| Component | Technology | Version |
|-----------|-----------|---------|
| Backend Framework | FastAPI | Latest (Python 3.11+) |
| Frontend Framework | Next.js | 14.0.4 |
| UI Framework | React | 18.2.0 |
| CSS Framework | Tailwind CSS | 3.4.3 |
| Language (Frontend) | TypeScript | 5.3.3 |
| ORM | SQLAlchemy | Latest |
| Auth | JWT (python-jose) | Latest |
| Forms | react-hook-form | 7.48.2 |
| Validation | zod | 3.22.4 |
| State (Server) | @tanstack/react-query | 5.17.9 |
| State (UI) | zustand | 4.4.7 |
| Animations | framer-motion | 10.16.16 |
| Charts | recharts | 2.8.0 |
| Icons | lucide-react | 0.303.0 |
| UI Primitives | @radix-ui | Various |

---

## 2. Development Mode Credentials

Khi chạy ở development mode (`DEV_MODE=true`), hệ thống có hardcoded credentials:

```
admin   / admin123   → Role: admin
doctor  / doctor123  → Role: doctor
staff   / staff123   → Role: staff
```

**Quan trọng:** Các credentials này tạo token với `user_id=1`. Khi update code auth, phải giữ lại cơ chế này để không break development workflow.

---

## 3. Database Configuration

### SQLite (Development)
- Default URL: `sqlite:///./hospital.db`
- PRAGMA settings: `foreign_keys=ON`, `journal_mode=WAL`, `synchronous=NORMAL`
- Multi-thread enabled: `check_same_thread=False`
- Pool size: 1 connection

### PostgreSQL (Production)
- Connection pooling với QueuePool
- `pool_size=20`, `max_overflow=10`
- Connection health check: `pool_pre_ping=True`
- Connection recycle: 3600s (1 hour)

### Environment variable
```
DATABASE_URL=sqlite:///./hospital.db    # Dev
DATABASE_URL=postgresql://user:pass@localhost:5432/kimthanh_clinic   # Prod
```

---

## 4. Authentication Flow

### Token Structure
```json
{
  "sub": "username",
  "user_id": 1,
  "role": "admin",
  "exp": 1234567890
}
```

### Token Lifetimes
- Access Token: `ACCESS_TOKEN_EXPIRE_MINUTES` (default 30 phút)
- Refresh Token: `REFRESH_TOKEN_EXPIRE_DAYS` (default 30 ngày)

### Role Hierarchy
```
admin
├── doctor
│   └── nurse
├── receptionist
└── staff
```

### Role Access Rules
```python
require_admin        = ["admin"]
require_doctor       = ["admin", "doctor"]
require_nurse        = ["admin", "doctor", "nurse"]
require_receptionist = ["admin", "receptionist"]
require_staff        = ["admin", "doctor", "nurse", "receptionist", "staff"]
```

---

## 5. ID Generation Convention

Tất cả entity IDs tuân theo format:

```
{1 ký tự prefix}{YYYYMMDD}{6 ký tự hex random}
```

| Entity | Prefix | Ví dụ |
|--------|--------|-------|
| Patient | P | `P20250101A1B2C3` |
| Doctor | D | `D20250101A1B2C3` |
| Appointment | A | `A20250101A1B2C3` |
| Bill | B | `B20250101A1B2C3` |
| Payment | PAY | `PAY20250101A1B2C3` |
| Prescription | PR | `PR20250101A1B2C3` |
| Inventory | I | `I20250101A1B2C3` |
| Transaction | T | `T20250101A1B2C3` |
| Record | R | `R20250101A1B2C3` |

**Tất cả ID generators nằm trong `backend/core/security.py`**

---

## 6. Audit Logging System

### Các action types được log
- `USER_REGISTERED` — Đăng ký user mới
- `LOGIN_SUCCESS` / `LOGIN_FAILED` — Đăng nhập
- `LOGOUT` — Đăng xuất
- `CREATE` — Tạo record mới
- `UPDATE` — Cập nhật record
- `DELETE` — Xóa record

### AuditLog model structure
```python
class AuditLog:
    id          # Primary key
    user_id     # FK → users.id (nullable — vì login fail không có user)
    action      # String (LOGIN_SUCCESS, CREATE, UPDATE, DELETE, etc.)
    table_name  # Tên bảng bị tác động
    record_id   # ID của record bị tác động
    old_values  # JSON string của giá trị cũ
    new_values  # JSON string của giá trị mới
    ip_address  # IP của request
    user_agent  # User agent của request
    created_at  # Timestamp
```

**Quan trọng:** Mọi endpoint CRUD PHẢI gọi AuditLogger tương ứng.

---

## 7. CORS Configuration

Allowed origins trong development:
```
http://localhost:3000
http://127.0.0.1:3000
http://localhost:3001
http://127.0.0.1:3001
http://localhost:5173
http://127.0.0.1:5173
http://localhost:8080
http://127.0.0.1:8080
https://kimthanh-clinic.vercel.app
```

CORS cũng hỗ trợ regex pattern: `https?://(localhost|127\.0\.0\.1)(:\d{1,5})?`

---

## 8. File Structure Conventions

### Backend
```
backend/
├── main.py                  # FastAPI app entry point
├── core/                    # Business logic layer
│   ├── config.py            # Settings
│   ├── database.py          # DB engine & session
│   ├── security.py          # Auth & JWT
│   ├── audit.py             # Audit logging
│   └── ...
├── models/                  # SQLAlchemy models (Data layer)
│   ├── user.py
│   ├── patient.py
│   ├── doctor.py
│   ├── appointment.py
│   └── billing.py
├── routers/                 # FastAPI route handlers (Presentation layer)
│   ├── auth.py
│   ├── patients.py
│   ├── doctors.py
│   ├── appointments.py
│   ├── billing.py
│   └── dashboard.py
├── schemas/                 # Pydantic schemas
│   ├── auth.py
│   ├── patient.py
│   ├── doctor.py
│   ├── appointment.py
│   └── billing.py
└── tests/                   # Test files
```

### Frontend
```
frontend/src/
├── app/                     # Next.js App Router pages
│   ├── layout.tsx           # Root layout
│   ├── page.tsx             # Home page
│   ├── auth/login/          # Auth pages
│   └── dashboard/           # Dashboard pages (per feature)
├── components/              # React components
│   ├── ui/                  # Shared UI primitives
│   ├── layout/              # Layout components
│   ├── forms/               # Form components (all modules)
│   ├── appointments/        # Appointment-specific
│   ├── bills/               # Billing-specific
│   ├── charts/              # Chart/report
│   ├── doctors/             # Doctor-specific
│   ├── inventory/           # Inventory-specific
│   ├── patients/            # Patient-specific
│   ├── records/             # Record-specific
│   └── providers/           # Context providers
├── hooks/                   # Custom React hooks
│   ├── use-auth.ts
│   ├── use-doctors.ts
│   └── use-patients.ts
└── types/                   # TypeScript type definitions
    └── api.ts
```

---

## 9. API Convention

### URL Structure
```
/api/v1/{module}/{action}
```

### Pagination
Query parameters: `skip` (offset), `limit` (page size)

### Error Response Format
```json
{
  "message": "Error description",
  "error_code": "ERROR_CODE",
  "detail": "Detailed error message (only in DEBUG mode)"
}
```

### Health Check
```
GET /health → {"status": "healthy", "version": "1.0.0"}
```

---

## 10. Docker Configuration

### Services
- `backend` — FastAPI app (port 8000)
- `frontend` — Next.js app (port 3000)
- `nginx` — Reverse proxy (port 80/443)

### Dev vs Prod
- **Dev:** `docker-compose.dev.yml` — SQLite, hot-reload, DEBUG=true
- **Prod:** `docker-compose.prod.yml` — PostgreSQL, optimized builds

---

## 11. Key Settings & Feature Flags

Tất cả settings trong `backend/core/config.py`:

| Setting | Default | Mô tả |
|---------|---------|-------|
| DEBUG | True | Debug mode |
| DEV_MODE | True | Development mode bypass |
| test_mode | False | Test mode bypass |
| ENABLE_MFA | True | Multi-factor auth |
| ENABLE_PASSWORD_RESET | True | Password reset |
| ENABLE_EMAIL_VERIFICATION | True | Email verification |
| ENABLE_AUDIT_LOGS | True | Audit logging |
| ENABLE_FILE_UPLOAD | True | File upload |
| REDIS_ENABLED | False | Redis cache |
| ENABLE_PROMETHEUS | False | Prometheus metrics |
| RATE_LIMIT_PER_MINUTE | 60 | API rate limit |
| MAX_UPLOAD_SIZE | 10MB | File upload limit |

---

## 12. Common Gotchas & Tips

### ⚠️ Database
- **SQLite chỉ dùng cho dev/test** — không dùng trong production
- Database tables được auto-create qua `Base.metadata.create_all()` trong lifespan
- Không dùng migration trong dev (Alembic cho production)

### ⚠️ Authentication
- Dev mode (`DEV_MODE=true`) bypass auth cho các endpoints test
- `test_mode=True` tạo mock user khi không có credentials
- Token secret được generate random mỗi lần khởi động — tokens từ lần chạy trước sẽ invalid

### ⚠️ Frontend
- Không sử dụng `"use client"` trừ khi cần thiết — ưu tiên RSC
- Mọi API call qua custom hooks, không gọi trực tiếp fetch/axios trong components
- Forms luôn validate với Zod schema TRƯỚC khi submit
- Tailwind classes dùng `cn()` utility (từ `clsx` + `tailwind-merge`)

### ⚠️ General
- Không hardcode URLs — dùng biến môi trường
- Không push `.env` files lên git
- Backup database trước khi chạy migration
- Test với `pytest` (backend) và `jest` (frontend)

---

## 13. Deployment Checklist

- [ ] Set `DEBUG=False`, `DEV_MODE=False`
- [ ] Switch `DATABASE_URL` to PostgreSQL
- [ ] Generate secure `TOKEN_SECRET_KEY`
- [ ] Configure proper CORS origins
- [ ] Enable Redis for rate limiting
- [ ] Run Alembic migrations
- [ ] Build frontend: `npm run build`
- [ ] Test health check endpoint