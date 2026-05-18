# 🎨 Kimthanh Clinic — Design Patterns

Tài liệu này liệt kê tất cả các design patterns được sử dụng trong dự án. Hiểu các patterns này giúp AI model nắm được cách tổ chức code và có thể mở rộng codebase một cách nhất quán.

---

## 1. Backend Patterns

### 1.1 Layered Architecture (3-Tier)

```
┌─────────────────────────────────────┐
│  Routers (Presentation Layer)       │  ← Xử lý HTTP, validation
├─────────────────────────────────────┤
│  Core Services (Business Layer)     │  ← Business logic
├─────────────────────────────────────┤
│  Models (Data Access Layer)         │  ← SQLAlchemy ORM
└─────────────────────────────────────┘
```

**Implementation:**
- **Routers:** `backend/routers/*.py` — FastAPI route handlers
- **Core:** `backend/core/*.py` — Config, security, audit, database
- **Models:** `backend/models/*.py` — SQLAlchemy models

### 1.2 Data Mapper / Repository Pattern (via SQLAlchemy)

Models (SQLAlchemy ORM classes) act as Data Mapper layer. Database access qua `Session` được inject qua FastAPI `Depends`.

**Key file:** `backend/core/database.py`
```python
def get_db():
    """Yield a database session and ensure proper cleanup."""
    db = SessionLocal()
    try:
        yield db
    except Exception as e:
        db.rollback()
        raise
    finally:
        db.close()
```

### 1.3 Dependency Injection (FastAPI native)

Tất cả các dependencies được inject qua FastAPI `Depends()`:

```python
# Role-based dependency injection
require_admin = require_role("admin")
require_doctor = require_role(["admin", "doctor"])
require_nurse = require_role(["admin", "doctor", "nurse"])
require_receptionist = require_role(["admin", "receptionist"])

# Usage in routes
@router.get("/users")
async def get_users(
    current_user: models.User = Depends(require_admin),  # ← Auto check role
    db: Session = Depends(get_db),                       # ← Auto provide DB session
):
    ...
```

### 1.4 Strategy Pattern (via Role Guards)

Role-based access control sử dụng hàm factory `require_role()` trả về dependency callable:

```python
def require_role(required_roles: Union[str, list[str]]):
    if isinstance(required_roles, str):
        required_roles = [required_roles]

    def role_checker(current_user: models.User = Depends(get_current_active_user)):
        if current_user.role not in required_roles:
            raise HTTPException(status_code=403, detail="Access denied")
        return current_user

    return role_checker
```

### 1.5 Singleton Pattern (Settings)

`backend/core/config.py` — Class `Settings` được instantiate 1 lần duy nhất:
```python
settings = Settings(_env_file=".env", _env_file_encoding="utf-8")
```

### 1.6 Observer Pattern (Audit Logging)

`backend/core/audit.py` — AuditLogger tự động ghi log mọi hành động CRUD:
```python
# Mọi thao tác CRUD đều được ghi vào audit_logs
AuditLogger.log_create(db, user_id, "patients", record_id, new_values, request)
AuditLogger.log_update(db, user_id, "patients", record_id, old_values, new_values, request)
AuditLogger.log_delete(db, user_id, "patients", record_id, old_values, request)
AuditLogger.log_login(db, user_id, success, request)
AuditLogger.log_logout(db, user_id, request)
```

### 1.7 Factory Pattern (ID Generation)

Tất cả entity IDs được generate qua dedicated functions:
```python
generate_patient_id()       # → P20250101A1B2C3
generate_doctor_id()        # → D20250101A1B2C3
generate_appointment_id()   # → A20250101A1B2C3
generate_bill_id()          # → B20250101A1B2C3
generate_payment_id()       # → PAY20250101A1B2C3
```

### 1.8 Context Manager (Lifespan)

FastAPI lifespan pattern dùng `@asynccontextmanager`:
```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create tables, initialize services
    Base.metadata.create_all(bind=engine)
    yield
    # Shutdown: cleanup
    print("Shutting down...")
```

### 1.9 Schema Validation Pattern (Pydantic)

Request/Response được validate qua Pydantic schemas:
- `backend/schemas/auth.py` → `UserCreate`, `UserUpdate`, `Token`, `User`
- `backend/schemas/patient.py` → `PatientCreate`, `PatientUpdate`, `Patient`
- `backend/schemas/doctor.py` → `DoctorCreate`, `DoctorUpdate`, `Doctor`
- `backend/schemas/appointment.py` → `AppointmentCreate`, `AppointmentUpdate`, `Appointment`
- `backend/schemas/billing.py` → `BillCreate`, `BillUpdate`, `Bill`
- `backend/schemas/common.py` → `PaginatedResponse`, etc.

---

## 2. Frontend Patterns

### 2.1 Container/Presentational Pattern

Tách biệt logic data fetching và UI rendering:
- **Containers:** `frontend/src/hooks/use-*.ts` — Custom hooks chứa logic data fetching
  - `use-auth.ts`, `use-doctors.ts`, `use-patients.ts`
- **Presentational:** `frontend/src/components/**/*.tsx` — Components thuần UI
  - `PatientList.tsx`, `DoctorList.tsx`, `BillList.tsx`

### 2.2 Compound Components Pattern (Radix UI)

Sử dụng Radix UI primitives:
```tsx
// Dialog, DropdownMenu, Tabs, Tooltip đều là compound components
<Dialog.Root>
  <Dialog.Trigger>Open</Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Title>Title</Dialog.Title>
    <Dialog.Description>Description</Dialog.Description>
  </Dialog.Content>
</Dialog.Root>
```

### 2.3 Custom Hook Pattern

Data fetching logic được extract vào custom hooks:
```
frontend/src/hooks/
├── use-auth.ts       # Authentication logic
├── use-doctors.ts    # Doctor CRUD operations
└── use-patients.ts   # Patient CRUD operations
```

### 2.4 State Management Stack

- **Server State:** `@tanstack/react-query` — API data fetching & caching
- **Form State:** `react-hook-form` + `zod` — Form validation
- **UI State:** `zustand` — Lightweight global state
- **URL State:** Next.js App Router params

### 2.5 Form Validation Pattern (Zod + React Hook Form)

```tsx
// zod schema → react-hook-form resolver
const schema = z.object({
  first_name: z.string().min(2),
  last_name: z.string().min(2),
  email: z.string().email(),
});

const form = useForm<FormData>({
  resolver: zodResolver(schema),
});
```

### 2.6 App Router Pattern (Next.js 14)

Sử dụng App Router với file-based routing:
```
src/app/
├── layout.tsx                    # Root layout
├── page.tsx                      # Home page
├── auth/login/page.tsx           # /auth/login
├── dashboard/
│   ├── layout.tsx                # Dashboard layout (sidebar + header)
│   ├── page.tsx                  # /dashboard
│   ├── analytics/page.tsx        # /dashboard/analytics
│   ├── appointments/page.tsx     # /dashboard/appointments
│   ├── billing/page.tsx          # /dashboard/billing
│   ├── doctors/page.tsx          # /dashboard/doctors
│   ├── inventory/page.tsx        # /dashboard/inventory
│   ├── patients/page.tsx         # /dashboard/patients
│   ├── records/page.tsx          # /dashboard/records
│   └── system/page.tsx           # /dashboard/system
```

### 2.7 Component Composition Pattern

Components được chia theo feature domain:
```
src/components/
├── appointments/      # Appointment-specific components
├── bills/             # Billing-specific components
├── charts/            # Chart/report components
├── doctors/           # Doctor-specific components
├── forms/             # Form components (all modules)
├── inventory/         # Inventory-specific components
├── layout/            # Layout components (Header, Sidebar)
├── patients/          # Patient-specific components
├── providers/         # Context providers
├── records/           # Record-specific components
└── ui/                # Reusable UI primitives
```

### 2.8 UI Primitive Pattern

`frontend/src/components/ui/` chứa các UI components tái sử dụng:
- `Button`, `Input`, `Label`, `Card`, `Table`
- `Dialog`, `DropdownMenu`, `Tabs`, `Tooltip`
- `Badge`, `Alert`, `LoadingSpinner`
- `NotificationSystem`, `ThemeToggle`

---

## 3. Infrastructure Patterns

### 3.1 Docker Multi-Stage Build

```
docker-compose.dev.yml   →   Development (SQLite, hot-reload)
docker-compose.prod.yml  →   Production (PostgreSQL, optimized)
docker-compose.yml       →   Base configuration
```

### 3.2 Environment Configuration

```
.env                              → Environment variables
backend/core/config.py            → Pydantic Settings class
├── DATABASE_URL                  → SQLite/PostgreSQL
├── TOKEN_SECRET_KEY              → JWT secret
├── ACCESS_TOKEN_EXPIRE_MINUTES   → Token TTL
└── Feature flags                 → ENABLE_MFA, ENABLE_AUDIT_LOGS, etc.
```

### 3.3 Database Migration (Alembic)

```
alembic/
├── env.py                    → Migration environment config
├── script.py.mako            → Migration template
└── versions/
    └── 4760d498899b_...      → Add users table migration
```

### 3.4 Test Architecture

```
backend/tests/
├── test_api.py               → Basic API tests
├── test_appointments.py      → Appointment tests
├── test_auth.py              → Auth unit tests
├── test_auth_integration.py  → Auth integration tests
├── test_billing.py           → Billing tests
├── test_comprehensive.py     → Comprehensive tests
├── test_dashboard.py         → Dashboard tests
├── test_integration.py       → General integration tests
└── test_patients.py          → Patient tests

frontend/src/__tests__/
├── components/
│   ├── AuthContext.test.tsx
│   ├── Sidebar.test.tsx
│   └── UI/Card.test.tsx
└── pages/
    └── LoginPage.test.tsx
```

---

## 4. Anti-Patterns Cần Tránh

### ❌ Không nên:
- Gọi trực tiếp database từ frontend
- Hardcode credentials ngoài dev mode
- Bỏ qua audit logging cho CRUD operations
- Tạo component không theo feature grouping
- Sử dụng `any` type trong TypeScript
- Viết business logic trong router (đưa vào core/)

### ✅ Nên:
- Mọi API call qua hooks (use-*.ts)
- Validate input với Zod schemas
- Log mọi hành động quan trọng qua AuditLogger
- Components theo feature domain
- Type-safe với Pydantic (backend) và TypeScript (frontend)
- Router chỉ làm route handling, business logic trong core/