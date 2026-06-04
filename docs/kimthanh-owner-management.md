# KimThanh Owner Management - SaaS Operator Role and Tasks

Purpose: define the `super_owner` role for the system owner/operator who demos, onboards, configures, bills, monitors, and supports many customer clinics running on KimThanh Clinic.

Related docs:

- `docs/monetization-plan.md`
- `docs/database-ui-ux-map.md`
- `docs/business-ui-integration.md`

## 1. Role Definition

`super_owner` is not a clinic staff role. It is the platform owner role.

Clinic roles:

- `admin`: owner/admin inside one clinic tenant.
- `doctor`: doctor inside one clinic tenant.
- `staff`: generic staff inside one clinic tenant.

Platform role:

- `super_owner`: KimThanh system operator who manages customer clinics, subscriptions, demos, deployment, billing, support, and platform health.

Important boundary:

- `super_owner` may manage tenant configuration and subscription state.
- `super_owner` should not casually browse patient medical data across clinics.
- If support access to PHI is required, it should be temporary, logged, reason-based, and ideally approved by the clinic owner.

## 2. Core Permissions

| Capability | `super_owner` access | Notes |
|---|---|---|
| Create customer clinic | Yes | Add clinic tenant, owner account, default plan, trial dates. |
| Configure clinic branding | Yes | Logo, name, address, hotline, theme, booking URL, queue prefix. |
| Configure subscription | Yes | Plan, billing cycle, due date, trial, status, discount, add-ons. |
| View payment status | Yes | Monthly/quarterly/yearly payment history, unpaid invoices, upcoming due dates. |
| Send billing reminders | Yes | Email/Zalo/SMS/manual reminder logs. |
| Suspend/reactivate clinic | Yes | Should be controlled and audited. Prefer soft suspension with read-only grace period. |
| Impersonate clinic admin | Limited | Only for support, with reason, expiry, and audit log. |
| View operational metrics | Yes | Usage and health metrics. Avoid exposing patient-level PHI by default. |
| Manage platform plans | Yes | Create/update subscription plans and feature limits. |
| Manage platform users | Yes | Create other KimThanh operators if needed. |

## 3. Product Areas to Manage

### 3.1 Customer Clinic Registry

The operator needs a central list of all customer clinics.

Fields to manage:

- Clinic legal/display name.
- Slug/subdomain: `abc.kimthanh.vn` or `kimthanh.vn/clinics/abc`.
- Status: `trial`, `active`, `past_due`, `suspended`, `cancelled`, `demo`.
- Owner contact: name, phone, email, Zalo.
- Business address, tax info, invoice email.
- Logo, primary color, queue prefix, default language.
- Deployment mode: cloud tenant, self-host, demo instance.
- Created date, contract start date, go-live date.
- Internal notes: sales source, onboarding status, support notes.

### 3.2 Subscription and Payment Management

The operator needs to know whether every clinic has paid enough for the current billing period.

Billing cycles:

- Monthly.
- Quarterly.
- Yearly.
- Trial.
- Manual/free/internal demo.

Payment states:

- `not_due`: no action needed.
- `due_soon`: upcoming due date within configured window, for example 7 days.
- `due_today`.
- `past_due`.
- `grace_period`.
- `suspended`.
- `paid`.

Payment methods:

- Manual bank transfer/VietQR.
- Casso webhook confirmation.
- VNPay/MoMo later.
- Cash/manual note for pilots.

### 3.3 Plan and Feature Gating

The operator needs to control what a clinic can use based on plan and add-ons.

Examples:

- Max doctors.
- Max monthly bookings.
- Pharmacy module.
- Analytics module.
- Queue display screens.
- SMS/Zalo reminders.
- Public booking custom domain.
- Multi-branch.
- Data export.
- AI features.

### 3.4 Onboarding and Demo Management

For sales/demo, `super_owner` should create a clinic quickly.

Useful flows:

- Create demo clinic from template.
- Seed demo data: doctors, services, sample patients, appointments, inventory.
- Reset demo data after a demo.
- Convert demo clinic to paying clinic.
- Onboarding checklist per clinic.

### 3.5 Support and Health Monitoring

The operator needs to manage platform reliability.

Useful views:

- Last login by clinic.
- Last booking created.
- API errors per clinic.
- Payment webhook failures.
- Email/SMS failures.
- Storage usage.
- Database backup status.
- App version per deployment.
- Self-host license heartbeat status.

## 4. Proposed Data Model

```mermaid
erDiagram
  PLATFORM_USERS ||--o{ PLATFORM_AUDIT_LOGS : performs
  CLINICS ||--o{ CLINIC_USERS : has
  CLINICS ||--o{ SUBSCRIPTIONS : owns
  SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : selected
  SUBSCRIPTIONS ||--o{ PLATFORM_INVOICES : bills
  PLATFORM_INVOICES ||--o{ PLATFORM_PAYMENTS : paid_by
  CLINICS ||--o{ CLINIC_BRANDING : config
  CLINICS ||--o{ CLINIC_ONBOARDING_TASKS : tracks
  CLINICS ||--o{ USAGE_EVENTS : records
  CLINICS ||--o{ SUPPORT_ACCESS_GRANTS : grants
  PLATFORM_USERS ||--o{ SUPPORT_ACCESS_GRANTS : receives

  CLINICS {
    int id
    string name
    string slug
    string status
    string owner_name
    string owner_phone
    string owner_email
    string deployment_mode
    datetime created_at
  }

  SUBSCRIPTION_PLANS {
    int id
    string code
    string name
    decimal price_monthly
    decimal price_quarterly
    decimal price_yearly
    json limits
    json features
  }

  SUBSCRIPTIONS {
    int id
    int clinic_id
    int plan_id
    string billing_cycle
    string status
    date current_period_start
    date current_period_end
    date next_due_date
    int grace_days
  }

  PLATFORM_INVOICES {
    int id
    int clinic_id
    int subscription_id
    string invoice_no
    decimal amount_due
    decimal amount_paid
    string status
    date due_date
    datetime paid_at
  }
```

Suggested tables:

| Table | Purpose |
|---|---|
| `clinics` | One row per customer clinic/tenant. |
| `clinic_branding` | Logo, theme, public name, queue prefix, booking slug, custom domain. |
| `clinic_users` | Many-to-many user membership once multi-tenancy is implemented. |
| `platform_users` or `users.role = super_owner` | Platform operators. MVP can reuse `users.role`; long-term should separate platform identity from tenant users. |
| `subscription_plans` | Plan definitions and limits. |
| `subscriptions` | Active subscription for a clinic. |
| `platform_invoices` | SaaS invoices charged by KimThanh to the clinic. Do not confuse with clinic patient bills. |
| `platform_payments` | Payments made by clinic customers to KimThanh. |
| `usage_events` | Metered usage: bookings, SMS, AI calls, storage, doctors, branches. |
| `clinic_onboarding_tasks` | Checklist for onboarding/demo readiness. |
| `support_access_grants` | Temporary access for KimThanh support to a clinic tenant. |
| `platform_audit_logs` | Audit every platform-owner action. |

Naming note:

- Use `platform_invoices` for SaaS invoices.
- Keep `bills` for clinic invoices charged to patients.
- This avoids confusion between KimThanh collecting subscription fees and clinics collecting patient fees.

## 5. UI IA for `super_owner`

Recommended route namespace:

- `/owner`
- `/owner/clinics`
- `/owner/clinics/new`
- `/owner/clinics/[id]`
- `/owner/billing`
- `/owner/subscriptions`
- `/owner/plans`
- `/owner/demos`
- `/owner/support`
- `/owner/health`
- `/owner/audit-logs`

### Owner Dashboard

KPIs:

- Active clinics.
- Trial clinics.
- Past-due clinics.
- Monthly recurring revenue.
- Annual recurring revenue.
- Upcoming renewals in 7/14/30 days.
- Payment collected this month.
- Churn/cancelled clinics.
- Average clinic usage.

Alerts:

- Payment due soon.
- Past due.
- Trial ending soon.
- Clinic inactive for 7 days.
- Failed webhook.
- Failed backup.
- High error rate.

### Clinic Detail Page

Tabs:

- Overview.
- Branding/config.
- Subscription.
- Invoices/payments.
- Usage.
- Users.
- Onboarding.
- Support access.
- Audit logs.

Actions:

- Edit branding.
- Change plan.
- Extend trial.
- Mark invoice paid.
- Send payment reminder.
- Suspend/reactivate.
- Create support access grant.
- Open clinic admin as support, if granted.
- Convert demo to paid clinic.

## 6. Task Backlog

### OWNER-01 - Add `super_owner` Role

- Priority: P0
- Status: DONE (2026-06-02, verified on docker dev) — BE: role validation accepts
  `super_owner` (`schemas/auth.py`), `perms.require_super_owner` guard, minimal
  `routers/owner.py` (`GET /owner/dashboard`) registered in `main.py`, boundary tests
  in `tests/test_permissions.py`. FE: owner perm keys + `isPlatformOwner` + `ROUTES.OWNER`
  (`lib/permissions.ts`/`constants.ts`), login + dashboard layout redirect owner → `/owner`,
  `/owner` shell (`app/owner/layout.tsx` guard + `page.tsx` + nav), `ownerAPI`, role labels.
  Verified: owner → `/owner/dashboard` 200 & `/patients` 403; staff → `/owner/dashboard` 403.
  Multi-tenancy / clinic registry is OWNER-02+ (Phase 1.2+).

Description:

Add platform-owner role support without breaking current clinic roles.

FE:

- Add `super_owner` to role labels.
- Hide normal clinic dashboard routes if the user is platform owner.
- Redirect `super_owner` after login to `/owner`.
- Add owner sidebar/navigation.

BE:

- Extend allowed role validation to include `super_owner`.
- Add `require_super_owner` dependency.
- Ensure `super_owner` is not treated as clinic `admin`.
- Add tests for permission boundaries.

Acceptance criteria:

- `super_owner` can access `/owner`.
- `super_owner` cannot accidentally mutate patient/clinic clinical data unless through explicit support flow.
- Clinic `admin`, `doctor`, and `staff` cannot access `/owner`.

### OWNER-02 - Clinic Registry and Creation Flow

- Priority: P0
- Status: TODO

Description:

Allow KimThanh owner to add a new customer clinic and configure its core information.

FE:

- `/owner/clinics` list with filters: status, plan, due status, deployment mode.
- `/owner/clinics/new` form:
  - clinic name
  - slug
  - owner name/phone/email
  - address
  - logo upload
  - queue prefix
  - default plan
  - trial end date
  - billing cycle
  - notes
- `/owner/clinics/[id]` detail page.

BE/DB:

- Add `clinics` table.
- Add `clinic_branding` table or branding fields on `clinics` for MVP.
- Add owner-only CRUD endpoints:
  - `GET /owner/clinics`
  - `POST /owner/clinics`
  - `GET /owner/clinics/{id}`
  - `PATCH /owner/clinics/{id}`
  - `POST /owner/clinics/{id}/logo`
- Store logo through existing upload pattern or object storage.

Acceptance criteria:

- KimThanh owner can create a clinic from the UI.
- Clinic appears in registry with status and billing summary.
- Logo and branding data are stored and retrievable.

### OWNER-03 - Clinic Admin Account Provisioning

- Priority: P0
- Status: TODO

Description:

When creating a customer clinic, create the first account for the clinic owner/admin.

FE:

- Add account setup section in new clinic form:
  - admin username
  - admin email
  - temporary password or invite email
  - force password reset toggle
- Show invite status.

BE/DB:

- If multi-tenancy exists, create `clinic_users` membership.
- If MVP single-tenant transition is still ongoing, create user and attach `clinic_id`.
- Add invite token flow for setting password.
- Audit account creation.

Acceptance criteria:

- A new clinic can log in with its own admin account.
- The admin only sees its own clinic data.
- Temporary passwords are not exposed after creation.

### OWNER-04 - Subscription Plan Management

- Priority: P0
- Status: TODO

Description:

Let KimThanh owner define plans and feature limits.

FE:

- `/owner/plans` page.
- Plan fields:
  - code
  - display name
  - monthly/quarterly/yearly price
  - max doctors
  - max users
  - max bookings/month
  - feature toggles
  - active/inactive

BE/DB:

- Add `subscription_plans`.
- Add plan CRUD endpoints.
- Store features and limits as JSON for fast MVP.

Acceptance criteria:

- KimThanh owner can create/update/deactivate plans.
- Clinic subscription can reference a plan.
- Feature/limit metadata is available to backend and frontend.

### OWNER-05 - Subscription and Payment Tracking

- Priority: P0
- Status: TODO

Description:

Track whether a clinic has paid fully for the current monthly/quarterly/yearly period.

FE:

- In clinic detail, show:
  - current plan
  - billing cycle
  - current period
  - next due date
  - payment status
  - grace period
  - invoice history
  - payment history
- Add actions:
  - mark paid
  - create invoice
  - extend due date
  - add discount
  - change billing cycle

BE/DB:

- Add `subscriptions`.
- Add `platform_invoices`.
- Add `platform_payments`.
- Owner endpoints:
  - `GET /owner/billing/summary`
  - `GET /owner/clinics/{id}/subscription`
  - `PATCH /owner/clinics/{id}/subscription`
  - `POST /owner/clinics/{id}/invoices`
  - `POST /owner/invoices/{id}/mark-paid`
- Compute due state from `next_due_date`, invoice status, and grace period.

Acceptance criteria:

- KimThanh owner can see which clinics are paid, due soon, or past due.
- A manual bank transfer can be recorded as a platform payment.
- Invoice/payment actions are audited.

### OWNER-06 - Billing Alerts and Reminder Workflow

- Priority: P0
- Status: TODO

Description:

Warn KimThanh owner about customers approaching payment deadline.

FE:

- Owner dashboard alert widgets:
  - due in 7 days
  - due today
  - past due
  - trial ending soon
- Reminder actions:
  - send reminder
  - copy Zalo message
  - mark contacted
  - snooze alert
- Alert timeline per clinic.

BE/DB:

- Add `platform_alerts` or compute alerts dynamically for MVP.
- Add `billing_reminder_logs`.
- Optional cron job to generate reminders daily.
- Templates:
  - trial ending
  - invoice due soon
  - invoice overdue
  - payment confirmed

Acceptance criteria:

- Owner can see upcoming payment deadlines before they are missed.
- Reminder history is visible per clinic.
- Snoozed alerts do not disappear permanently.

### OWNER-07 - Clinic Branding and White-Label Config

- Priority: P1
- Status: TODO

Description:

Each clinic should have its own logo and public-facing identity.

FE:

- Branding tab:
  - logo
  - clinic display name
  - hotline
  - address
  - primary color
  - booking page slug
  - queue prefix
  - legal/tax info
- Preview public booking header and queue ticket.

BE/DB:

- Add branding fields to `clinic_branding`.
- Public booking endpoints should return tenant branding.
- Queue tickets and print templates should use clinic branding.

Acceptance criteria:

- Public booking page can display the customer clinic logo/name.
- Queue ticket uses customer queue prefix and clinic info.
- KimThanh owner can update branding without code changes.

### OWNER-08 - Demo Clinic Templates

- Priority: P1
- Status: TODO

Description:

For sales, KimThanh owner needs to create demo clinics quickly and reset them after presentations.

FE:

- `/owner/demos`.
- Actions:
  - create demo clinic
  - seed sample data
  - reset demo data
  - convert to real clinic
- Select demo profile:
  - general clinic
  - pediatric clinic
  - dental clinic
  - pharmacy-heavy clinic

BE/DB:

- Seed scripts per demo profile.
- Mark clinic `status = demo`.
- Add cleanup/reset command with safeguards.

Acceptance criteria:

- A demo clinic can be created in minutes.
- Demo data is realistic enough for sales.
- Demo clinic can be converted to a paid tenant without losing chosen config.

### OWNER-09 - Usage and Limit Monitoring

- Priority: P1
- Status: TODO

Description:

KimThanh owner needs usage data for plan limits, upsell, and abuse detection.

FE:

- Usage tab per clinic:
  - users
  - doctors
  - appointments this month
  - SMS/Zalo sent
  - storage used
  - queue screens
  - inventory items
  - API errors
- Show usage against plan limits.

BE/DB:

- Add `usage_events` and optionally `usage_summaries`.
- Track key events:
  - appointment created
  - SMS sent
  - user created
  - doctor created
  - document uploaded
  - AI request
- Nightly aggregation job.

Acceptance criteria:

- Owner can see when a clinic is close to plan limits.
- Usage can support billing/add-ons later.
- High usage can trigger upgrade suggestions.

### OWNER-10 - Suspension, Grace Period, and Read-Only Mode

- Priority: P1
- Status: TODO

Description:

Past-due clinics need controlled handling. Hard lockouts can damage customer trust, so support grace periods and read-only mode.

FE:

- Clinic detail actions:
  - set grace period
  - suspend
  - reactivate
  - set read-only mode
- Clinic admin banner:
  - payment overdue
  - grace period end
  - contact KimThanh to renew

BE/DB:

- Add subscription states:
  - `active`
  - `past_due`
  - `grace`
  - `read_only`
  - `suspended`
  - `cancelled`
- Middleware/dependency should block write actions based on subscription state.
- Allow safe reads and payment-related actions in read-only mode.

Acceptance criteria:

- Past-due clinic can be moved into read-only mode.
- Clinic cannot create new appointments while suspended/read-only, depending on policy.
- Reactivation restores normal access immediately.

### OWNER-11 - Platform Audit Logs

- Priority: P1
- Status: TODO

Description:

Every platform-owner action must be auditable, especially payment changes and support access.

FE:

- `/owner/audit-logs`.
- Filters:
  - actor
  - clinic
  - action
  - date range
  - entity type

BE/DB:

- Add `platform_audit_logs`.
- Log:
  - clinic creation/update
  - logo/config changes
  - plan changes
  - invoice/payment changes
  - suspension/reactivation
  - support access grants
  - impersonation/session starts

Acceptance criteria:

- Manual payment marking records actor, timestamp, old value, new value.
- Support access is always logged.
- Audit logs are append-only.

### OWNER-12 - Support Access and Impersonation

- Priority: P2
- Status: TODO

Description:

KimThanh owner may need to troubleshoot a clinic. This should be controlled, temporary, and visible.

FE:

- Clinic support tab:
  - request/create support access grant
  - reason
  - expiry
  - allowed scope
  - start support session
- Banner during support session: "Support mode".

BE/DB:

- Add `support_access_grants`.
- Add impersonation/session endpoint:
  - `POST /owner/clinics/{id}/support-sessions`
- Scope support access:
  - config only
  - billing only
  - operational read-only
  - full admin support
- Log every support session.

Acceptance criteria:

- Support access expires automatically.
- Every session has reason and audit log.
- Clinic PHI access is not default.

### OWNER-13 - Platform Health Dashboard

- Priority: P2
- Status: TODO

Description:

For SaaS operations, KimThanh owner needs to know whether deployments are healthy.

FE:

- `/owner/health`.
- Show:
  - API uptime
  - DB status
  - backup status
  - payment webhook status
  - notification send failures
  - slow endpoints
  - error rate by clinic
  - self-host heartbeat status

BE/DB:

- Add health metrics endpoints.
- Store webhook failures and notification failures.
- Add self-host heartbeat table if enterprise mode is implemented.

Acceptance criteria:

- Owner can identify affected clinic when errors spike.
- Backup failure is visible.
- Webhook/payment failure is visible before customers complain.

## 7. Additional Ideas for KimThanh Owner

### Sales and CRM

- Lead pipeline: demo requested, contacted, demo scheduled, trial started, converted, lost.
- Sales notes per clinic.
- Reminder to follow up after demo.
- Store contract files.
- Track referral source.

### Customer Success

- Onboarding checklist:
  - clinic profile configured
  - first doctor added
  - first service added
  - booking page tested
  - staff trained
  - first live appointment completed
- Health score per clinic:
  - login activity
  - booking volume
  - staff adoption
  - payment status
  - support tickets
- Churn risk alert: no login for 7 days, no appointments for 14 days, repeated payment delays.

### Growth and Monetization

- Upgrade suggestions based on usage:
  - near max doctors
  - high booking volume
  - using manual notifications heavily
  - many unpaid bills
- Add-on tracking:
  - SMS/Zalo credits
  - AI calls
  - queue screens
  - storage
- Coupon/discount management.
- Annual renewal campaign.

### Compliance and Trust

- Data export for each clinic.
- Data deletion/cancellation workflow.
- Backup restore evidence.
- Security access review.
- Support access transparency.

### Deployment and Version Control

- Track app version per clinic.
- Rollout channels:
  - stable
  - beta
  - demo
- Feature flags by clinic.
- Migration status per clinic.
- Release notes visible to clinic admins.

### Marketplace Future

- Public directory of clinics.
- Featured listing.
- Booking commission tracking.
- Clinic reviews/testimonials.
- Embeddable booking widget usage.

## 8. Suggested Implementation Order

1. OWNER-01 - Add `super_owner` role.
2. OWNER-02 - Clinic registry and creation flow.
3. OWNER-03 - Clinic admin account provisioning.
4. OWNER-04 - Subscription plan management.
5. OWNER-05 - Subscription and payment tracking.
6. OWNER-06 - Billing alerts and reminder workflow.
7. OWNER-07 - Clinic branding and white-label config.
8. OWNER-09 - Usage and limit monitoring.
9. OWNER-10 - Suspension/read-only mode.
10. OWNER-11 - Platform audit logs.

Minimum demo-ready scope:

- `super_owner` can log in.
- `super_owner` sees `/owner`.
- `super_owner` can create a clinic customer with logo/basic config.
- `super_owner` can assign plan, billing cycle, due date.
- `super_owner` can see due-soon/past-due clinics.
- `super_owner` can manually mark a subscription invoice as paid.

## 9. Open Decisions

| Decision | Options | Recommendation |
|---|---|---|
| Identity model | Reuse `users.role = super_owner` or separate `platform_users` | MVP reuse `users`; long-term separate platform identity. |
| Multi-tenancy | Add `clinic_id` to all business tables or separate DB per clinic | For Cloud SaaS MVP, add `clinic_id` with strict tenant filters/RLS. |
| Billing automation | Manual bank transfer, Casso, VNPay recurring | Start manual + Casso webhook; add VNPay later. |
| Suspension policy | Hard suspend or read-only grace | Use grace + read-only before hard suspension. |
| Support access | Always allowed or grant-based | Grant-based with reason, expiry, audit. |
| Branding storage | Local upload or object storage | Local for MVP, object storage when SaaS scales. |

