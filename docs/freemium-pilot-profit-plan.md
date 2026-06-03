# KimThanh Clinic - Freemium Pilot and Profit Optimization Plan

Purpose: define a practical launch policy for the first customer clinics and list the platform-owner functions needed to maximize conversion, retention, and profit.

Policy:

- The first 10 real clinics get 2 months free.
- Clinic number 11 onward gets 14 days free trial.
- After trial/free period, clinics must convert to a paid plan or move into grace/read-only/suspended state.

Related docs:

- `docs/monetization-plan.md`
- `docs/kimthanh-owner-management.md`
- `docs/business-ui-integration.md`

## 1. Business Goal

The first 10 clinics are not only "free users"; they are pilot partners.

The 2-month free period should buy:

- Product feedback from real clinics.
- Case studies and testimonials.
- Workflow proof that the system replaces Excel/paper.
- Usage data for pricing and plan limits.
- Referrals to the next clinics.
- Video/demo material using real outcomes.

The 14-day trial after clinic number 10 should create urgency and keep support cost under control.

## 2. Offer Policy

| Segment | Eligibility | Free period | Recommended plan during trial | Conversion target |
|---|---|---:|---|---|
| Founder Pilot | First 10 real clinics | 2 months | Pro | 60-80% convert |
| Standard Trial | Clinic number 11 onward | 14 days | Pro or Standard | 20-40% convert initially |
| Demo Clinic | Sales/demo only | Unlimited/internal | Demo | Not counted as customer |
| Internal Clinic | KimThanh own clinic | Unlimited/internal | Internal | Not counted as customer |

Rules:

- "First 10" should count only real clinic customers, not demo/internal clinics.
- The 2-month free offer should have a clear start and end date.
- After free period, the clinic should receive payment reminders before access is restricted.
- Pilot clinics should sign a simple agreement: free use in exchange for feedback and permission to request testimonial/case study.
- Avoid "free forever" for early clinics. If a discount is needed, use a fixed early-bird discount after the 2 free months.

Recommended early-bird policy:

- First 10 clinics: 2 months free, then 30% lifetime discount if they convert within 7 days after trial end.
- Clinics 11 onward: 14-day trial, then normal price.
- Annual prepay: pay 10 months, get 12 months access.

## 3. Lifecycle States

```mermaid
stateDiagram-v2
  [*] --> demo
  demo --> trial: convert demo to real clinic
  [*] --> pilot_free: first 10 real clinics
  [*] --> trial: clinic #11 onward
  pilot_free --> due_soon: 14/7/3 days before end
  trial --> due_soon: 7/3/1 days before end
  due_soon --> active_paid: payment confirmed
  due_soon --> grace: no payment by end date
  grace --> active_paid: payment confirmed
  grace --> read_only: grace expired
  read_only --> active_paid: payment confirmed
  read_only --> suspended: owner action or long overdue
  active_paid --> due_soon: next billing cycle approaching
  active_paid --> cancelled: customer cancels
```

Recommended grace policy:

- Pilot free: 7-day grace after 2 months.
- Standard trial: 3-day grace after 14 days.
- Paid subscription: 7-day grace after due date.
- Read-only mode after grace: clinic can view/export data and pay, but cannot create new appointments/records/bills.
- Hard suspension only after explicit owner action or long overdue.

## 4. Required Subscription Logic

### 4.1 Trial Type

Add a first-class trial/free-period type.

Suggested enum:

- `internal`
- `demo`
- `founder_pilot_2_months`
- `standard_14_days`
- `paid`
- `manual_free`

### 4.2 Clinic Sequence Number

The system needs a reliable way to decide whether a new clinic is within the first 10.

Suggested fields on `clinics`:

- `customer_sequence_no`: nullable integer, assigned only to real customer clinics.
- `is_real_customer`: boolean.
- `source`: demo, referral, direct_sales, inbound, internal.
- `created_by_platform_user_id`.

Rules:

- Demo clinics do not get `customer_sequence_no`.
- Internal clinics do not get `customer_sequence_no`.
- Deleted/cancelled clinics should not free up the first-10 slot after assignment.
- Manual override allowed only for `kimthanh_owner`, with audit log.

### 4.3 Subscription Fields

Suggested fields on `subscriptions`:

- `clinic_id`
- `plan_id`
- `trial_type`
- `status`: trial, active, due_soon, past_due, grace, read_only, suspended, cancelled
- `billing_cycle`: monthly, quarterly, yearly, internal
- `trial_started_at`
- `trial_ends_at`
- `current_period_start`
- `current_period_end`
- `next_due_date`
- `grace_ends_at`
- `discount_percent`
- `discount_reason`
- `converted_at`
- `cancelled_at`

### 4.4 Decision Function

Implement one backend function, for example:

```text
assign_launch_offer(clinic):
  if clinic.type in ["demo", "internal"]:
    return internal/demo policy

  sequence_no = next real customer sequence number
  clinic.customer_sequence_no = sequence_no

  if sequence_no <= 10:
    trial_type = founder_pilot_2_months
    trial_ends_at = today + 2 months
    discount_percent_after_trial = 30
  else:
    trial_type = standard_14_days
    trial_ends_at = today + 14 days
    discount_percent_after_trial = 0
```

Acceptance criteria:

- Clinic #1-#10 automatically receive 2 months free.
- Clinic #11 receives 14 days free.
- Demo/internal clinics do not consume a founder pilot slot.
- Manual override requires reason and audit log.

## 5. Billing Reminder Schedule

### Founder Pilot Clinics

| Timing | Message goal | Suggested channel |
|---|---|---|
| Day 1 | Welcome, onboarding checklist, what success looks like | Email/Zalo |
| Day 7 | Ask for setup feedback, ensure first appointments created | Zalo/call |
| Day 30 | Midpoint review, collect pain points | Call |
| 14 days before end | Remind free period ending, show usage/value | Email/Zalo |
| 7 days before end | Offer conversion and early-bird discount | Zalo/call |
| 3 days before end | Payment reminder, invoice link | Zalo |
| End date | Move to grace if unpaid | In-app + Zalo |
| Grace end | Move to read-only if unpaid | In-app + call |

### Standard Trial Clinics

| Timing | Message goal |
|---|---|
| Day 0 | Welcome and setup checklist |
| Day 2 | Prompt first real appointment |
| Day 7 | Show usage summary and ask for objections |
| Day 11 | Trial ending soon |
| Day 13 | Payment reminder |
| Day 14 | Trial ended, start grace |
| Grace end | Read-only unless paid |

## 6. `kimthanh_owner` Dashboard Requirements

The owner dashboard should make the launch policy visible.

KPIs:

- Real customer clinics count.
- Founder pilot slots used: `X/10`.
- Founder pilot clinics still free.
- Founder pilot clinics converted.
- Trial clinics active.
- Trials ending in 7 days.
- Past-due clinics.
- Current MRR.
- Expected MRR if all active trials convert.
- Conversion rate by cohort.
- Support time per clinic.

Tables:

- Founder pilot cohort.
- Standard trial cohort.
- Due soon.
- Past due.
- High usage but unpaid.
- Low usage trial clinics at churn risk.

Actions:

- Create clinic.
- Override trial type.
- Extend trial.
- Create/send invoice.
- Mark paid.
- Apply discount.
- Send reminder.
- Schedule follow-up.
- Add sales/support note.
- Convert demo to real clinic.

## 7. Profit Optimization Functions

As platform owner, I would want these functions to maximize profit and reduce waste.

### 7.1 Conversion Funnel Tracking

Track:

- Lead created.
- Demo scheduled.
- Demo completed.
- Trial started.
- First clinic config completed.
- First doctor added.
- First appointment created.
- First patient checked in.
- First bill/payment created.
- Trial converted to paid.

Why:

- Tells exactly where clinics drop off.
- Prevents guessing during sales.
- Helps prioritize onboarding improvements.

### 7.2 Onboarding Health Score

Create a score from 0-100 per trial clinic.

Signals:

- Clinic profile configured.
- Logo/branding uploaded.
- At least one doctor created.
- At least one service configured.
- Booking page opened.
- At least one appointment created.
- Staff logged in.
- Check-in used.
- Billing used.
- Last active date.

Owner action:

- If health score is low by day 3, contact immediately.
- If health score is high, push payment/annual plan earlier.

### 7.3 Value Realization Meter

Show a clinic how much value KimThanh created during trial.

Examples:

- `128 appointments managed`
- `43 online bookings`
- `31 queue tickets printed`
- `18 hours estimated saved`
- `12 unpaid appointments identified`
- `5 low-stock warnings caught`

Why:

- Makes conversion conversation easier.
- Price becomes small compared to demonstrated value.

### 7.4 Upgrade and Add-On Suggestions

Detect upsell opportunities:

- Near doctor/user limit -> suggest higher plan.
- Many SMS reminders manually sent -> sell SMS/Zalo add-on.
- Multiple queue displays opened -> charge per additional display.
- High appointment volume -> suggest Pro/Business.
- Many documents uploaded -> sell storage/backup add-on.
- High no-show rate -> sell reminders package.

Owner view:

- "Recommended upsells this week."
- Potential monthly revenue if accepted.

### 7.5 Annual Prepay Push

Annual prepay improves cashflow.

Owner functions:

- Show clinics with high usage and good payment history.
- Offer annual invoice with 2 months free.
- Track annual offer status: not_sent, sent, negotiating, accepted, rejected.
- Auto-generate annual invoice.

### 7.6 Churn Risk Alerts

Signals:

- No login for 5-7 days during trial.
- No appointment created by day 3.
- No check-in usage by day 7.
- Owner/admin never completed setup.
- Payment reminder ignored.
- Repeated API errors.
- Support ticket unresolved.

Owner actions:

- Call clinic.
- Extend trial only if there is clear usage intent.
- Offer onboarding session.
- Move bad-fit clinics out of high-touch support.

### 7.7 Customer Segmentation

Segment clinics by business potential:

- High volume: many appointments, likely Pro/Business.
- Low volume: should stay Standard or churn naturally.
- Multi-doctor: upsell plan.
- Pharmacy-heavy: sell pharmacy/inventory module.
- Brand-sensitive: sell white-label/custom domain.
- Operationally weak: needs training, may churn.

Why:

- Helps avoid wasting founder time on clinics that cannot pay.

### 7.8 Support Cost Tracking

Track:

- Support tickets per clinic.
- Support minutes.
- Number of custom requests.
- Revenue per clinic.

Metric:

- `support_cost_ratio = estimated_support_cost / monthly_revenue`

Rule:

- If a low-paying clinic consumes too much support, move them to paid support, self-serve docs, or churn them intentionally.

### 7.9 Referral Program

First 10 clinics are ideal referral sources.

Offer:

- Refer another paying clinic -> both get 1 free month.
- Or 10% commission for 3 months.

Owner functions:

- Track referral source.
- Generate referral code per clinic.
- Attribute new clinic signup.
- Apply referral credit.

### 7.10 Pricing Experiment Tracker

Because the product is new, track pricing experiments.

Examples:

- Standard 299k vs 499k.
- Pro 990k vs 1.5tr.
- Annual discount 2 months vs 20%.
- Free trial 14 days vs 30 days for specific segments.

Owner functions:

- Assign clinic to pricing cohort.
- Track conversion and churn by cohort.
- Keep notes on objections.

## 8. Technical Tasks

### TRIAL-01 - Launch Offer Assignment

- Priority: P0
- Status: TODO

FE:

- In `/owner/clinics/new`, show calculated offer before submit:
  - founder pilot slot if sequence <= 10
  - 14-day trial otherwise
- Allow owner override with required reason.

BE/DB:

- Add `customer_sequence_no`, `is_real_customer`, `trial_type`.
- Implement atomic sequence assignment to avoid race conditions.
- Audit manual overrides.

Acceptance criteria:

- First 10 real clinics get 2-month free.
- Clinic #11 gets 14-day trial.
- Demo/internal clinics do not consume slots.

### TRIAL-02 - Trial and Subscription State Machine

- Priority: P0
- Status: TODO

FE:

- Show state labels consistently in owner screens and clinic admin banner.

BE/DB:

- Implement status transition job:
  - trial -> due_soon
  - due_soon -> grace
  - grace -> read_only
  - read_only -> active_paid after payment
- Store status timestamps.

Acceptance criteria:

- State changes happen without manual spreadsheet tracking.
- Clinic access behavior matches subscription state.

### TRIAL-03 - Reminder and Follow-Up System

- Priority: P0
- Status: TODO

FE:

- Owner can send reminder, copy message, snooze alert, schedule follow-up.

BE/DB:

- Add `billing_reminder_logs`.
- Add generated reminder queue or daily reminder job.
- Add templates by trial type.

Acceptance criteria:

- Due-soon and past-due clinics appear in alert list.
- Reminder history is visible.

### TRIAL-04 - Conversion Funnel and Onboarding Health Score

- Priority: P1
- Status: TODO

FE:

- Show funnel stage and health score in clinic list/detail.

BE/DB:

- Add `onboarding_events` or derive from usage/business tables.
- Add `clinic_health_score` calculation endpoint.

Acceptance criteria:

- Owner can see which trial clinics need intervention.
- Score updates as clinic uses core workflows.

### TRIAL-05 - Value Realization Report

- Priority: P1
- Status: TODO

FE:

- Generate a "trial value summary" for owner and clinic admin.

BE/DB:

- Aggregate usage into value metrics.
- Add endpoint `GET /owner/clinics/{id}/value-report`.

Acceptance criteria:

- Owner can use report during conversion call.
- Report includes usage and estimated value created.

### TRIAL-06 - Profit and Unit Economics Dashboard

- Priority: P1
- Status: TODO

FE:

- Owner dashboard section:
  - MRR
  - expected MRR
  - trial conversion
  - churn risk
  - support cost ratio
  - add-on revenue

BE/DB:

- Store support time/cost.
- Store payment and subscription revenue.
- Store add-on usage.

Acceptance criteria:

- Owner can identify profitable and unprofitable clinics.
- Owner can prioritize high-value follow-ups.

### TRIAL-07 - Discount and Coupon Control

- Priority: P2
- Status: TODO

FE:

- Apply discount with reason and expiry.
- Show discount impact on MRR.

BE/DB:

- Add discount fields or coupon table.
- Audit all discounts.

Acceptance criteria:

- Discounts cannot be invisible or undocumented.
- Early-bird discount is automatically applied only to eligible converted founder-pilot clinics.

## 9. Suggested Implementation Order

1. TRIAL-01 - Launch offer assignment.
2. TRIAL-02 - Trial/subscription state machine.
3. TRIAL-03 - Reminder and follow-up system.
4. OWNER dashboard updates for founder pilot slots and due-soon clinics.
5. TRIAL-04 - Onboarding health score.
6. TRIAL-05 - Value realization report.
7. TRIAL-06 - Profit dashboard.
8. TRIAL-07 - Discount/coupon control.

## 10. Owner Operating Rules

Rules I would follow as KimThanh platform owner:

1. Do not extend free usage casually. Extend only if the clinic has real usage and a clear conversion blocker.
2. For the first 10 clinics, ask for feedback weekly and request testimonial before the free period ends.
3. Push annual payment only after the clinic has used the app enough to see value.
4. Track support cost from day one. A clinic that cannot pay but consumes high support is not a good customer.
5. Do not build custom features for one clinic unless it becomes a paid add-on or Enterprise deal.
6. Use trial health score to prioritize founder time.
7. Convert high-usage clinics before trial end if possible.
8. Let low-fit clinics churn instead of discounting endlessly.
9. Always separate platform SaaS invoices from clinic patient bills.
10. Every manual payment, discount, trial extension, and suspension must be audited.

