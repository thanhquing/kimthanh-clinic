# 🏥 Kimthanh Clinic — System Architecture (2025+)

Kimthanh Clinic is a modern, modular Clinic Management System designed to streamline clinical operations across roles including doctors, nurses, receptionists, and admins. Built with a scalable frontend-backend split, this architecture ensures long-term maintainability and extension-readiness.

---

## 📦 Core Tech Stack

- **Frontend:** Next.js 14 + Tailwind CSS + TypeScript
- **Backend:** FastAPI (Python 3.11+)
- **Database:** PostgreSQL 16 (cả dev và prod — SQLite không được hỗ trợ, bị reject ở startup). Schema do Alembic quản; xem [docker-review.md](docker-review.md).
- **Cache / Queue:** Redis 7
- **APIs:** REST-first, OpenAPI auto-generated docs
- **State Management (Frontend):** React Query (`@tanstack/react-query`) cho toàn bộ server state; React Hook Form + Zod cho form state. Xem [frontend-architecture.md](frontend-architecture.md).
- **Authentication:** Role-based via JWT (extendable to OAuth/SAML)
- **Deployment:** Docker Compose (dev sẵn sàng; prod được defer — xem [docker-review.md](docker-review.md))

---

## 🧭 Architecture Overview

```mermaid
flowchart LR

  subgraph FE [Frontend – Next.js + Tailwind]
    FE_Public["Public Pages"]
    FE_PubBook["Public Booking"]
    FE_Login["Auth Screens"]
    FE_Dash["Role-based Dashboards"]
    FE_PAT["Patients Module"]
    FE_DOC["Doctors Module"]
    FE_APP["Appointments"]
    FE_BILL["Billing"]
    FE_INV["Inventory"]
    FE_REP["Reports"]
    FE_Queue["Queue Display (TV)"]
  end

  subgraph API [Backend – FastAPI]
    API_AUTH["/auth"]
    API_PAT["/patients"]
    API_DOC["/doctors"]
    API_APP["/appointments"]
    API_BILL["/billing"]
    API_INV["/inventory"]
    API_REP["/reports"]
    API_ADMIN["/admin"]
    API_PubBook["/public-booking"]
    API_Queue["/queue (REST & WS)"]
  end

  subgraph DB [Database – PostgreSQL 16]
    DB_Users
    DB_Patients
    DB_Doctors
    DB_Appointments
    DB_Bills
    DB_Inventory
    DB_AuditLogs
  end

  %% Connections
  FE_PAT --> API_PAT --> DB_Patients
  FE_DOC --> API_DOC --> DB_Doctors
  FE_APP --> API_APP --> DB_Appointments
  FE_BILL --> API_BILL --> DB_Bills
  FE_INV --> API_INV --> DB_Inventory
  FE_REP --> API_REP --> DB_Appointments & DB_Bills
  FE_Login --> API_AUTH --> DB_Users
  FE_Dash --> API_ADMIN --> DB_Users
  FE_PubBook --> API_PubBook --> DB_Appointments & DB_Patients
  FE_Queue --> API_Queue --> DB_Appointments

```

---

## 🧩 Modules Overview

Each module includes:
- FastAPI router in `backend/routers/`
- Domain-driven typed schemas in `backend/schemas/` directory
- SQLAlchemy models in `backend/models/` directory
- Reusable form + table components in `frontend/src/components/`

| Module         | Frontend UI Components             | Backend Routes     | Database Tables       |
|----------------|------------------------------------|---------------------|------------------------|
| Patients       | `PatientsForm.tsx`, `PatientsList` | `/patients`         | `patients`            |
| Doctors        | `DoctorsForm.tsx`, `DoctorsList`   | `/doctors`          | `doctors`             |
| Appointments   | `AppointmentsForm`, `CalendarView` | `/appointments`     | `appointments`        |
| Billing        | `BillingForm`, `InvoiceView`       | `/billing`          | `bills`               |
| Inventory      | `InventoryTable`, `StockForm`      | `/inventory`        | `inventory`           |
| Reports        | `ReportsPage`                      | `/reports`          | aggregate + computed  |
| Auth           | `LoginForm`, `RoleRedirect`        | `/auth`             | `users`               |
| Admin Settings | `AdminDashboard`, `UserManager`    | `/admin`            | `users`, `audit_logs` |
| Queue System   | `QueueDisplay`                     | `/admin/queue`      | `appointments`        |
| Public Booking | `PublicBookingForm`                | `/public-booking`   | `appointments`, `patients` |

---

## 🔐 Roles & Access Matrix

| Role         | Permissions Summary |
|--------------|---------------------|
| Admin        | All access, settings, users, audit |
| Doctor       | Appointments, records, prescriptions |
| Nurse        | Vitals, assist doctors, limited patient info |
| Receptionist | Scheduling, billing, patient intake |
| Patient*     | View prescriptions, appointments (optional) |

---

## ⚙️ Backend Conventions

- All endpoints use `/api/v1/{module}` pattern
- Pydantic schemas for type-safe request/response (split logically in `backend/schemas/`)
- Centralized database session with context-managed commits
- Error handling via custom `HTTPException` mappers
- Logs structured (ready for ELK/Datadog)
- WebSockets (`backend/core/websocket.py`) power real-time updates for the Queue System

---

## 🖥️ Frontend Conventions

- Modular components grouped by feature
- Uses App Router with RSC optimizations
- API calls wrapped via `/utils/api.ts`
- Forms use `zod` + `react-hook-form` validation
- Dynamic route guards based on role

---

## 🧪 Testing & CI/CD

- Backend: `pytest` with async test DB
- Frontend: `playwright` (planned)
- GitHub Actions: lint → test → build
- Deploy: Docker + Render/Vercel (optional Helm)

---

## 🧠 Future Enhancements

- [ ] Role-permission matrix in DB
- [ ] Lab reports + uploads
- [ ] Multi-language + dark mode
- [ ] Patient portal
- [ ] Staff scheduling
- [ ] Mobile PWA

---

Built for clarity. Modular by design. Scalable by default.