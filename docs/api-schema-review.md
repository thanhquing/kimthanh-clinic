# API + Schema Review — 2026-05-22

> **Scope:** Frontend↔Backend API alignment, schema audit, and elimination of mock/fake data.
> **Conventions:** See [code-convention.md](./code-convention.md).

---

## Status Legend

| Status | Meaning |
|--------|---------|
| `TODO` | Not started |
| `PROGRESS` | In progress |
| `DONE` | Completed and verified |
| `DEFERRED` | Intentionally deferred (needs decision) |

---

## Section A — API Alignment (Frontend ↔ Backend)

The frontend's `lib/api.ts` exposes 9 API objects covering **43 endpoints**. The backend serves them across `auth`, `patients`, `doctors`, `appointments`, `billing`, `dashboard`, `queue`, `public_booking`, and `medical_records` routers. All mapped endpoints exist on both sides EXCEPT:

| Frontend client | Endpoint | Backend status |
|---|---|---|
| `inventoryAPI.*` | `/inventory/*` | **MISSING** — no router, no model |

### TASK-AS-001 — Inventory API missing on backend
**STATUS: TODO**

`frontend/src/lib/api.ts:176` exposes `inventoryAPI` with `getAll/create/update/delete` against `/inventory/`, and `frontend/src/app/dashboard/inventory/page.tsx` and `frontend/src/components/inventory/InventoryForm.tsx` consume it. No backend router or `Inventory` model exists; `backend/exceptions.py:100` only references inventory in error text and `backend/core/security.py:204` defines an unused `generate_inventory_id()`. Calls 404 silently.

**Decision required:** either implement a real `Inventory` model + router (preferred — page already exists), or remove the frontend page + API client. Recommended: implement minimal backend (model + CRUD router) and wire to DB. **DEFERRED** in this pass; needs product input on schema (categories, stock thresholds, suppliers).

---

### TASK-AS-002 — Frontend raw `fetch()` bypassing `lib/api.ts`
**STATUS: DONE**

Two files call `fetch()` directly with manual Bearer-token wiring instead of the shared Axios client:
- `frontend/src/app/dashboard/analytics/page.tsx:40` (now uses `dashboardAPI.getStats()`).
- `frontend/src/components/layout/DashboardStats.tsx:53` (component was dead code — deleted).

Convention §3.5 forbids raw fetch outside `lib/api.ts`.

---

## Section B — Mock / Fake Data → Real Integrations

### TASK-AS-010 — Backend dashboard analytics returns synthetic sine/cos data
**STATUS: DONE**

`backend/routers/dashboard.py:88` (`patient-growth`) and `:101` (`revenue-trends`) returned `math.sin`/`math.cos` synthetic series in production. Replaced with real DB aggregations:
- Patient growth: monthly `COUNT(patients.id)` grouped by `created_at` month for the last 12 months.
- Revenue trends: monthly `SUM(payments.amount)` grouped by `payment_date` month for the last 12 months.

Frontend does not currently consume these endpoints (`analyticsAPI` is defined but unused on the analytics page), but the endpoints are now safe to wire up. Acceptance: empty DB returns 12 month buckets with 0 values, not fake values.

---

### TASK-AS-011 — Backend dashboard distribution fallbacks return fake data on empty
**STATUS: DONE**

`backend/routers/dashboard.py:120` (`department-distribution`), `:143` (`gender-distribution`), `:179` (`age-distribution`) returned hardcoded `{Cardiology: 30, ...}` / `{Male: 45, Female: 55}` when the DB query was empty, and age-distribution silently substituted `10` for empty buckets. Removed all fake fallbacks — endpoints now return real DB results (empty list / true 0 counts).

---

### TASK-AS-012 — Patient.is_active queried but column doesn't exist
**STATUS: DONE**

`backend/routers/dashboard.py:48` queries `Patient.is_active == True`, but `backend/models/patient.py` has no such column. The query raised at runtime and was masked by the outer `try/except` returning all-zero stats — so the dashboard's "Active Patients" tile silently showed 0.

Fix: removed the bogus `is_active` filter in dashboard since Patient has no soft-delete column today; `active_patients` now equals `total_patients` until a real lifecycle column is introduced. Documented as TASK-AS-020 below.

---

### TASK-AS-013 — Frontend analytics page hardcoded fallback + sine/cos chart data
**STATUS: DONE**

`frontend/src/app/dashboard/analytics/page.tsx` mixed real `dashboard/stats` data with hardcoded values (`total_bills: 3456`, `new_patients: 12`, `monthly.appointments: 2345`, `yearly.revenue: 567890`) and faked chart series with `Math.sin/cos`. Cleaned up:
- Use `dashboardAPI.getStats()` (via shared client) for KPIs; show real values only.
- Removed the fabricated `total_bills`, `new_patients`, `monthly.appointments`, `yearly.revenue` keys (they had no DB source).
- Charts now consume `analyticsAPI.getPatientGrowth()` and `analyticsAPI.getRevenueTrends()` (which themselves return real DB aggregations after TASK-AS-010).

---

### TASK-AS-014 — Frontend `DashboardStats.tsx` legacy component with mock charts
**STATUS: DONE**

`frontend/src/components/layout/DashboardStats.tsx` contained hardcoded weekly/monthly chart arrays, a hardcoded male/female 45/55 split, raw `fetch()` to `http://localhost:8000/dashboard/stats`, and "+12% this month" trend strings invented at the component level. It was not imported anywhere (the in-use `DashboardStats` is the type from `types/api.ts`). Deleted the file.

---

### TASK-AS-015 — Header notifications use demo data
**STATUS: DONE**

`frontend/src/components/layout/Header.tsx:20-53` hardcoded 4 demo notifications ("Sarah Johnson", "Dr. Smith", "XR-45"). Removed the `sampleNotifications` block; bell now starts empty until a real notifications backend lands. `Notification` type promoted to `export` from `NotificationSystem.tsx` for typed empty state.

---

### TASK-AS-016 — System page hardcoded status & metrics
**STATUS: PARTIAL**

`frontend/src/app/dashboard/system/page.tsx:18-32` hardcoded `Database: online`, `Storage: 75% used`, `Active Sessions: 1247`, `CPU Load: 42%`, etc. Removed all fake values; the two cards now render an empty-state message until a real observability endpoint (`/system/health`) is added on the backend. **Decision still required** on the monitoring stack — backend work tracked separately.

---

## Section C — Schema / Database Improvements

Captured here for tracking. None are silent-correctness bugs (unlike A/B above), so they are intentionally **not** fixed in this pass — they require migrations and coordinated frontend/backend changes.

### TASK-AS-020 — Patient lacks soft-delete / activity flag
**STATUS: DONE**
Added `Patient.is_active Boolean NOT NULL default=True` in [backend/models/patient.py](../backend/models/patient.py) and Alembic migration [c3a7d2e4f1b9](../alembic/versions/c3a7d2e4f1b9_schema_hygiene_is_active_indexes_tz.py). Restored `Patient.is_active == True` filter in dashboard `get_stats`. In Docker dev, [scripts/dev-entrypoint.sh](../scripts/dev-entrypoint.sh) bootstraps fresh DBs and runs `alembic upgrade head` on existing ones — no manual step.

### TASK-AS-021 — Money columns use `Float` (precision loss)
**STATUS: TODO**
`Bill.subtotal/tax_amount/discount_amount/total_amount/paid_amount`, `BillItem.unit_price/total_price`, `Payment.amount`, `InsuranceClaim.*_amount` are `Float`. Replace with `Numeric(12, 2)` (SQLAlchemy `Numeric`/`DECIMAL`). Coordinate Pydantic schemas (`Decimal`) and frontend (`string`).

### TASK-AS-022 — String columns that should be Enum
**STATUS: TODO**
- `User.role` (`String(20)`)
- `AuditLog.action` (`String(50)`)
- `Appointment.booking_channel` (`String(20)`)
- `Appointment.queue_type` (`String(20)`)
- `Payment.payment_method` (`String(50)`)
- `InsuranceClaim.status` (`String(20)`)
- `PatientDocument.document_type` (`String(50)`)

Convert to SQLAlchemy `Enum` (mirroring `GenderEnum`, `AppointmentStatusEnum`, `PaymentStatusEnum`).

### TASK-AS-023 — Missing `timezone=True` on datetime columns
**STATUS: DONE**
Promoted `Appointment.scheduled_datetime`, `Bill.bill_date`, `Bill.due_date`, `Payment.payment_date` to `DateTime(timezone=True)` in models + Alembic migration `c3a7d2e4f1b9`. PostgreSQL needs an explicit `USING <col> AT TIME ZONE 'UTC'` clause to cast naive → tz-aware — the migration uses raw `ALTER TABLE` for this (SQLAlchemy's `alter_column` does not emit `USING`).

### TASK-AS-024 — Audit JSON stored as `Text`
**STATUS: TODO**
`AuditLog.old_values` and `AuditLog.new_values` are `Text`. Switch to SQLAlchemy `JSON` (PostgreSQL `JSONB` if/when migrated off SQLite) for proper querying.

### TASK-AS-025 — Missing indexes on hot FK / search columns
**STATUS: DONE**
Added indexes: `idx_bill_appointment`, `idx_bill_item_bill`, `idx_medical_record_patient`, `idx_medical_record_doctor`, `idx_medical_record_visit_date`, `idx_appointment_created_by`. Model + Alembic migration `c3a7d2e4f1b9`.

### TASK-AS-026 — Missing cascade rules on FKs
**STATUS: TODO**
Deleting a `Bill` does not cascade to `BillItem`/`Payment`; deleting a `Patient` does not cascade to `PatientDocument`/`MedicalRecord`. Add `ondelete="CASCADE"` (or `RESTRICT`, intentional choice per relationship) and matching `cascade="all, delete-orphan"` on the ORM side.

### TASK-AS-027 — Unbounded `Text` columns
**STATUS: DONE (Pydantic-level)**
Added `max_length` to Pydantic schemas (`patient.py`, `doctor.py`, `appointment.py`, `billing.py`, `medical_record.py`): address 500, allergies/medical_history/reason/notes/symptoms/treatment_plan/prescription_notes/chief_complaint 2000, descriptions/notes on bills/payments 1000–2000, diagnosis 255. DB columns left as `Text` (no `String(N)` migration) — caps now enforced at the API boundary per convention §2.7.

### TASK-AS-028 — No baseline Alembic migration
**STATUS: TODO (workaround in place)**
Only `4760d498899b_adds_user_table` and `1a4cc2df98eb_add_booking_fields_to_appointments` exist as historical migrations. Most tables (`patients`, `doctors`, `appointments`, `bills`, …) are created at runtime by `Base.metadata.create_all()` and have no migration history — meaning fresh DBs cannot be brought up via `alembic upgrade head` alone.

**Workaround** ([scripts/dev-entrypoint.sh](../scripts/dev-entrypoint.sh)): on fresh DBs, run `create_all()` then `alembic stamp head` to mark the DB as already at the latest revision. Existing DBs run `alembic upgrade head` normally. New migrations after this point must be **idempotent** (`IF NOT EXISTS` for CREATE INDEX / ADD COLUMN) because `create_all()` may have already applied the same change from the model.

**Permanent fix**: drop the existing two migrations, run `alembic revision --autogenerate -m "baseline"` against an empty DB, commit. Then `create_all()` can be removed entirely. Coordinate with the team before doing this — it rewrites migration history.

---

## Section D — Dead Code

### TASK-AS-030 — Unused ID generators
**STATUS: DONE**
Deleted `generate_prescription_id`, `generate_inventory_id`, and `generate_transaction_id` from [backend/core/security.py](backend/core/security.py). None had any callers.

### TASK-AS-031 — Legacy backend modules
**STATUS: DONE (already absent)**
Audited the repo: `backend/middleware.py`, `backend/logger.py`, `backend/backup.py` do not exist. The convention doc reference at §2.1 is stale and should be updated separately. No code change needed here.

### TASK-AS-032 — `DashboardStats.tsx` (handled by TASK-AS-014)
**STATUS: DONE**

---

## Execution Log

- 2026-05-22 (pass 1) — Document created; executed AS-002, AS-010, AS-011, AS-012, AS-013, AS-014.
- 2026-05-22 (pass 2) — Executed AS-015 (Header demo notifications removed), AS-016 (system page placeholder), AS-020 + AS-023 + AS-025 (combined Alembic migration `c3a7d2e4f1b9`), AS-027 (Pydantic `max_length`), AS-030 (deleted unused generators), AS-031 (legacy modules already absent). `npm run build` passes.
- 2026-05-22 (pass 3) — Made migration `c3a7d2e4f1b9` idempotent (`IF NOT EXISTS`) after duplicate-index errors on DBs previously bootstrapped by `create_all()`. Added [scripts/dev-entrypoint.sh](../scripts/dev-entrypoint.sh) to handle the fresh-DB case (stamp head) vs existing-DB case (upgrade head). Updated AS-028 with the workaround. See [docker-review.md](docker-review.md) for full container startup flow.
- AS-001 / AS-021 / AS-022 / AS-024 / AS-026 still TODO — they need product/coordination decisions or breaking data migrations.

## Migrating

In Docker dev, **no manual step needed** — the backend container's entrypoint handles it:

```bash
docker compose -f docker-compose.dev.yml up
```

Manual invocation if you really need it (e.g. running locally outside Docker):

```bash
# Docker
docker compose -f docker-compose.dev.yml exec backend alembic upgrade head

# Local venv (must point at a Postgres DB — SQLite is rejected)
alembic upgrade head
```
