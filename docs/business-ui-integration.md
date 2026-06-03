# Kimthanh Clinic - Business UI Integration Tasks

Source: `docs/database-ui-ux-map.md`.

Goal: turn the current database/API/UI map into practical tasks that make the app useful in a real clinic. This backlog is written from four daily user roles:

- Doctor: needs a fast, safe consultation workspace with enough patient context.
- Pharmacist: needs accurate prescriptions, stock visibility, and dispensing traceability.
- Receptionist: needs low-friction intake, check-in, payment, and queue handling.
- Clinic owner: needs operational control, revenue visibility, staff accountability, and bottleneck detection.

Task format:

- Title
- Primary roles
- Pain point solved
- Description
- FE scope
- BE/DB scope
- Acceptance criteria
- Priority

Status legend:

- TODO: not implemented yet.
- PARTIAL: current code covers part of the flow but not enough for real usage.
- DONE: usable end-to-end.

## Executive Summary

The current app already has the main surfaces: booking, check-in, consultation, billing, inventory, patient profile, settings, and analytics. The biggest gap is not "missing pages"; it is that real clinic workflows still require manual interpretation between pages.

Highest-impact improvements:

1. Make appointment availability reliable by using clinic hours, doctor shifts, and one conflict engine.
2. Make queue status explicit and auditable, including no-show and wait-time data.
3. Normalize prescriptions so doctors, pharmacists, inventory, and billing share the same source of truth.
4. Connect consultation completion to billing, dispensing, and payment without retyping.
5. Give receptionists a "today command center" instead of scattered appointment/check-in/billing actions.
6. Give owners a dashboard that explains bottlenecks, money, staff activity, stock risk, and conversion.

## Role Pain Points

| Role | What they need most | Current friction |
|---|---|---|
| Doctor | See the right patient, understand history, write prescription quickly, finish visit safely. | Prescription is free text; stock deduction is separate payload; queue and completion flow can hide edge cases. |
| Pharmacist | Know what to dispense, from which batch, whether stock is safe, and what was already given. | No structured prescription lines; stock movements know inventory but not prescription intent. |
| Receptionist | Register patients, check in, collect money, solve appointment conflicts, answer "how long must I wait?" | Check-in exists, but payment/queue/appointment context is spread across pages. |
| Clinic owner | See performance, revenue, leakage, wait time, inventory loss, and staff actions. | Dashboard has analytics, but lacks workflow KPIs like conversion, no-show, average wait, stock loss, unpaid visits. |

## Task Overview

| ID | Title | Primary roles | Priority | Status |
|---|---|---|---|---|
| BUS-UI-01 | Reliable Scheduling Engine | Receptionist, Doctor, Owner | P0 | TODO |
| BUS-UI-02 | Reception Today Command Center | Receptionist | P0 | TODO |
| BUS-UI-03 | Explicit Queue Lifecycle and Wait-Time Tracking | Receptionist, Doctor, Owner | P0 | PARTIAL |
| BUS-UI-04 | Structured Prescription and Dispensing Flow | Doctor, Pharmacist | P0 | PARTIAL |
| BUS-UI-05 | Consultation to Bill One-Click Handoff | Doctor, Receptionist, Owner | P0 | TODO |
| BUS-UI-06 | Payment Reconciliation for VietQR and Counter Payments | Receptionist, Owner | P0 | PARTIAL |
| BUS-UI-07 | Patient 360 Clinical Snapshot | Doctor, Receptionist | P1 | PARTIAL |
| BUS-UI-08 | Pharmacy Workbench | Pharmacist | P1 | TODO |
| BUS-UI-09 | Inventory Risk and Reorder Workflow | Pharmacist, Owner | P1 | PARTIAL |
| BUS-UI-10 | Owner Operations Dashboard | Owner | P1 | PARTIAL |
| BUS-UI-11 | Role-Based Navigation and Action Gating | All staff | P1 | PARTIAL |
| BUS-UI-12 | Communication and Reminders | Receptionist, Owner, Patient | P1 | TODO |
| BUS-UI-13 | Service Catalog to Billing Integration | Receptionist, Owner | P1 | PARTIAL |
| BUS-UI-14 | Patient Self-Service Status Page | Patient, Receptionist | P2 | PARTIAL |
| BUS-UI-15 | Clinical Templates and Favorite Orders | Doctor | P2 | TODO |

## BUS-UI-01 - Reliable Scheduling Engine

- Status: TODO
- Priority: P0
- Primary roles: Receptionist, Doctor, Clinic owner

### Pain Point Solved

Receptionists and patients need to trust that available slots are real. Doctors need appointments to respect their actual working hours. The owner needs fewer double bookings and fewer manual phone corrections.

### Description

Unify all appointment availability logic into one scheduling service. Public booking, dashboard appointment creation, and appointment update must use the same rules.

Current issue from `database-ui-ux-map.md`: public slots are generated from hard-coded clinic hours and exact-time conflict checks, while doctor shifts already exist and admin update uses overlap logic.

### FE Scope

- Update `/booking` date/time step to show slots derived from doctor shifts and clinic settings.
- Update `/dashboard/appointments` create/edit form to use the same availability endpoint.
- Show clear disabled reasons: outside clinic hours, doctor off shift, slot already booked, date in past.
- Add quick "next available" action for receptionists.

### BE/DB Scope

- Add `backend/core/scheduling_service.py`.
- Centralize:
  - clinic working hours from `clinic_settings.working_hours`
  - `slot_duration_minutes`
  - `doctor_shifts`
  - active blocking statuses: `SCHEDULED`, `CONFIRMED`
  - overlap checking by duration
- Refactor `/public/slots`, `/public/booking/create`, `/appointments/`, and `/appointments/{id}` update to call this service.
- Add PostgreSQL-level protection:
  - preferred: exclusion constraint on doctor/time range for active appointments
  - fallback: partial unique index if fixed slot duration is enforced
- Add tests for same-time and overlapping appointments.

### Acceptance Criteria

- Public booking and receptionist appointment creation return identical availability for the same doctor/date.
- Two simultaneous requests cannot double-book the same doctor/time.
- Changing clinic hours or doctor shifts changes visible slots without code edits.
- Appointment update rejects overlaps consistently.

## BUS-UI-02 - Reception Today Command Center

- Status: TODO
- Priority: P0
- Primary roles: Receptionist

### Pain Point Solved

Receptionists work under time pressure. They should not jump between appointments, check-in, billing, and patient profile pages for the common "patient arrived" workflow.

### Description

Create a single daily operations screen optimized for front desk work: search, arrivals, check-in, queue, payment status, appointment status, and next action.

### FE Scope

- Build or enhance `/dashboard/checkin` into a command center.
- Main sections:
  - global search by phone, patient code, appointment code, queue number
  - today appointments grouped by status: not arrived, checked in, in progress, completed, no-show/cancelled
  - payment badge: unpaid, partial, paid, online pending
  - queue badge: normal, priority, current estimated wait
  - one-click actions: check-in, collect payment, print ticket, mark no-show, reschedule, open patient
- Add a compact patient side panel with appointment, allergy warning, outstanding bills, and contact info.

### BE/DB Scope

- Add a reception endpoint like `GET /reception/today`.
- Response should aggregate:
  - appointment
  - patient summary
  - doctor name
  - bill/payment status
  - queue state
  - outstanding balance
- Optional: add `GET /reception/search?q=`.
- Keep existing `/appointments/today` for simple flows, but let the command center use the richer endpoint.

### Acceptance Criteria

- A receptionist can find an arriving patient, check them in, collect payment, and print a queue ticket from one screen.
- The page does not require manual refresh after check-in or queue changes.
- Allergies and unpaid balance are visible before check-in completion.

## BUS-UI-03 - Explicit Queue Lifecycle and Wait-Time Tracking

- Status: PARTIAL
- Priority: P0
- Primary roles: Receptionist, Doctor, Clinic owner

### Pain Point Solved

Patients ask "when is my turn?", doctors need clean current/waiting state, and owners need to understand bottlenecks. Current queue state is inferred from `appointments`, which works for display but loses important event timing.

### Description

Keep the current appointment-based queue semantics, but add explicit lifecycle tracking and correct no-show behavior.

### FE Scope

- Update queue controls to distinguish:
  - checked in
  - called/in progress
  - completed
  - no-show
  - cancelled
- Add elapsed waiting time on `/dashboard/checkin`, `/dashboard/consultation`, and `/display/[doctorId]`.
- Add "recall patient" and "skip once" actions if desired by clinic workflow.

### BE/DB Scope

- Fix `/admin/queue/no-show` to write `AppointmentStatusEnum.NO_SHOW` instead of `CANCELLED`, or create separate cancel/no-show endpoints.
- Add `queue_events` table:
  - `id`
  - `appointment_id`
  - `event_type`: checked_in, called, skipped, no_show, completed
  - `doctor_id`
  - `performed_by`
  - `created_at`
  - optional `metadata`
- Write queue events from check-in, call-next, no-show, and completion.
- Add analytics endpoint for average wait time and average consultation time.

### Acceptance Criteria

- No-show is not mixed with cancelled appointments.
- Owner dashboard can show average wait time by doctor/day.
- Queue display still works with current appointment fields.
- Queue transitions are auditable per appointment.

## BUS-UI-04 - Structured Prescription and Dispensing Flow

- Status: PARTIAL
- Priority: P0
- Primary roles: Doctor, Pharmacist

### Pain Point Solved

Doctors need to write prescriptions fast. Pharmacists need exact dispense instructions and stock traceability. Free-text prescriptions are hard to query, print, reuse, validate, and reconcile with stock.

### Description

Introduce structured prescription lines tied to medical records, drugs, inventory items, and stock movements.

### FE Scope

- In `/dashboard/consultation`, replace prescription free-text formatting as the primary data path with line items:
  - drug
  - dosage
  - frequency
  - duration
  - quantity to dispense
  - usage instruction
  - linked inventory item
  - stock availability warning
- Keep `prescription_notes` as compatibility/readable summary.
- Add clear indicators:
  - in stock
  - low stock
  - out of stock
  - expired stock only
- Update print prescription template to render structured lines.

### BE/DB Scope

- Add tables:
  - `prescription_lines`
  - optional `prescription_dispenses`
- Proposed `prescription_lines` fields:
  - `id`
  - `medical_record_id`
  - `drug_id`
  - `inventory_item_id`
  - `drug_name_snapshot`
  - `dosage`
  - `frequency`
  - `duration`
  - `quantity`
  - `instruction`
  - `created_at`
- Create medical record and prescription lines in one transaction.
- Link `stock_movements.reference_type = "prescription_line"` or map through `prescription_dispenses`.
- Keep `stock_service` as the only inventory mutation path.

### Acceptance Criteria

- A saved medical record can show structured prescription lines after reload.
- Pharmacist can identify exactly what to dispense without reading free text.
- Stock movement can be traced back to prescription/medical record.
- If stock is insufficient, no partial clinical record or partial stock deduction is committed.

## BUS-UI-05 - Consultation to Bill One-Click Handoff

- Status: TODO
- Priority: P0
- Primary roles: Doctor, Receptionist, Clinic owner

### Pain Point Solved

After a visit, the clinic should not retype services, consultation fee, medications, or payment amount. Retyping creates missed charges and slower checkout.

### Description

When a doctor completes a consultation, generate a draft bill from appointment, doctor fee, services, and dispensed medications.

### FE Scope

- In `/dashboard/consultation`, make "Create bill" produce a draft bill and navigate to billing detail.
- In `/dashboard/billing/[id]`, show bill source:
  - appointment
  - medical record
  - consultation fee
  - prescription/dispensed medications
  - manual service lines
- Add "review and finalize" state before payment collection.

### BE/DB Scope

- Add endpoint `POST /billing/from-consultation`.
- Input: `appointment_id`, `medical_record_id`, optional service IDs/manual lines.
- Generate `Bill` and `BillItem` rows:
  - consultation fee from `doctors.consultation_fee`
  - selected services from `services`
  - medication lines from prescription/dispense data if clinic charges for medicine
- Add bill lifecycle if needed:
  - `draft`
  - `issued`
  - `paid`
  - `cancelled`
- Ensure idempotency: do not create duplicate bills for the same appointment unless explicitly allowed.

### Acceptance Criteria

- Completing a consultation can create one bill without retyping patient/doctor/appointment info.
- Re-running the action returns the existing bill or requires explicit duplicate confirmation.
- Owner analytics can include revenue by doctor/service/medicine.

## BUS-UI-06 - Payment Reconciliation for VietQR and Counter Payments

- Status: PARTIAL
- Priority: P0
- Primary roles: Receptionist, Clinic owner

### Pain Point Solved

Online booking payment and dashboard billing are currently separate concepts. Receptionists need to know who has paid, and owners need clean revenue records.

### Description

Connect `payment_intents`, appointment paid status, bills, and payments into one reconciliation flow.

### FE Scope

- On `/booking/success`, show payment pending/paid/expired clearly.
- On reception command center, show online payment pending/confirmed badge.
- On billing detail, show payment source: counter cash/card/transfer or online booking intent.
- Add manual "confirm transfer" action for clinics without bank webhook.

### BE/DB Scope

- Add payment confirmation endpoint:
  - `POST /public/payments/intent/{id}/confirm` only if webhook/manual admin mode is acceptable, or
  - authenticated `POST /billing/payment-intents/{id}/confirm`.
- Confirmation should:
  - set `payment_intents.status = PAID`
  - set `paid_at`
  - set `appointments.is_paid = true`
  - create or update `Bill` and `Payment` records if the clinic wants every payment in billing reports
- Add unique constraints/idempotency for payment intent confirmation.

### Acceptance Criteria

- A paid online booking appears as paid to reception.
- Revenue reports include online payments once confirmed.
- Expired payment intents do not mark appointments as paid.
- Manual confirmation is auditable.

## BUS-UI-07 - Patient 360 Clinical Snapshot

- Status: PARTIAL
- Priority: P1
- Primary roles: Doctor, Receptionist

### Pain Point Solved

Doctors need relevant history before making decisions. Receptionists need quick demographic/contact/payment context. A patient profile exists, but the consultation workspace should surface the right subset immediately.

### Description

Create a compact patient snapshot component reused across patient detail, check-in, and consultation.

### FE Scope

- Component: `PatientClinicalSnapshot`.
- Show:
  - age/gender/phone
  - allergies banner
  - chronic conditions/medical history
  - latest diagnosis
  - latest prescriptions
  - unpaid bills
  - upcoming appointment
  - document count
- Use visual severity: allergies and unpaid critical items should be scannable.

### BE/DB Scope

- Add `GET /patients/{id}/clinical-summary`.
- Aggregate from:
  - `patients`
  - recent `medical_records`
  - active appointments
  - outstanding bills
  - documents
- Keep payload small for fast consultation load.

### Acceptance Criteria

- Doctor sees allergy and recent diagnosis before saving a new record.
- Reception sees outstanding bills before check-in.
- Component is reused in at least check-in and consultation.

## BUS-UI-08 - Pharmacy Workbench

- Status: TODO
- Priority: P1
- Primary roles: Pharmacist

### Pain Point Solved

Pharmacists need a dedicated queue of prescriptions to dispense, not a generic inventory page.

### Description

Create a pharmacy page that lists prescriptions needing dispense, verifies stock/batches, records dispense completion, and prints medication instructions.

### FE Scope

- New route: `/dashboard/pharmacy`.
- Tabs:
  - pending dispense
  - dispensed today
  - stock issues
- Prescription detail:
  - patient
  - doctor
  - diagnosis
  - prescription lines
  - selected FIFO batches
  - warnings for expired/low stock
- Actions:
  - dispense all
  - substitute item if allowed
  - partial dispense with reason
  - print medication label/instructions

### BE/DB Scope

- Requires structured prescription lines from BUS-UI-04.
- Add dispense status fields:
  - per prescription line: pending, dispensed, partial, cancelled
  - `dispensed_by`
  - `dispensed_at`
- Add endpoints:
  - `GET /pharmacy/prescriptions?status=pending`
  - `POST /pharmacy/prescriptions/{id}/dispense`
  - `POST /pharmacy/prescription-lines/{id}/partial-dispense`
- Use `stock_service.dispense_stock`.

### Acceptance Criteria

- Pharmacist can process all pending prescriptions without opening consultation page.
- Dispensing updates inventory and prescription status.
- Partial dispense requires a reason and remains visible for follow-up.

## BUS-UI-09 - Inventory Risk and Reorder Workflow

- Status: PARTIAL
- Priority: P1
- Primary roles: Pharmacist, Clinic owner

### Pain Point Solved

Low stock and expiring stock are expensive and risky. The inventory page has alerts, but the workflow should drive concrete action: reorder, write off, receive, or adjust.

### Description

Turn inventory alerts into actionable workflows.

### FE Scope

- Enhance `/dashboard/inventory` alerts tab:
  - low stock
  - expiring soon
  - expired
  - negative/impossible stock if detected
- Add actions from alert rows:
  - create reorder note
  - receive batch
  - write off expired
  - adjust stock
- Add reorder dashboard:
  - suggested reorder quantity
  - supplier
  - last cost
  - monthly usage

### BE/DB Scope

- Add reorder metadata to `inventory_items` if needed:
  - `reorder_point`
  - `reorder_quantity`
  - `preferred_supplier`
- Add endpoint `GET /inventory/reorder-suggestions`.
- Calculate usage from `stock_movements` over configurable date range.
- Add write-off report by cost loss.

### Acceptance Criteria

- Pharmacist can resolve an alert directly from the alert row.
- Owner can see potential stock loss from expired items.
- Suggested reorder quantity is based on real movement history.

## BUS-UI-10 - Owner Operations Dashboard

- Status: PARTIAL
- Priority: P1
- Primary roles: Clinic owner

### Pain Point Solved

Owners need answers, not just charts: where money comes from, where patients wait, which doctors are overloaded, which services convert, and where stock loss happens.

### Description

Expand analytics into a role-specific owner dashboard with operational KPIs.

### FE Scope

- Add `/dashboard/analytics/operations` or enhance current analytics page.
- KPI groups:
  - revenue: today, month, unpaid, online vs counter
  - patient flow: bookings, check-ins, no-shows, completion rate
  - queue: average wait, max wait, average consultation duration
  - doctor performance: visits, revenue, no-show rate, average duration
  - inventory: low stock count, expired stock value, top consumed medicines
  - funnel: landing lead -> booking -> check-in -> paid visit
- Add date range filters and export CSV.

### BE/DB Scope

- Add analytics endpoints backed by real tables:
  - queue metrics from `queue_events`
  - revenue from `bills/payments/payment_intents`
  - inventory loss from `stock_movements`
  - conversion from `leads/appointments/check_in_time/payments`
- Ensure queries are indexed and paginated where needed.

### Acceptance Criteria

- Owner can identify the busiest doctor and longest wait period for a selected date range.
- Owner can see unpaid amount and no-show count.
- Export produces the same numbers shown on screen.

## BUS-UI-11 - Role-Based Navigation and Action Gating

- Status: PARTIAL
- Priority: P1
- Primary roles: All staff

### Pain Point Solved

Users should see only the actions relevant to their job. Hidden-but-callable frontend buttons create confusion; backend-only permission errors interrupt work.

### Description

Make role-based access consistent across sidebar, pages, buttons, and backend guards.

### FE Scope

- Define a route/action permission map.
- Sidebar should only show relevant modules:
  - doctor: consultation, patients, records, schedule
  - receptionist: check-in, appointments, billing, patients
  - pharmacist: pharmacy, inventory
  - owner/admin: analytics, settings, audit, all modules
- Hide or disable actions the user cannot perform.
- Show helpful fallback: "Bạn không có quyền thực hiện thao tác này" with owner/admin contact if needed.

### BE/DB Scope

- Document canonical RBAC matrix.
- Align FastAPI dependency usage with matrix.
- Add permission tests for:
  - stock adjustment
  - payment collection
  - user management
  - audit log access
  - medical record create/update

### Acceptance Criteria

- A user never sees primary actions that the backend will definitely reject.
- Direct API calls are still protected.
- RBAC rules are documented in one place.

## BUS-UI-12 - Communication and Reminders

- Status: TODO
- Priority: P1
- Primary roles: Receptionist, Clinic owner, Patient

### Pain Point Solved

Patients forget appointments and call reception for basic status. The clinic already has notification settings, but reminders and templates should become real workflow tools.

### Description

Add appointment confirmation/reminder messaging through configured channels such as SMS, Zalo, or email.

### FE Scope

- In appointment detail and reception command center:
  - send confirmation
  - send reminder
  - resend booking info
  - view message status
- In settings notifications:
  - template preview
  - variables list
  - test send

### BE/DB Scope

- Add `notification_logs` table:
  - recipient
  - channel
  - template
  - status
  - provider_response
  - appointment_id
  - sent_by
  - sent_at
- Add reminder job/manual trigger endpoints.
- Use `notification_config` for provider credentials and templates.

### Acceptance Criteria

- Reception can send a reminder from appointment detail.
- Owner can audit whether reminders were sent.
- Failed sends are visible and retryable.

## BUS-UI-13 - Service Catalog to Billing Integration

- Status: PARTIAL
- Priority: P1
- Primary roles: Receptionist, Clinic owner

### Pain Point Solved

Free-text bill items make revenue reports inconsistent. Receptionists need fast billing by selecting known services.

### Description

Make `services` the primary source for billable service lines while preserving manual lines for edge cases.

### FE Scope

- In bill create/edit:
  - searchable service picker
  - auto-fill price
  - quantity and discount controls
  - manual line option with reason
- In settings services:
  - active/inactive
  - default price
  - category
  - optional doctor/specialty mapping

### BE/DB Scope

- Add optional `service_id` to `bill_items`.
- Snapshot service name and price onto `bill_items` to preserve historical invoices.
- Add revenue by service endpoint.
- Convert money fields to `Numeric(12,2)` as part of billing hardening.

### Acceptance Criteria

- New bill lines can be created from service catalog.
- Historical bills remain stable after service price changes.
- Owner can view revenue by service.

## BUS-UI-14 - Patient Self-Service Status Page

- Status: PARTIAL
- Priority: P2
- Primary roles: Patient, Receptionist

### Pain Point Solved

Patients call reception to ask appointment details, payment status, and queue position. A public status page can reduce calls.

### Description

Extend public appointment lookup into a useful self-service page with limited non-PHI information.

### FE Scope

- Public route: `/booking/status?code=APT-xxxx` or extend `/booking/success`.
- Show:
  - appointment date/time
  - doctor
  - queue number
  - payment status
  - basic queue status: waiting/in progress/completed/no-show
  - clinic address/hotline
- Do not show diagnosis, full history, documents, or sensitive PHI.

### BE/DB Scope

- Extend `GET /public/appointments/{appointment_id}` response with safe status fields.
- Add rate limiting and avoid phone/email leakage.
- Optional: require last 4 digits of phone for lookup.

### Acceptance Criteria

- A patient can refresh and see appointment/payment status.
- Public response does not expose sensitive medical data.
- Reception can share a status link.

## BUS-UI-15 - Clinical Templates and Favorite Orders

- Status: TODO
- Priority: P2
- Primary roles: Doctor

### Pain Point Solved

Doctors repeatedly type common diagnosis, instructions, and prescriptions. Templates reduce visit time and improve consistency.

### Description

Allow doctors to create and reuse templates for common complaints and prescriptions.

### FE Scope

- In consultation:
  - template picker by diagnosis/specialty
  - favorite prescriptions
  - quick insert into diagnosis, treatment plan, prescription lines
- In doctor settings:
  - manage personal templates
  - optionally clinic-wide templates managed by admin/owner

### BE/DB Scope

- Add tables:
  - `clinical_templates`
  - `clinical_template_lines`
- Fields:
  - owner doctor or clinic-wide flag
  - diagnosis text or ICD-10 code
  - treatment plan
  - prescription line defaults
  - active flag
- Endpoints:
  - `GET /clinical-templates`
  - `POST /clinical-templates`
  - `PUT /clinical-templates/{id}`
  - `DELETE /clinical-templates/{id}`

### Acceptance Criteria

- A doctor can save a common prescription as a favorite.
- A doctor can apply a template during consultation and still edit before saving.
- Templates do not bypass stock checks or prescription validation.

## Suggested Implementation Order

1. BUS-UI-01 Reliable Scheduling Engine.
2. BUS-UI-03 Explicit Queue Lifecycle and Wait-Time Tracking.
3. BUS-UI-04 Structured Prescription and Dispensing Flow.
4. BUS-UI-05 Consultation to Bill One-Click Handoff.
5. BUS-UI-06 Payment Reconciliation.
6. BUS-UI-02 Reception Today Command Center.
7. BUS-UI-08 Pharmacy Workbench.
8. BUS-UI-10 Owner Operations Dashboard.

Reasoning: first protect data correctness, then connect clinical and financial handoffs, then build higher-level workbenches on top of reliable events and structured data.

