# Kimthanh Clinic - Database, API, UI/UX Relationship Map

Purpose: make the current Python backend, SQLAlchemy database models, frontend axios APIs, and UI flows easy for AI agents and engineers to understand before optimizing business logic, flow, or schema.

Source of truth reviewed:

- Backend models: `backend/models/*.py`
- Backend routers: `backend/routers/*.py`
- Backend services: `backend/core/stock_service.py`, `backend/core/queue_service.py`
- Frontend API client: `frontend/src/lib/api.ts`
- Frontend query keys/hooks: `frontend/src/lib/query-keys.ts`, `frontend/src/hooks/*.ts`
- Frontend pages: `frontend/src/app/**/page.tsx`

## 1. System Shape

```mermaid
flowchart LR
  PublicUI["Public UI\n/, /booking, /booking/success"] --> PublicClient["publicClient axios\nno JWT"]
  StaffUI["Dashboard UI\n/dashboard/*"] --> AuthClient["apiClient axios\nBearer JWT + response unwrap"]
  DisplayUI["Room Display\n/display/[doctorId]"] --> AuthClient
  PublicClient --> FastAPI["FastAPI routers"]
  AuthClient --> FastAPI
  FastAPI --> DB[("PostgreSQL\nSQLAlchemy models\nAlembic migrations")]
  FastAPI --> Services["Core services\nstock_service, queue_service,\nsecurity, audit, rate_limit"]
  FastAPI --> WebSocket["/ws/queue/{doctor_id}"]
  WebSocket --> StaffUI
  WebSocket --> DisplayUI
```

Key conventions:

- All normal backend responses use `StandardResponse`: `{ success, data, error_code, message, details }`.
- `frontend/src/lib/api.ts` unwraps `StandardResponse.data` in axios interceptors.
- Authenticated dashboard APIs use `apiClient`; public booking APIs use `publicClient`.
- React Query keys are centralized in `frontend/src/lib/query-keys.ts`.
- Database schema is managed by Alembic. Do not rely on `Base.metadata.create_all()`.

## 2. Database ERD

```mermaid
erDiagram
  USERS ||--o{ USER_SESSIONS : owns
  USERS ||--o{ PASSWORD_RESET_TOKENS : requests
  USERS ||--o{ AUDIT_LOGS : creates
  USERS ||--o{ APPOINTMENTS : creates
  USERS }o--o| DOCTORS : linked_doctor_account
  USERS ||--o{ PATIENT_DOCUMENTS : uploads
  USERS ||--o{ MEDICAL_RECORDS : creates
  USERS ||--o{ STOCK_MOVEMENTS : performs

  PATIENTS ||--o{ APPOINTMENTS : books
  PATIENTS ||--o{ BILLS : receives
  PATIENTS ||--o{ MEDICAL_RECORDS : has
  PATIENTS ||--o{ PATIENT_DOCUMENTS : owns

  DOCTORS ||--o{ APPOINTMENTS : serves
  DOCTORS ||--o{ MEDICAL_RECORDS : writes
  DOCTORS ||--o{ DOCTOR_SHIFTS : works

  APPOINTMENTS ||--o| BILLS : billed_by
  BILLS ||--o{ BILL_ITEMS : contains
  BILLS ||--o{ PAYMENTS : paid_by
  BILLS ||--o{ INSURANCE_CLAIMS : claims

  DRUGS ||--o{ INVENTORY_ITEMS : catalog_link
  INVENTORY_ITEMS ||--o{ INVENTORY_BATCHES : batches
  INVENTORY_ITEMS ||--o{ STOCK_MOVEMENTS : ledger
  INVENTORY_BATCHES ||--o{ STOCK_MOVEMENTS : movement_batch

  APPOINTMENTS ||--o| PAYMENT_INTENTS : public_online_payment_by_code

  CLINIC_SETTINGS ||--|| CLINIC_SETTINGS : singleton
  NOTIFICATION_CONFIG ||--|| NOTIFICATION_CONFIG : singleton
  SERVICES ||--o{ BILL_ITEMS : conceptual_service_line
  LEADS ||--|| LEADS : marketing_contact
  EQUIPMENT_ASSETS ||--|| EQUIPMENT_ASSETS : standalone_assets
```

Important schema notes:

| Area | Current design | Implication |
|---|---|---|
| Queue | No separate `queue` table. Queue is derived from `appointments.status`, `check_in_time`, `queue_type`, and `queue_number`. | Any queue optimization must preserve appointment status semantics or introduce a migration path. |
| Online booking payment | `payment_intents.appointment_id` stores public `appointment_id` string, not FK to `appointments.id`. | Easy public lookup, but weak referential integrity. |
| Medical record prescription | `prescription_notes` is free text; optional `dispensed_items` payload deducts inventory through stock ledger. | Stock movement is structured, but prescription content is not queryable as line items. |
| Inventory | `inventory_batches` stores physical lot quantities; `stock_movements` is the audit ledger. | Mutations must go through `stock_service` to keep stock and ledger consistent. |
| Billing money fields | Billing amounts use `Float`. | Monetary rounding risk; should move to `Numeric(12,2)`/Decimal. |
| Services | `services` exists, but `bill_items.item_name` is free text and has no FK. | Billing lines can drift from service catalog pricing/names. |
| Audit | `audit_logs.table_name` and `record_id` are generic fields. | Flexible, but not FK-enforced. |

## 3. Main Tables by Domain

| Domain | Tables | Primary UI surfaces | Main APIs |
|---|---|---|---|
| Auth and staff | `users`, `user_sessions`, `password_reset_tokens`, `audit_logs` | `/auth/login`, `/dashboard/settings/users`, `/dashboard/audit-logs`, profile settings | `/auth/login`, `/auth/me`, `/auth/users`, `/auth/audit-logs` |
| Patient CRM/EHR | `patients`, `patient_documents`, `medical_records` | `/dashboard/patients`, `/dashboard/patients/[id]`, `/dashboard/records`, `/dashboard/consultation` | `/patients`, `/patients/{id}/documents`, `/medical-records` |
| Doctors and schedule | `doctors`, `doctor_shifts` | `/dashboard/doctors`, `/dashboard/doctors/[id]`, public booking doctor selection | `/doctors`, `/doctors/{id}/shifts`, `/public/doctors`, `/public/slots` |
| Appointments and queue | `appointments` | `/dashboard/appointments`, `/dashboard/checkin`, `/dashboard/consultation`, `/display/[doctorId]` | `/appointments`, `/appointments/today`, `/appointments/{id}/check-in`, `/admin/queue/*` |
| Billing | `bills`, `bill_items`, `payments`, `insurance_claims`, `payment_intents` | `/dashboard/billing`, `/dashboard/billing/[id]`, public booking success payment polling | `/billing/bills`, `/billing/bills/{id}/payments`, `/public/payments/intent/{id}` |
| Inventory and drugs | `drugs`, `inventory_items`, `inventory_batches`, `stock_movements`, `equipment_assets` | `/dashboard/inventory`, consultation drug autocomplete | `/drugs`, `/inventory/items`, `/inventory/items/{id}/batches`, `/inventory/movements`, `/equipment` |
| Clinic settings | `clinic_settings`, `notification_config`, `services` | `/dashboard/settings/*`, landing/public booking metadata | `/settings/clinic`, `/settings/notifications`, `/services` |
| Marketing | `leads` | Landing contact form | `/public/leads` |

## 4. API to UI/UX Map

| Frontend route/component | API object in `api.ts` | Backend endpoints | UX responsibility |
|---|---|---|---|
| `/` landing | `leadsAPI.create`, public metadata | `POST /public/leads` | Collect marketing contacts. |
| `/booking` wizard | `bookingAPI` | `GET /public/specializations`, `GET /public/doctors`, `GET /public/slots`, `POST /public/patient-lookup`, `POST /public/booking/create` | Patient selects specialty, doctor, slot, patient info, payment method. |
| `/booking/success` | `bookingAPI.getPaymentIntent`, `bookingAPI.getAppointment` | `GET /public/payments/intent/{intent_id}`, `GET /public/appointments/{appointment_id}` | Show queue number, QR/payment status, appointment lookup after refresh. |
| `/auth/login` | `authAPI.login` | `POST /auth/login` | Form login; stores JWT in local storage. |
| `/dashboard` | `dashboardAPI`, `analyticsAPI` | `/dashboard/stats`, `/dashboard/analytics/*` | Operational KPIs and charts. |
| `/dashboard/patients` | `patientsAPI` | `/patients/`, `/patients/stats` | Search/list/create/edit patients. |
| `/dashboard/patients/[id]` | `patientsAPI`, `recordsAPI`, `billingAPI`, document APIs | `/patients/{id}`, `/patients/{id}/appointments`, `/patients/{id}/bills`, `/medical-records/patient/{id}`, `/patients/{id}/documents` | Patient profile timeline, documents, bills, appointments. |
| `/dashboard/doctors` | `doctorsAPI` | `/doctors/`, `/doctors/specializations` | Doctor directory CRUD. |
| `/dashboard/doctors/[id]` | `doctorsAPI` | `/doctors/{id}`, `/doctors/{id}/appointments`, `/doctors/{id}/shifts`, `/doctors/{id}/stats` | Doctor details, monthly stats, shifts. |
| `/dashboard/appointments` | `appointmentsAPI`, `doctorsAPI`, `patientsAPI` | `/appointments/`, `/appointments/{id}/status`, `/appointments/{id}/check-in` | Calendar/list status management and check-in. |
| `/dashboard/checkin` | `appointmentsAPI.lookup`, `appointmentsAPI.listToday`, `appointmentsAPI.checkIn` | `/appointments/lookup`, `/appointments/today`, `/appointments/{id}/check-in` | Reception check-in by code/name/phone. |
| `/dashboard/consultation` | `queueAPI`, `recordsAPI`, `drugsAPI`, `inventoryAPI` | `/admin/queue/room-display`, `/admin/queue/call-next`, `/admin/queue/no-show`, `/medical-records`, `/drugs`, `/inventory/check-availability` | Doctor workspace: current/waiting patient, record creation, prescription, stock deduction, call next. |
| `/display/[doctorId]` | `queueAPI.getRoomDisplay`, WebSocket | `/admin/queue/room-display`, `/ws/queue/{doctor_id}` | Waiting room display. |
| `/dashboard/billing` | `billingAPI` | `/billing/bills`, `/billing/stats` | Bill list, create bill, collect payment. |
| `/dashboard/billing/[id]` | `billingAPI`, `patientsAPI`, `appointmentsAPI` | `/billing/bills/{id}`, `/billing/bills/{id}/payments`, `/billing/bills/{id}/vietqr`, `/billing/bills/{id}/payment-status`, `/billing/bills/{id}/email` | Invoice detail, payments, VietQR, email. |
| `/dashboard/records` | `recordsAPI` | `/medical-records`, `/medical-records/count` | Search and manage EHR records. |
| `/dashboard/inventory` | `inventoryAPI`, `equipmentAPI` | `/inventory/*`, `/equipment/*` | Medications, consumables, batches, movements, alerts, equipment. |
| `/dashboard/settings/*` | `authAPI`, `settingsAPI`, `servicesAPI` | `/auth/users`, `/settings/clinic`, `/settings/notifications`, `/services` | Clinic profile, notifications, services, user admin. |

## 5. Core Business Flows

### 5.1 Public Booking Flow

```mermaid
sequenceDiagram
  actor Patient
  participant UI as BookingWizard
  participant API as publicClient
  participant BE as /public router
  participant DB as Database

  Patient->>UI: Select specialization
  UI->>API: GET /public/specializations
  API->>BE: request
  BE->>DB: active doctors distinct specialization
  DB-->>BE: specializations
  BE-->>UI: data

  Patient->>UI: Select doctor and date
  UI->>API: GET /public/doctors, GET /public/slots
  BE->>DB: doctor + active appointments
  BE-->>UI: available slots

  Patient->>UI: Enter phone/patient info
  UI->>API: POST /public/patient-lookup
  BE->>DB: find patient by phone
  BE-->>UI: existing patient or not found

  Patient->>UI: Submit booking
  UI->>API: POST /public/booking/create
  BE->>DB: create patient if needed
  BE->>DB: conflict check exact scheduled_datetime
  BE->>DB: create appointment with queue_number
  alt payment_method ONLINE
    BE->>DB: create payment_intent
  end
  BE-->>UI: booking id, queue number, QR, payment intent
```

Current constraints:

- Public slots are generated from hard-coded morning/afternoon ranges and 30-minute duration.
- Doctor shifts exist in `doctor_shifts`, but public slot generation currently does not depend on doctor-specific shifts.
- Conflict check in public booking checks exact `scheduled_datetime`; admin appointment update checks overlapping duration.

Optimization targets:

- Replace hard-coded public slots with `clinic_settings.working_hours`, `clinic_settings.slot_duration_minutes`, and `doctor_shifts`.
- Use one shared conflict-check function for public booking and dashboard appointment create/update.
- Add a database-level exclusion constraint or unique partial index to protect against race-condition double booking.

### 5.2 Check-in and Queue Flow

```mermaid
stateDiagram-v2
  [*] --> scheduled: appointment created
  scheduled --> scheduled_checked_in: POST /appointments/{id}/check-in\nsets check_in_time and queue_number
  confirmed --> scheduled_checked_in: check-in normalizes back to scheduled
  scheduled_checked_in --> in_progress: POST /admin/queue/call-next
  in_progress --> completed: next call-next or finish consultation
  scheduled_checked_in --> cancelled: POST /admin/queue/no-show
  scheduled --> cancelled: cancel/delete flows
```

Queue selection rule in `backend/routers/queue.py`:

1. Filter today's appointments for the doctor.
2. Include `IN_PROGRESS` as current patient.
3. Include `SCHEDULED` with non-null `check_in_time` as waiting patients.
4. Sort waiting list by `queue_type`: `PRIORITY` first, then `NORMAL`.
5. Within each priority bucket, sort by `check_in_time`.

Optimization targets:

- Rename `no-show` behavior or status: current endpoint sets `CANCELLED`, while the model has `NO_SHOW`.
- Add explicit status transition rules to prevent invalid transitions such as completed back to scheduled.
- Consider `queue_events` table if the clinic needs historical queue analytics: called_at, started_at, completed_at, no_show_at.

### 5.3 Consultation and Inventory Deduction Flow

```mermaid
sequenceDiagram
  actor Doctor
  participant UI as /dashboard/consultation
  participant Queue as queueAPI
  participant Records as recordsAPI
  participant Stock as stock_service
  participant DB as Database

  UI->>Queue: GET /admin/queue/room-display
  Queue->>DB: current + waiting appointments
  Queue-->>UI: active patient context
  Doctor->>UI: Adds diagnosis and prescription
  UI->>Records: POST /medical-records with dispensed_items
  Records->>Stock: check_availability(lines)
  alt stock insufficient
    Stock-->>Records: issue list
    Records-->>UI: error_code 4045 + details.issues
    UI->>Doctor: show StockInsufficientDialog
  else stock ok
    Records->>DB: create medical_records row
    Records->>Stock: dispense_stock FIFO per item
    Stock->>DB: update inventory_batches + stock_movements
    Records-->>UI: saved record
    UI->>Queue: POST /admin/queue/call-next
  end
```

Current constraints:

- Prescription text is stored as formatted text in `medical_records.prescription_notes`.
- Inventory deduction lines are sent separately as `dispensed_items`.
- Quantity calculation in FE is heuristic: first integer in dosage × first integer in frequency × first integer in duration.

Optimization targets:

- Add structured prescription tables:
  - `prescription_lines(id, medical_record_id, drug_id, inventory_item_id, dosage, frequency, duration, qty, instruction, created_at)`
  - Optionally `prescription_dispenses(id, prescription_line_id, stock_movement_id)`
- Move quantity calculation validation to backend or make backend recompute from structured fields.
- Enforce transaction atomicity for record creation + all stock movements. Current flow commits record before dispensing; if a later dispense fails unexpectedly, the record may exist without complete stock deduction.

### 5.4 Billing and Payment Flow

```mermaid
flowchart TD
  CreateBill["Create bill\n/billing/bills"] --> Bill["bills"]
  Bill --> BillItems["bill_items"]
  Bill --> Collect["POST /billing/bills/{id}/payments"]
  Collect --> Payment["payments"]
  Collect --> UpdateBill["Update paid_amount\nand payment_status"]
  Bill --> VietQR["GET /billing/bills/{id}/vietqr"]
  Bill --> Email["POST /billing/bills/{id}/email"]
  PublicBooking["Public ONLINE booking"] --> Intent["payment_intents"]
```

Current constraints:

- Dashboard billing uses `bills` and `payments`.
- Public booking online payment uses `payment_intents` tied to public appointment code.
- There is no clear bridge that converts a paid public `payment_intent` into a `Payment` row or marks the appointment paid, unless handled by an external/manual process not visible in the reviewed source.

Optimization targets:

- Introduce a payment reconciliation flow:
  - webhook/manual confirmation updates `payment_intents.status`
  - marks `appointments.is_paid = true`
  - optionally creates/updates a bill and payment row
- Replace `Float` money columns with Decimal/NUMERIC.
- Link `bill_items` to `services.id` and/or `inventory_items.id` where applicable.

## 6. Endpoint Inventory from Frontend Axios

Authenticated `apiClient` groups:

| API group | Endpoint families |
|---|---|
| `authAPI` | `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/change-password`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/users`, `/auth/audit-logs` |
| `patientsAPI` | `/patients/`, `/patients/{id}`, `/patients/stats`, `/patients/{id}/appointments`, `/patients/{id}/bills`, `/patients/{id}/documents` |
| `doctorsAPI` | `/doctors/`, `/doctors/specializations`, `/doctors/{id}/appointments`, `/doctors/{id}/shifts`, `/doctors/{id}/stats` |
| `appointmentsAPI` | `/appointments/`, `/appointments/{id}`, `/appointments/{id}/status`, `/appointments/lookup`, `/appointments/today`, `/appointments/{id}/check-in` |
| `billingAPI` | `/billing/bills`, `/billing/bills/{id}`, `/billing/bills/{id}/payments`, `/billing/stats`, `/billing/bills/{id}/vietqr`, `/billing/bills/{id}/payment-status`, `/billing/bills/{id}/email` |
| `dashboardAPI` / `analyticsAPI` | `/dashboard/stats`, `/dashboard/analytics/*` |
| `inventoryAPI` | `/inventory/items`, `/inventory/items/{id}/batches`, `/inventory/batches/{id}`, `/inventory/items/{id}/dispense`, `/inventory/items/{id}/adjust`, `/inventory/writeoff-expired`, `/inventory/movements`, `/inventory/stats`, `/inventory/alerts`, `/inventory/check-availability` |
| `equipmentAPI` | `/equipment/`, `/equipment/{id}` |
| `drugsAPI` | `/drugs/` |
| `recordsAPI` | `/medical-records/`, `/medical-records/count`, `/medical-records/patient/{id}`, `/medical-records/{id}` |
| `queueAPI` | `/admin/queue/room-display`, `/admin/queue/call-next`, `/admin/queue/no-show` |

Public `publicClient` groups:

| API group | Endpoint families |
|---|---|
| `bookingAPI` | `/public/specializations`, `/public/doctors`, `/public/slots`, `/public/patient-lookup`, `/public/booking/create`, `/public/payments/intent/{id}`, `/public/appointments/{appointment_id}` |
| `leadsAPI` | `/public/leads` |

## 7. Role and Permission Boundaries

Observed backend dependency patterns:

| Role guard | Meaning in code | Typical modules |
|---|---|---|
| `get_current_active_user` | Any authenticated active user | profile, create medical record |
| `require_staff` | Staff-level access | appointments read/check-in, queue, records list |
| `require_receptionist` | Reception/billing/inventory operational access | billing payments, manual dispense |
| `require_admin` | Admin-only mutations | users, destructive settings/inventory adjustments |

Enhancement targets:

- Document a canonical RBAC matrix in code and docs.
- Ensure frontend hides actions based on the same role rules that backend enforces.
- Add tests for high-risk permissions: billing payment, stock adjust, user management, audit export.

## 8. Recommended Optimization Backlog

### P0 - Data correctness and race-condition protection

1. Add a shared appointment conflict service for public and authenticated appointment creation/update.
2. Add DB-level protection against double booking. For PostgreSQL, use an exclusion constraint on doctor/time range or a partial unique index if duration remains fixed.
3. Make medical record creation + stock deduction one atomic transaction.
4. Fix `queue/no-show` to write `NO_SHOW` instead of `CANCELLED`, or rename the endpoint/action if cancellation is intended.

### P1 - Business flow consistency

1. Use `doctor_shifts` and `clinic_settings` for public slot generation.
2. Reconcile `payment_intents` with `appointments.is_paid`, `bills`, and `payments`.
3. Normalize prescription lines for better reporting, inventory traceability, and safer dispensing.
4. Link bill items to service catalog and inventory items where possible.

### P2 - Schema and reporting quality

1. Convert money fields from `Float` to `Numeric(12,2)`.
2. Add `queue_events` if the clinic needs wait-time analytics.
3. Add `status_history` for appointments if audit logs are too generic for operational analytics.
4. Add foreign-key-like references or typed enums for `stock_movements.reference_type/reference_id`.

### P3 - Frontend maintainability

1. Replace any ad hoc query keys with `qk` factories.
2. Make booking hooks use `qk.booking` instead of literal `['public', ...]` keys.
3. Keep generated API types as the default for new frontend modules and retire legacy aliases.
4. Add integration tests around booking, check-in, consultation save, stock shortfall, and billing collection.

## 9. AI-Friendly Change Guidance

When asking an AI agent to modify this system, include these constraints:

- Do not add a queue table unless explicitly migrating queue semantics; queue currently lives in `appointments`.
- Do not mutate `InventoryBatch.qty_remaining` directly; call `backend/core/stock_service.py`.
- Keep axios response unwrapping in mind: frontend API functions receive `data`, not the full `StandardResponse`.
- Public booking must stay usable without JWT and protected by rate limit/Turnstile where configured.
- Any appointment conflict logic must account for active statuses: `SCHEDULED` and `CONFIRMED` are blocking; cancelled/completed/no-show are not.
- Any billing/payment schema change must consider both dashboard bills/payments and public booking payment intents.
- Prefer Alembic migrations for schema changes and tests for status/payment/stock transitions.

