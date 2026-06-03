# KimThanh Clinic — RBAC Code Audit (Phase 0.1)

> **Status: ✅ DONE (2026-06-02).** Endpoint-level audit produced before/with the
> RBAC-02 guard migration. Every protected backend endpoint and main FE route has a
> current-state row and the permission it now enforces. See
> [`rbac-permission-plan.md`](rbac-permission-plan.md) for the role→permission matrix
> and [`implementation-roadmap-ordered.md`](implementation-roadmap-ordered.md) §0.

Legend for **Old guard**: `admin` = `require_admin`, `staff` = `require_staff`
(admin/doctor/nurse/receptionist/staff), `recept` = `require_receptionist`
(admin/receptionist), `auth` = `get_current_active_user` (any authenticated),
`public` = no auth. **Permission** = the key now enforced via
`Depends(perms.require_permission(...))` (`backend/core/permissions.py`). Guards raise
`AppError(PERM_DENIED, http_status=403)` → envelope `error_code=4010`.

---

## 1. Backend endpoints

### Auth / users / audit — `routers/auth.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| POST `/auth/register` | public | — | Public self-register (pre-existing; out of RBAC scope). |
| POST `/auth/login` · `/auth/token` | public | — | Rate-limited + Turnstile. |
| POST `/auth/logout` | auth | — | Self. |
| GET `/auth/me` · PUT `/auth/me` | auth | — | Self; GET now returns `permissions[]`. |
| POST `/auth/change-password` | auth | — | Self. |
| POST `/auth/forgot-password` · `/auth/reset-password` | public | — | Token flow. |
| POST `/auth/users` | admin | `users.create` | High-risk; audited. |
| GET `/auth/users` · `/auth/users/{id}` | admin | `users.view` | — |
| PUT `/auth/users/{id}` | admin | `users.update` | High-risk; audited. |
| DELETE `/auth/users/{id}` | admin | `users.delete` | High-risk; blocks self-delete; audited. |
| POST `/auth/users/{id}/link-doctor` | admin | `users.update` | Audited. |
| POST `/auth/users/{id}/reset-password` | admin | `users.update` | High-risk; password masked in audit. |
| GET `/auth/audit-logs` · `/audit-logs/count` · `/user-activity/{id}` | admin | `audit.view` | — |
| POST `/auth/export-audit-logs` | admin | `audit.export` | — |

### Patients — `routers/patients.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| POST `/patients/` | staff | `patients.create` | — |
| GET `/patients/` · `/search/advanced` · `/stats` · `/by-patient-id/{s}` · `/{id}` · `/{id}/summary` · `/{id}/appointments` | staff | `patients.view` | — |
| PUT `/patients/{id}` | staff | `patients.update` | — |
| DELETE `/patients/{id}` | admin | `patients.delete` | High-risk. |
| GET `/patients/{id}/bills` | recept | `billing.view` | — |

### Patient documents — `routers/patient_documents.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET `/patients/{id}/documents` · `/{doc}/download` | staff | `patient_documents.view` | — |
| POST `/patients/{id}/documents` | staff | `patient_documents.upload` | — |
| DELETE `/patients/{id}/documents/{doc}` | staff | `patient_documents.delete` | **Tightened**: was any staff → now admin only. |

### Doctors — `routers/doctors.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET (list, specializations, by-license, {id}, appointments, schedule, shifts, stats) | staff | `doctors.view` | — |
| POST `/doctors/` · PUT/DELETE `/{id}` · shifts POST/PUT/DELETE · reports/specialization-summary | admin | `doctors.manage` | — |

### Appointments — `routers/appointments.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET (list, calendar, conflicts, reports/daily, lookup, today, {id}) | staff | `appointments.view` | — |
| POST `/appointments/` | staff | `appointments.create` | — |
| PUT `/{id}` · PUT `/{id}/status` | staff | `appointments.update` | Status covers confirm/cancel. |
| POST `/{id}/check-in` | staff | `appointments.check_in` | — |
| DELETE `/{id}` | staff | `appointments.delete` | **Tightened**: was any staff → now admin only. |

### Queue — `routers/queue.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET `/admin/queue/room-display` | public | — | TV display; unauthenticated by design. |
| POST `/admin/queue/call-next` | staff | `queue.call_next` | **Tightened**: admin+doctor only. **Scoped (RBAC-03):** doctor only own room. |
| POST `/admin/queue/no-show` | staff | `queue.mark_no_show` | — |

### Medical records — `routers/medical_records.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| POST `/medical-records/` | auth | `records.create` | **Tightened**: any authed → admin+doctor. **Scoped:** doctor only own `doctor_id`. |
| GET (list, count, {id}, patient/{id}) | staff/auth | `records.view` | — |
| PUT `/{id}` | staff | `records.update` | **Tightened**: any staff → admin+doctor. Audited. |
| DELETE `/{id}` | admin | `records.delete` | High-risk; audited. |

### Billing — `routers/billing.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET (bills, bill/{id}, payments, reports/outstanding, reports/patient-billing, stats, vietqr, payment-status, email) | recept | `billing.view` | **Widened** to staff/doctor per front-desk model. |
| POST `/billing/bills` | recept | `billing.create` | — |
| PUT `/billing/bills/{id}` | recept | `billing.update` | — |
| POST `/billing/bills/{id}/payments` | recept | `billing.collect_payment` | High-risk; audited. |
| DELETE `/billing/bills/{id}` | admin | `billing.delete` | High-risk; blocks if payments exist; audited. |
| GET `/billing/reports/revenue` | recept | `billing.reports.view` | **Tightened**: admin only (financial). |

### Inventory — `routers/inventory.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET (items, item/{id}, batches, movements, count, stats, alerts, check-availability) | staff | `inventory.view` | — |
| POST `/items` · PUT `/items/{id}` · DELETE `/items/{id}` · PUT/DELETE `/batches/{id}` | admin | `inventory.create_item` | Item/batch management = admin. |
| POST `/items/{id}/batches` | recept | `inventory.receive_stock` | Receptionist+staff. |
| POST `/items/{id}/dispense` | recept | `inventory.dispense` | — |
| POST `/items/{id}/adjust` | admin | `inventory.adjust_stock` | High-risk; audited. |
| POST `/writeoff-expired` | admin | `inventory.writeoff_expired` | High-risk; audited. |

### Drugs / equipment / services

| Method · Path | Old guard | Permission |
|---|---|---|
| GET `/drugs/` | auth | `drugs.view` |
| POST/PUT/DELETE `/drugs/*` | admin | `drugs.manage` |
| GET `/equipment/*` | staff | `equipment.view` |
| POST/PUT/DELETE `/equipment/*` | admin | `equipment.manage` |
| GET `/services/` | staff | `services.view` |
| POST/PUT/DELETE `/services/*` | admin | `services.manage` |

### Settings — `routers/settings.py`

| Method · Path | Old guard | Permission |
|---|---|---|
| GET `/settings/clinic` | staff | `settings.view_clinic` |
| PATCH `/settings/clinic` | admin | `settings.update_clinic` |
| GET `/settings/notifications` | admin | `settings.view_notifications` |
| PATCH `/settings/notifications` | admin | `settings.update_notifications` |

### Dashboard / analytics — `routers/dashboard.py`

| Method · Path | Old guard | Permission | Note / risk |
|---|---|---|---|
| GET `/dashboard/stats` | auth | `dashboard.view` | All clinic roles. |
| GET `/dashboard/analytics/*` | auth | `analytics.view` | **Tightened**: any authed → admin+doctor. |

### Public / dev (no change)

`/public/*` (booking, slots, lookup, leads, payment intent) — public, rate-limited /
Turnstile per the protection matrix. `/dev/*` — dev only.

---

## 2. Frontend routes

Route guard in `app/dashboard/layout.tsx` via `canViewRoute(user, pathname)` +
`ROUTE_PERMISSIONS` (`lib/permissions.ts`). Sidebar filtered with the same keys.

| Route | Old check | Permission |
|---|---|---|
| `/dashboard` | auth only | `dashboard.view` |
| `/dashboard/analytics` | none | `analytics.view` |
| `/dashboard/patients` (+ `/[id]`) | none | `patients.view` |
| `/dashboard/appointments` | none | `appointments.view` |
| `/dashboard/checkin` | none | `checkin.use` |
| `/dashboard/consultation` | none | `consultation.use` |
| `/dashboard/billing` (+ `/[id]`) | none | `billing.view` |
| `/dashboard/inventory` | none | `inventory.view` |
| `/dashboard/records` | none | `records.view` |
| `/dashboard/doctors` | none | `doctors.view` |
| `/dashboard/audit-logs` | `role==='admin'` | `audit.view` |
| `/dashboard/settings` (hub + profile) | mixed | `settings.view_clinic` |
| `/dashboard/settings/users` | `role==='admin'` | `users.view` |
| `/dashboard/settings/clinic` | `role==='admin'` | `settings.update_clinic` |
| `/dashboard/settings/notifications` | `role==='admin'` | `settings.view_notifications` |
| `/dashboard/settings/services` | `role==='admin'` | `services.manage` |
| `/owner/*` | n/a | owner perms (not built — future) |

---

## 3. Verification

- Backend boots clean under `docker-compose.dev.yml` (no import errors; `/health`,
  `/openapi.json` 200).
- End-to-end (real `staff` token, user_id=3): `POST /auth/users` → **403/4010**,
  `POST /inventory/items/1/adjust` → **403**, `GET /billing/bills` → **200**.
- Unit tests: `backend/tests/test_permissions.py`.
