# KimThanh Clinic - RBAC Permission Plan

> **Status: ✅ IMPLEMENTED (2026-06-02).** RBAC-01/02/04, FE-01/02/03/04/06, and
> RBAC-05/06 are DONE. RBAC-03 and RBAC-FE-05 are PARTIAL (remaining work flagged in
> their sections). This document is kept as the living spec: the role→permission
> matrix (§4) is the source of truth for new endpoints/roles, §0 records the
> code-review corrections, and per-task sections carry their current status. **Do not
> delete** — see each `### RBAC-*` section for what is done vs. deferred.

Purpose: define a clear role-based access control plan for FE and BE. Current roles exist (`admin`, `doctor`, `staff`; code also has `nurse`, `receptionist` in places), but permissions are not consistently defined per feature/action.

Related docs:

- `docs/database-ui-ux-map.md`
- `docs/business-ui-integration.md`
- `docs/kimthanh-owner-management.md`

## 0. Corrections After Code Review (2026-06-02)

This plan was reconciled against the actual FE/BE code. Corrections applied:

1. **Roles `nurse` and `receptionist` are real and must be mapped.** The DB `User.role`
   and the schema regex are `^(admin|doctor|nurse|receptionist|staff)$`, and guards
   `require_nurse` / `require_receptionist` exist. The §4 matrices below only listed
   `admin/doctor/staff`; the permission map in code (`backend/core/permissions.py`)
   additionally covers `nurse` and `receptionist` so they don't lose all access.
2. **`kimthanh_owner` does not exist yet** — no role value, no `/owner` routes, no owner
   UI, and the schema regex rejects it. Owner permission constants are kept future-ready
   in the map but **not enforced**, and no owner routes/pages are built in this round.
3. **Error format follows `docs/code-convention.md` (overrides this plan).** Guards do
   **not** raise bare `HTTPException(403)`. They raise
   `AppError(E.PERM_DENIED, ..., http_status=403)` → standard envelope `error_code=4010`
   (already mapped FE-side to `error.permDenied`) **with** HTTP 403.
4. **Existing backend route guards are unchanged in this round.** RBAC-02 (swapping role
   guards for permission guards per router) is deferred to avoid changing current access
   behavior (e.g. `billing.create` is currently `require_receptionist`, not `staff`).
   The new permission layer is additive: the map + `/auth/me` permissions + FE gating.

## 1. Current Problem

The system currently has role values but no complete permission matrix.

Observed state:

- Backend uses broad guards:
  - `require_admin`
  - `require_receptionist`
  - `require_staff`
  - `get_current_active_user`
- `require_staff` currently includes many roles and allows broad access.
- Frontend only checks roles in some places, mostly `user.role === 'admin'`.
- Sidebar/page/action visibility is not consistently mapped to backend permissions.
- A user may see actions in FE that backend later rejects, or backend may allow actions that FE does not clearly expose.

Goal:

- Define explicit permission keys.
- Map each role to permissions.
- Use the same permission definitions in BE and FE.
- Hide/disable FE actions according to permissions.
- Enforce every sensitive action in BE.
- Keep an audit trail for high-risk actions.

## 2. Role Model

### 2.1 Clinic Roles

For MVP, support these clinic roles:

| Role | Meaning |
|---|---|
| `admin` | Clinic owner/admin. Full access inside one clinic tenant. |
| `doctor` | Doctor user linked to a doctor profile. Can consult and view clinical data needed for care. |
| `staff` | General non-clinical staff. Should have limited operational access. |

Recommended future clinic roles:

| Role | Meaning |
|---|---|
| `receptionist` | Front desk: appointments, check-in, billing collection, patient registration. |
| `pharmacist` | Pharmacy/inventory dispense role. |
| `nurse` | Clinical support: patient intake/vitals/check-in support. |
| `accountant` | Billing/reports only. |

### 2.2 Platform Role

| Role | Meaning |
|---|---|
| `kimthanh_owner` | Platform owner/operator. Manages clinics, subscriptions, trials, billing, support. Not a clinic staff role. |

Boundary:

- `kimthanh_owner` should not automatically inherit clinic `admin` access.
- Support access should be explicit and audited.

## 3. Permission Key Design

Use permission keys instead of checking raw roles throughout the code.

Format:

```text
<domain>.<resource>.<action>
```

Examples:

- `patients.view`
- `patients.create`
- `patients.update`
- `patients.delete`
- `appointments.check_in`
- `billing.collect_payment`
- `inventory.adjust_stock`
- `settings.update_clinic`
- `owner.clinics.create`

Action types:

| Action | Meaning |
|---|---|
| `view` | Read list/detail. |
| `create` | Create new record. |
| `update` | Edit existing record. |
| `delete` | Hard delete or destructive delete. |
| `use` | Execute workflow action, such as call next patient. |
| `export` | Export data. |
| `manage` | Full management in that domain. |

## 4. Proposed Permission Matrix

### 4.1 Dashboard and Navigation

| Feature/Route | Permission | admin | doctor | staff | kimthanh_owner |
|---|---|---:|---:|---:|---:|
| `/dashboard` | `dashboard.view` | Yes | Yes | Yes | No |
| `/dashboard/analytics` | `analytics.view` | Yes | Limited | No | No |
| `/dashboard/patients` | `patients.view` | Yes | Yes | Yes | No |
| `/dashboard/patients/[id]` | `patients.view_detail` | Yes | Yes | Limited | No |
| `/dashboard/appointments` | `appointments.view` | Yes | Yes | Yes | No |
| `/dashboard/checkin` | `checkin.use` | Yes | No | Yes | No |
| `/dashboard/consultation` | `consultation.use` | Yes | Yes | No | No |
| `/dashboard/billing` | `billing.view` | Yes | Limited | Yes | No |
| `/dashboard/inventory` | `inventory.view` | Yes | Limited | Limited | No |
| `/dashboard/records` | `records.view` | Yes | Yes | Limited | No |
| `/dashboard/doctors` | `doctors.view` | Yes | Yes | Yes | No |
| `/dashboard/settings/*` | `settings.view` | Yes | No | No | No |
| `/dashboard/audit-logs` | `audit.view` | Yes | No | No | No |
| `/owner/*` | `owner.dashboard.view` | No | No | No | Yes |

Notes:

- "Limited" means the role can access a scoped subset. Example: doctor sees own appointments/records; staff sees non-clinical patient summary.
- If the product keeps only `admin/doctor/staff` for now, treat `staff` as front-desk staff, not full clinical staff.

### 4.2 Patient Permissions

| Permission | admin | doctor | staff | kimthanh_owner |
|---|---:|---:|---:|---:|
| `patients.view` | Yes | Yes | Yes | No |
| `patients.view_phi` | Yes | Yes | No/Limited | No |
| `patients.create` | Yes | No | Yes | No |
| `patients.update` | Yes | Limited | Yes | No |
| `patients.delete` | Yes | No | No | No |
| `patient_documents.view` | Yes | Yes | Limited | No |
| `patient_documents.upload` | Yes | Yes | Yes | No |
| `patient_documents.delete` | Yes | No | No | No |

Doctor limited update:

- Can update clinical fields only if explicitly supported.
- Should not update administrative identity fields unless clinic policy allows it.

### 4.3 Appointment and Queue Permissions

| Permission | admin | doctor | staff | kimthanh_owner |
|---|---:|---:|---:|---:|
| `appointments.view` | Yes | Own/Assigned | Yes | No |
| `appointments.create` | Yes | No/Limited | Yes | No |
| `appointments.update` | Yes | Own clinical status only | Yes | No |
| `appointments.cancel` | Yes | Limited | Yes | No |
| `appointments.delete` | Yes | No | No | No |
| `appointments.check_in` | Yes | No | Yes | No |
| `queue.view` | Yes | Own room | Yes | No |
| `queue.call_next` | Yes | Own room | No | No |
| `queue.mark_no_show` | Yes | Own room | Yes | No |

### 4.4 Consultation and Medical Records

| Permission | admin | doctor | staff | kimthanh_owner |
|---|---:|---:|---:|---:|
| `consultation.use` | Yes | Yes | No | No |
| `records.view` | Yes | Yes | Limited | No |
| `records.create` | Yes | Yes | No | No |
| `records.update` | Yes | Own records / allowed window | No | No |
| `records.delete` | Yes | No | No | No |
| `prescriptions.create` | Yes | Yes | No | No |
| `prescriptions.print` | Yes | Yes | Yes | No |

Recommended rule:

- Doctor can view patient clinical records needed for care.
- Staff should not view diagnosis/prescription details unless explicitly granted.

### 4.5 Billing Permissions

| Permission | admin | doctor | staff | kimthanh_owner |
|---|---:|---:|---:|---:|
| `billing.view` | Yes | Limited | Yes | No |
| `billing.create` | Yes | No | Yes | No |
| `billing.update` | Yes | No | Yes | No |
| `billing.collect_payment` | Yes | No | Yes | No |
| `billing.refund` | Yes | No | No | No |
| `billing.delete` | Yes | No | No | No |
| `billing.reports.view` | Yes | No | No/Limited | No |

Doctor limited view:

- Can see whether appointment is paid/unpaid if needed for workflow.
- Should not manage payments.

### 4.6 Inventory, Drugs, Equipment

| Permission | admin | doctor | staff | kimthanh_owner |
|---|---:|---:|---:|---:|
| `drugs.view` | Yes | Yes | Yes | No |
| `drugs.manage` | Yes | No | No | No |
| `inventory.view` | Yes | Limited | Limited | No |
| `inventory.create_item` | Yes | No | No | No |
| `inventory.receive_stock` | Yes | No | Limited | No |
| `inventory.dispense` | Yes | Through consultation | Limited | No |
| `inventory.adjust_stock` | Yes | No | No | No |
| `inventory.writeoff_expired` | Yes | No | No | No |
| `equipment.view` | Yes | Yes | Yes | No |
| `equipment.manage` | Yes | No | No | No |

If future `pharmacist` role is added:

- Pharmacist should get `inventory.view`, `inventory.receive_stock`, `inventory.dispense`, `pharmacy.use`, but not `inventory.adjust_stock` unless trusted.

### 4.7 Settings, Users, Audit

| Permission | admin | doctor | staff | kimthanh_owner |
|---|---:|---:|---:|---:|
| `settings.view_clinic` | Yes | Yes | Yes | No |
| `settings.update_clinic` | Yes | No | No | No |
| `settings.view_notifications` | Yes | No | No | No |
| `settings.update_notifications` | Yes | No | No | No |
| `services.view` | Yes | Yes | Yes | No |
| `services.manage` | Yes | No | No | No |
| `users.view` | Yes | No | No | No |
| `users.create` | Yes | No | No | No |
| `users.update` | Yes | No | No | No |
| `users.delete` | Yes | No | No | No |
| `audit.view` | Yes | No | No | No |
| `audit.export` | Yes | No | No | No |

### 4.8 Platform Owner Permissions

| Permission | kimthanh_owner |
|---|---:|
| `owner.dashboard.view` | Yes |
| `owner.clinics.view` | Yes |
| `owner.clinics.create` | Yes |
| `owner.clinics.update` | Yes |
| `owner.clinics.suspend` | Yes |
| `owner.subscriptions.manage` | Yes |
| `owner.invoices.manage` | Yes |
| `owner.payments.mark_paid` | Yes |
| `owner.plans.manage` | Yes |
| `owner.trials.override` | Yes |
| `owner.support_access.create` | Yes |
| `owner.audit.view` | Yes |

## 5. Backend Plan

### RBAC-01 - Define Canonical Permissions

- Priority: P0
- Status: DONE (2026-06-02) — `backend/core/permissions.py` created with role
  constants, permission constants, `ROLE_PERMISSIONS` map (admin/doctor/nurse/
  receptionist/staff + future `kimthanh_owner`), and helpers `permissions_for_role`,
  `has_permission`, `require_permission`, `require_any_permission`,
  `require_all_permissions`.

Create a single backend permission module.

Suggested file:

- `backend/core/permissions.py`

Contents:

- role constants
- permission constants
- role-to-permission map
- helper functions:
  - `has_permission(user, permission)`
  - `require_permission(permission)`
  - `require_any_permission([...])`
  - `require_all_permissions([...])`

Acceptance criteria:

- Backend no longer needs to hardcode raw role checks in new routes.
- Permission names are stable and documented.

### RBAC-02 - Replace Broad Route Guards

- Priority: P0
- Status: DONE (2026-06-02) — every protected endpoint in patients, doctors,
  appointments, queue, medical_records, billing, inventory, drugs, equipment,
  services, patient_documents, settings, auth (users/audit) and dashboard now uses
  `Depends(perms.require_permission(...))`. No `require_admin/staff/receptionist`
  guards remain in routers. Behaviour changes vs the old ad-hoc role guards (all
  intended, per the §4 matrix): analytics/* now admin+doctor only; appointment
  delete and patient_document delete now admin only; medical-record create/update
  now admin+doctor (was any authenticated); queue.call_next now admin+doctor;
  revenue report now admin only (`billing.reports.view`). Front-desk reads (billing,
  inventory) widened to staff per the front-desk model.

Refactor routers from role guards to permission guards.

Examples:

- `GET /patients/` -> `require_permission("patients.view")`
- `POST /patients/` -> `require_permission("patients.create")`
- `DELETE /patients/{id}` -> `require_permission("patients.delete")`
- `POST /appointments/{id}/check-in` -> `require_permission("appointments.check_in")`
- `POST /billing/bills/{id}/payments` -> `require_permission("billing.collect_payment")`
- `POST /inventory/items/{id}/adjust` -> `require_permission("inventory.adjust_stock")`

Acceptance criteria:

- Every protected endpoint maps to one or more permission keys.
- Tests prove unauthorized roles receive 403/permission-denied response.

### RBAC-03 - Add Scoped Permissions

- Priority: P0
- Status: PARTIAL (2026-06-02) — added `perms.assert_doctor_owns(current_user, doctor_id)`
  and wired it into `queue.call-next` (doctor may only call next for own room) and
  `medical_records` create (doctor may only create records under own `doctor_id`).
  Admins bypass. Remaining scopes (staff PHI redaction at row level, owner-vs-clinic
  boundary, `filter_query_by_role_scope`) deferred — see RBAC-FE-05 / §8 "Delay".

Some permissions need row-level scope, not just role-level access.

Scopes:

- Doctor can access own consultation room and own assigned appointments.
- Doctor can create records only as linked doctor profile.
- Staff can view patient operational details but not full PHI.
- `kimthanh_owner` can access platform resources but not clinic PHI by default.

Suggested helpers:

- `require_doctor_self_or_permission(permission, doctor_id)`
- `filter_query_by_role_scope(query, current_user, resource)`
- `assert_can_access_patient(current_user, patient_id, purpose)`

Acceptance criteria:

- A doctor cannot call next for another doctor's room unless admin.
- A doctor cannot create a medical record under another doctor ID.
- Staff cannot read sensitive clinical details if not permitted.

### RBAC-04 - Return User Permissions from `/auth/me`

- Priority: P0
- Status: DONE (2026-06-02) — `schemas.User` gained `permissions: List[str] = []`.
  `/auth/me`, real login, and dev login now populate it via
  `perms.permissions_for_role(role)`. FE `User` type extended with `permissions?: string[]`.
  `scopes` / `clinic_id` deferred (no multi-tenancy yet).

Frontend needs permission data.

BE:

- Extend user schema returned by `/auth/me` and login response:
  - `role`
  - `permissions: string[]`
  - optional `scopes`
  - optional `clinic_id` once multi-tenancy exists

FE:

- Store permissions in auth context.

Acceptance criteria:

- Frontend can decide route/action visibility using permissions, not raw role strings.

### RBAC-05 - Audit High-Risk Permission Actions

- Priority: P1
- Status: DONE (2026-06-02, verified) — every high-risk action already calls
  `AuditLogger` (actor + action + table + old/new + IP/UA, secrets masked): user
  create/update/delete/reset/link, billing delete + payments, inventory
  adjust/writeoff/dispense/receive, medical-record update/delete, settings +
  notification updates, login/logout. No gaps found; this satisfies convention §2.11.

High-risk actions:

- user create/update/delete/reset password
- billing delete/refund/mark paid
- inventory adjust/writeoff
- medical record delete
- settings/notification update
- owner subscription/payment/suspension actions

BE:

- Add centralized audit helper for permission-protected actions.
- Include:
  - actor
  - permission/action
  - entity
  - old/new values
  - IP/user-agent
  - reason if required

Acceptance criteria:

- Every destructive or financial action is auditable.

### RBAC-06 - Backend Tests

- Priority: P1
- Status: DONE (2026-06-02) — `backend/tests/test_permissions.py` covers the role
  matrix (admin full clinic & no owner perms; owner no clinic PHI; doctor consult but
  not users/payment; staff check-in + payment but not record-delete/stock-adjust;
  receptionist payment + receive but not adjust), `require_permission` allow/deny
  (403 + code 4010), `require_any/all_permissions`, and `assert_doctor_owns` scope.
  Validated locally via a non-pytest smoke run (pytest not installed in the venv;
  the suite runs under the Docker test image).

Add permission tests by role.

Test matrix:

- admin can manage users/settings/inventory adjustments.
- doctor can use consultation, but cannot manage users or collect payment.
- staff can check in and collect payment, but cannot delete medical records or adjust stock.
- kimthanh_owner can access `/owner`, but not clinic patient PHI endpoints by default.

Acceptance criteria:

- Permission test suite fails if an endpoint is accidentally opened.

## 6. Frontend Plan

### RBAC-FE-01 - Add Permission Utilities

- Priority: P0
- Status: DONE (2026-06-02) — `frontend/src/lib/permissions.ts` (PERMISSIONS keys
  mirroring BE, `ROUTE_PERMISSIONS`, `hasPermission`/`hasAnyPermission`/
  `hasAllPermissions`/`canViewRoute`/`permissionForRoute`) and
  `frontend/src/hooks/use-permission.ts` (`can`/`canAny`/`canAll`/`canRoute`).

Create:

- `frontend/src/lib/permissions.ts`
- `frontend/src/hooks/use-permission.ts`

Functions:

- `hasPermission(permission)`
- `hasAnyPermission(permissions)`
- `hasAllPermissions(permissions)`
- `canViewRoute(route)`
- `canUseAction(actionPermission)`

Acceptance criteria:

- Components stop checking `user.role === 'admin'` directly except in low-level utilities.

### RBAC-FE-02 - Route Guards

- Priority: P0
- Status: DONE (2026-06-02) — `dashboard/layout.tsx` now waits for auth, redirects
  unauthenticated users to login, and renders an i18n `NoAccess` screen when
  `canViewRoute(user, pathname)` is false — blocking restricted pages on direct URL access.
  `kimthanh_owner → /owner` redirect deferred (owner area does not exist yet).
  - Supporting refactor: `useAuth` was converted to a context (`AuthProvider` mounted in
    `app/layout.tsx`) so all consumers share one resolved `user` and `/auth/me` is called
    once per session, not once per consumer. This removed a false-`NoAccess` flash (the
    layout had used two independent `useAuth` instances) and the empty-sidebar flash.
    The plaintext-password `console.log` in the old login flow was also removed.

Add route-level protection.

Dashboard layout should:

- wait for auth
- redirect unauthenticated users to login
- redirect `kimthanh_owner` to `/owner`
- block pages where user lacks permission
- show a clear no-access page instead of broken UI

Route map examples:

- `/dashboard/settings/users` -> `users.view`
- `/dashboard/audit-logs` -> `audit.view`
- `/dashboard/consultation` -> `consultation.use`
- `/dashboard/checkin` -> `checkin.use`
- `/owner/*` -> owner permissions

Acceptance criteria:

- Users cannot open restricted pages through direct URL.

### RBAC-FE-03 - Sidebar/Menu Filtering

- Priority: P0
- Status: DONE (2026-06-02) — `components/layout/Sidebar.tsx` NAV items each carry a
  `permission` key and are filtered with `usePermission().can(...)`, so each role only
  sees menus it can open.

Sidebar should be generated from a permission-aware config.

Example:

```text
[
  { label: "Dashboard", href: "/dashboard", permission: "dashboard.view" },
  { label: "Check-in", href: "/dashboard/checkin", permission: "checkin.use" },
  { label: "Consultation", href: "/dashboard/consultation", permission: "consultation.use" },
  { label: "Billing", href: "/dashboard/billing", permission: "billing.view" },
  { label: "Settings", href: "/dashboard/settings", permission: "settings.view" }
]
```

Acceptance criteria:

- Doctor does not see billing/settings user management if not allowed.
- Staff does not see consultation if not allowed.
- Admin sees all clinic admin menus.
- KimThanh owner sees owner menus, not clinic operational menus by default.

### RBAC-FE-04 - Action Button Gating

- Priority: P0
- Status: DONE (2026-06-02) — added reusable `<Can permission=...>` gate
  (`components/auth/Can.tsx`) and applied it to primary actions: patients
  add/edit/delete, doctors add/edit/delete, billing create + collect-payment,
  inventory create-item + write-off, appointments create. Settings/users pages are
  fully route-gated (admin only) so their buttons need no extra gate. Remaining
  per-row icon actions can reuse `<Can>` the same way.

Hide or disable sensitive buttons based on permissions.

Examples:

- Add/edit/delete patient.
- Check-in button.
- Call next/no-show.
- Create bill.
- Collect payment.
- Delete bill.
- Adjust stock.
- Write off expired stock.
- Update clinic settings.
- Manage users.

Acceptance criteria:

- User never sees a primary action that backend will definitely reject.
- If action is visible but disabled, tooltip explains required permission.

### RBAC-FE-05 - Data Redaction

- Priority: P1
- Status: PARTIAL (2026-06-02) — components built in `components/auth/Redaction.tsx`
  (`CanViewPHI`, `ClinicalField`, `RedactedText`). Wiring them into every PHI/clinical
  field is intentionally deferred (§8 "Delay: fine-grained PHI redaction everywhere"),
  and backend response shaping (the authoritative gate per §9) is not yet done.

Some users may access a page but should not see all fields.

Examples:

- Staff can see patient name/phone/appointment but not diagnosis/medical history.
- Doctor can see clinical data for care.
- KimThanh owner sees usage metrics, not patient PHI.

FE:

- Add redaction components/utilities:
  - `CanViewPHI`
  - `RedactedText`
  - `ClinicalField`

BE:

- Prefer backend redaction for API responses when possible.

Acceptance criteria:

- Sensitive fields are not just hidden by CSS; APIs also avoid returning them when role lacks permission.

### RBAC-FE-06 - Permission-Aware Error UX

- Priority: P1
- Status: DONE (2026-06-02, verified) — permission guards raise
  `AppError(PERM_DENIED, http_status=403)`; the global handler returns the standard
  envelope `{success:false, error_code:4010}`. The Axios interceptor clears the token
  and redirects ONLY on 401 (not 403), and `getApiErrorMessage` maps 4010 →
  `error.permDenied` ("Bạn không có quyền thực hiện thao tác này." / EN equivalent).
  No new code needed beyond the existing infrastructure.

When backend returns permission denied:

- show clear Vietnamese message
- do not clear auth token unless 401
- show requested action and needed role/permission if safe

Acceptance criteria:

- 403 does not look like generic app failure.

## 7. Recommended Implementation Order

1. RBAC-01 - Define backend permission keys and role map.
2. RBAC-04 - Return permissions from `/auth/me`.
3. RBAC-FE-01 - Add FE permission utilities.
4. RBAC-FE-02 - Add route guards.
5. RBAC-FE-03 - Sidebar/menu filtering.
6. RBAC-02 - Replace broad backend route guards module by module.
7. RBAC-FE-04 - Gate action buttons module by module.
8. RBAC-03 - Add scoped permissions for doctor/staff/owner.
9. RBAC-FE-05 - Add data redaction.
10. RBAC-05/RBAC-06 - Audit and tests.

## 8. MVP Scope

Do this first:

- Define permission map for `admin`, `doctor`, `staff`, `kimthanh_owner`.
- Return permissions in `/auth/me`.
- Protect routes in FE.
- Filter sidebar.
- Enforce permissions on high-risk BE endpoints:
  - users
  - settings
  - audit logs
  - billing payment/delete
  - inventory adjust/writeoff
  - medical record delete
  - owner routes
- Add tests for those high-risk endpoints.

Delay:

- Complex custom role builder.
- Per-user permission overrides.
- Full ABAC policy engine.
- Fine-grained PHI redaction everywhere.

## 9. Open Decisions

| Decision | Options | Recommendation |
|---|---|---|
| Keep `receptionist`/`nurse` roles? | Remove for MVP or keep future-ready | Keep backend constants future-ready, but expose only admin/doctor/staff first if product wants simplicity. |
| Staff meaning | Generic staff or front desk staff | Treat `staff` as front desk for MVP. Add `receptionist` later if needed. |
| Custom roles | Built by clinic admin or fixed roles | Fixed roles first. Custom roles later. |
| Permissions source | Hardcoded map or DB table | Hardcoded map first; DB roles later. |
| PHI redaction | Frontend only or backend response shaping | Backend response shaping for sensitive APIs; FE redaction as secondary UX. |

