# KimThanh Clinic - Ordered Implementation Roadmap

Purpose: one ordered task list from the existing planning docs. This is the recommended sequence from "current single-clinic app" to "demo and onboard multiple paying clinics".

Source docs:

- `docs/rbac-permission-plan.md`
- `docs/kimthanh-owner-management.md`
- `docs/freemium-pilot-profit-plan.md`
- `docs/business-ui-integration.md`
- `docs/monetization-plan.md`
- `docs/database-ui-ux-map.md`

## Guiding Principle

Do not start by building fancy SaaS dashboards. First make access control and tenant isolation correct. Then add owner tools and trial/billing. Then harden the real clinic workflows that customers will use daily. Finally optimize profit with usage, conversion, add-ons, and experiments.

## Phase 0 - Code Audit and Permission Foundation ✅ DONE (2026-06-02)

Goal: stop guessing. Know exactly which BE endpoints and FE screens are open today, then create one permission system.

> **Phase 0 complete.** All of 0.1–0.6 implemented and verified (see
> `rbac-permission-plan.md` statuses + `rbac-code-audit.md`). 0.6 went beyond
> "high-risk first" — every backend endpoint now uses permission guards. Deferred
> bits explicitly pushed to later phases: owner `/owner` redirect (Phase 1, no owner
> yet), fine-grained PHI redaction & advanced scoped permissions (Phase 6).

### 0.1 RBAC Code Audit ✅ DONE

- Source: new task derived from `rbac-permission-plan.md`
- Priority: P0
- Output: `docs/rbac-code-audit.md` — every protected BE endpoint (old guard →
  permission key → risk) and every main FE route (→ permission). Done.

Do first:

- Create `docs/rbac-code-audit.md`.
- List every backend endpoint.
- Record current guard: `require_admin`, `require_staff`, `require_receptionist`, `get_current_active_user`, public.
- Record proposed permission key.
- Record mismatch/risk.
- List every FE route/page.
- Record current role check, if any.
- Record proposed route permission.

Why first:

- Current plan is directionally useful, but endpoint-level audit prevents wrong assumptions.

Done when:

- Every protected endpoint and main FE route has a current-state row and proposed permission row.

### 0.2 RBAC-01 - Define Canonical Permissions

- Source: `rbac-permission-plan.md`
- Priority: P0

Do:

- Add backend permission constants/map.
- Define permissions for `admin`, `doctor`, `staff`, `kimthanh_owner`.
- Keep future roles like `receptionist`, `pharmacist`, `nurse` documented but not necessarily exposed.

Done when:

- There is one canonical permission map.
- New backend code can call `require_permission("...")`.

### 0.3 RBAC-04 - Return Permissions from `/auth/me`

- Source: `rbac-permission-plan.md`
- Priority: P0

Do:

- Include `permissions: string[]` in login/current user response.
- Keep role in response.

Done when:

- FE does not need to infer permissions from raw role.

### 0.4 RBAC-FE-01 - FE Permission Utilities

- Source: `rbac-permission-plan.md`
- Priority: P0

Do:

- Add `permissions.ts`.
- Add `usePermission`.
- Add helpers: `hasPermission`, `hasAnyPermission`, `canViewRoute`.

Done when:

- FE components can check permissions consistently.

### 0.5 RBAC-FE-02 and RBAC-FE-03 - Route Guards and Sidebar Filtering

- Source: `rbac-permission-plan.md`
- Priority: P0

Do:

- Protect dashboard routes.
- Redirect `kimthanh_owner` to `/owner`.
- Hide sidebar entries without permission.

Done when:

- Direct URL access to restricted pages is blocked.
- Sidebar reflects actual permissions.

### 0.6 RBAC-02 and RBAC-FE-04 - Protect High-Risk Actions First

- Source: `rbac-permission-plan.md`
- Priority: P0

Do first for:

- users
- settings
- audit logs
- billing payment/delete
- inventory adjust/writeoff
- medical record delete
- future owner routes

Done when:

- High-risk BE endpoints use permission guards.
- FE hides/disables high-risk buttons.

## Phase 1 - Multi-Clinic SaaS Foundation

Goal: support multiple clinic customers safely.

### 1.1 OWNER-01 - Add `kimthanh_owner` Role

- Source: `kimthanh-owner-management.md`
- Priority: P0
- Depends on: Phase 0 permission foundation

Do:

- Add platform role.
- Add `/owner` route shell.
- Ensure `kimthanh_owner` is not clinic `admin`.

Done when:

- `kimthanh_owner` logs in and lands on `/owner`.
- Clinic roles cannot access `/owner`.

### 1.2 Multi-Tenancy Schema and Isolation

- Source: `monetization-plan.md`, `kimthanh-owner-management.md`
- Priority: P0

Do:

- Add `clinics`.
- Add `clinic_id` to business tables.
- Backfill existing data to internal KimThanh clinic.
- Add tenant resolution in auth/JWT.
- Add query filtering or PostgreSQL RLS.
- Add tests for cross-tenant isolation.

Done when:

- Two clinics can exist on one instance.
- Users from clinic A cannot read/write clinic B data.

### 1.3 OWNER-02 - Clinic Registry and Creation Flow

- Source: `kimthanh-owner-management.md`
- Priority: P0
- Depends on: `clinics`

Do:

- `/owner/clinics`
- `/owner/clinics/new`
- `/owner/clinics/[id]`
- Basic fields: name, slug, owner contact, status, deployment mode, notes.

Done when:

- Owner can create and edit a customer clinic.

### 1.4 OWNER-03 - Clinic Admin Account Provisioning

- Source: `kimthanh-owner-management.md`
- Priority: P0
- Depends on: clinic registry, tenant isolation

Do:

- Create first clinic admin account.
- Attach admin to clinic.
- Invite or temporary password flow.

Done when:

- New clinic owner can log in and only sees its own clinic data.

### 1.5 OWNER-07 - Clinic Branding and White-Label Config

- Source: `kimthanh-owner-management.md`
- Priority: P1, but move earlier for demos

Do:

- Logo.
- Clinic display name.
- Hotline/address.
- Queue prefix.
- Booking page slug.
- Basic public booking branding.

Done when:

- Demo/customer clinic looks like its own clinic on public booking and printed queue ticket.

## Phase 2 - Launch Offer, Trial, and Subscription Control

Goal: make the 10-clinic free policy and 14-day trial enforceable without spreadsheets.

### 2.1 OWNER-04 - Subscription Plan Management

- Source: `kimthanh-owner-management.md`
- Priority: P0

Do:

- `subscription_plans`.
- Plan prices monthly/quarterly/yearly.
- Plan limits/features.

Done when:

- Owner can define Standard/Pro/Business and attach plan to clinic.

### 2.2 TRIAL-01 - Launch Offer Assignment

- Source: `freemium-pilot-profit-plan.md`
- Priority: P0

Do:

- Add `customer_sequence_no`.
- Add `is_real_customer`.
- Add `trial_type`.
- Auto assign:
  - clinic #1-#10: 2 months free
  - clinic #11+: 14 days free
- Demo/internal clinics do not consume founder pilot slots.

Done when:

- The system calculates and stores the correct offer during clinic creation.

### 2.3 OWNER-05 - Subscription and Payment Tracking

- Source: `kimthanh-owner-management.md`
- Priority: P0

Do:

- `subscriptions`.
- `platform_invoices`.
- `platform_payments`.
- Manual mark paid.
- Billing cycle and due date.

Done when:

- Owner can see paid/unpaid/due state per clinic.

### 2.4 TRIAL-02 - Trial and Subscription State Machine

- Source: `freemium-pilot-profit-plan.md`
- Priority: P0

Do:

- States: trial, due_soon, grace, read_only, suspended, active_paid, cancelled.
- Scheduled transition job or owner-triggered MVP.
- Store timestamps.

Done when:

- Trial/free clinics automatically become due/grace/read-only according to policy.

### 2.5 OWNER-06 and TRIAL-03 - Billing Alerts and Reminder Workflow

- Source: `kimthanh-owner-management.md`, `freemium-pilot-profit-plan.md`
- Priority: P0

Do:

- Due soon alerts.
- Trial ending alerts.
- Past-due alerts.
- Reminder logs.
- Copy/send Zalo/email reminder.
- Snooze/follow-up.

Done when:

- Owner sees upcoming payment deadlines and reminder history.

### 2.6 OWNER-10 - Grace Period, Read-Only, Suspension

- Source: `kimthanh-owner-management.md`
- Priority: P1, but needed before real billing enforcement

Do:

- Subscription access policy.
- Clinic admin banner.
- Block writes in read-only/suspended state.

Done when:

- Past-due clinic can be gracefully restricted and reactivated after payment.

## Phase 3 - Core Clinic Workflow Hardening

Goal: make the product valuable enough that clinics convert after trial.

### 3.1 BUS-UI-01 - Reliable Scheduling Engine

- Source: `business-ui-integration.md`
- Priority: P0

Do:

- Shared scheduling service.
- Use clinic settings and doctor shifts.
- Same conflict logic for public booking and dashboard.
- DB protection against double booking.

Done when:

- Slots are reliable and double booking is blocked.

### 3.2 BUS-UI-03 - Explicit Queue Lifecycle and Wait-Time Tracking

- Source: `business-ui-integration.md`
- Priority: P0

Do:

- Fix no-show vs cancelled.
- Add queue events.
- Track checked-in, called, completed, no-show.
- Show wait time.

Done when:

- Queue status is auditable and wait-time metrics exist.

### 3.3 BUS-UI-04 - Structured Prescription and Dispensing Flow

- Source: `business-ui-integration.md`
- Priority: P0

Do:

- Add prescription lines.
- Link drugs/inventory/stock movements.
- Make medical record + dispense atomic.

Done when:

- Prescription is structured and traceable to stock movement.

### 3.4 BUS-UI-05 - Consultation to Bill One-Click Handoff

- Source: `business-ui-integration.md`
- Priority: P0

Do:

- Generate draft bill from appointment/record/services/medications.
- Prevent duplicate bill generation.

Done when:

- Doctor/reception does not retype consultation charges.

### 3.5 BUS-UI-06 - Payment Reconciliation

- Source: `business-ui-integration.md`
- Priority: P0

Do:

- Reconcile public payment intents with appointment paid state, bills, and payments.
- Manual confirm transfer first; webhook later.

Done when:

- Online payments and counter payments appear in the same revenue reports.

### 3.6 BUS-UI-02 - Reception Today Command Center

- Source: `business-ui-integration.md`
- Priority: P0

Do:

- One page for today appointments, check-in, payment status, queue state, print ticket, patient side panel.

Done when:

- Reception can handle daily flow from one screen.

## Phase 4 - Pilot Conversion and Owner Operating Tools

Goal: convert the first 10 free clinics and standard trials into paying customers.

### 4.1 TRIAL-04 - Conversion Funnel and Onboarding Health Score

- Source: `freemium-pilot-profit-plan.md`
- Priority: P1

Do:

- Track funnel: lead, demo, trial, setup, first appointment, first check-in, first bill, paid.
- Health score per clinic.

Done when:

- Owner knows which trial clinics need intervention.

### 4.2 TRIAL-05 - Value Realization Report

- Source: `freemium-pilot-profit-plan.md`
- Priority: P1

Do:

- Show usage/value during trial:
  - appointments managed
  - online bookings
  - hours saved
  - payments tracked
  - stock warnings

Done when:

- Owner can use a report during conversion call.

### 4.3 OWNER-09 - Usage and Limit Monitoring

- Source: `kimthanh-owner-management.md`
- Priority: P1

Do:

- Usage events/summaries.
- Track bookings, doctors, users, storage, SMS/Zalo, AI usage.
- Show usage against plan limits.

Done when:

- Owner can see upgrade opportunities and abuse risk.

### 4.4 TRIAL-06 - Profit and Unit Economics Dashboard

- Source: `freemium-pilot-profit-plan.md`
- Priority: P1

Do:

- MRR.
- Expected MRR.
- Conversion rate.
- Churn risk.
- Support cost ratio.
- Add-on revenue.

Done when:

- Owner can identify profitable/unprofitable clinics.

### 4.5 OWNER-11 - Platform Audit Logs

- Source: `kimthanh-owner-management.md`
- Priority: P1

Do:

- Audit clinic creation/config, payment changes, plan changes, suspension, support access.

Done when:

- Platform-owner actions are traceable.

## Phase 5 - Revenue Expansion and Operational Efficiency

Goal: increase ARPU and reduce support cost after core SaaS works.

### 5.1 BUS-UI-13 - Service Catalog to Billing Integration

- Source: `business-ui-integration.md`
- Priority: P1

Do:

- Link bill items to service catalog.
- Revenue by service.
- Money fields hardening.

Done when:

- Clinics bill consistently and owner/clinic can report revenue by service.

### 5.2 BUS-UI-08 - Pharmacy Workbench

- Source: `business-ui-integration.md`
- Priority: P1

Do:

- Pending prescriptions.
- Dispense status.
- Partial dispense.
- Print instructions.

Done when:

- Pharmacist can work without opening consultation page.

### 5.3 BUS-UI-09 - Inventory Risk and Reorder Workflow

- Source: `business-ui-integration.md`
- Priority: P1

Do:

- Low stock/expired/reorder actions.
- Suggested reorder quantity.
- Stock loss report.

Done when:

- Inventory alerts become actionable.

### 5.4 BUS-UI-10 - Owner Operations Dashboard

- Source: `business-ui-integration.md`
- Priority: P1

Do:

- Operational KPIs for clinic admin/owner:
  - revenue
  - no-show
  - wait time
  - doctor load
  - stock risk

Done when:

- Clinic admin can understand operations without reading raw lists.

### 5.5 OWNER-08 - Demo Clinic Templates

- Source: `kimthanh-owner-management.md`
- Priority: P1

Do:

- Demo clinic profiles.
- Seed/reset demo data.
- Convert demo to real clinic.

Done when:

- Sales demo setup takes minutes, not manual work.

### 5.6 TRIAL-07 - Discount and Coupon Control

- Source: `freemium-pilot-profit-plan.md`
- Priority: P2

Do:

- Discount/coupon with reason/expiry.
- Early-bird discount automation.
- MRR impact.

Done when:

- Discounts are controlled and auditable.

### 5.7 OWNER-12 - Support Access and Impersonation

- Source: `kimthanh-owner-management.md`
- Priority: P2

Do:

- Temporary support access.
- Reason/expiry/scope.
- Audit every session.

Done when:

- Support can troubleshoot without uncontrolled PHI access.

### 5.8 OWNER-13 - Platform Health Dashboard

- Source: `kimthanh-owner-management.md`
- Priority: P2

Do:

- API health.
- Backup status.
- Payment webhook failures.
- Notification failures.
- Error rate by clinic.

Done when:

- Owner can detect platform issues before customers complain.

## Phase 6 - Later Enhancements

Do after the first paid cohort is stable.

Tasks:

- BUS-UI-07 - Patient 360 Clinical Snapshot.
- BUS-UI-12 - Communication and Reminders.
- BUS-UI-14 - Patient Self-Service Status Page.
- BUS-UI-15 - Clinical Templates and Favorite Orders.
- RBAC-FE-05 - Fine-grained data redaction everywhere.
- RBAC-03 - Advanced scoped permissions.
- Custom roles/permission builder.
- Marketplace.
- Referral program automation.
- Pricing experiment tracker.
- Self-host license server.

## Minimum Path to Demo 10 Clinics

If time is short, do only this path first:

1. RBAC code audit.
2. Permission map + `/auth/me.permissions`.
3. FE route guard/sidebar filtering.
4. `kimthanh_owner` role and `/owner` shell.
5. `clinics` table and tenant isolation.
6. Create clinic + create clinic admin account.
7. Clinic branding/logo/basic config.
8. Subscription plan table.
9. Trial assignment: first 10 get 2 months, #11 onward gets 14 days.
10. Owner dashboard: founder pilot slots, due soon, past due, paid/unpaid.
11. Manual mark paid + reminder log.
12. Reliable scheduling engine.
13. Check-in/queue/consultation/billing flow works end-to-end.

## What Not to Do First

Avoid these until after Phase 3 or 4:

- Custom role builder.
- Marketplace.
- AI add-ons.
- Telemedicine.
- Complex pricing experiments.
- Self-host license server.
- Full support impersonation.
- Fine-grained PHI redaction everywhere.
- Deep analytics before queue/payment/prescription events are reliable.

