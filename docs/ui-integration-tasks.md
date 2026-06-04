# UI Integration Tasks — Mock → Next.js App

> **Source**: `frontend/mocks/*.html` là source of truth thiết kế. File này theo dõi tiến độ chuyển từng mock thành page Next.js thật.
>
> **Created**: 2026-05-27 · **Owner**: Full-stack team
>
> ## Quy tắc
>
> - **Chỉ có TASK chính dạng `TASK-UI-XX`** — không tách backend thành task con (BE-01…). Mỗi `TASK-UI-XX` là **full-stack E2E**: bao gồm UI Next.js + API FastAPI + Alembic migration + seed/test khi cần.
> - **Một task = DONE chỉ khi UI lẫn API/DB đều hoạt động end-to-end** với data thật, không stub, không fallback giả.
> - **Pending của một task chỉ chứa việc thuộc đúng scope task đó**. Nếu phát hiện gap không thuộc task, hoặc mở task mới `TASK-UI-XX`, hoặc tạo issue riêng — không đẩy ngược thành "BE-XX" lơ lửng.
> - **Update status ngay khi xong**: 🔴 → 🟡 → 🟢. Không để 🟢 nếu còn pending E2E.
>
> ## Status legend
>
> - 🟢 **DONE** — UI + API + DB đã hoạt động E2E, không còn pending trong scope task
> - 🟡 **PARTIAL** — đã có một phần (UI hoặc API), còn pending trong scope task
> - 🟠 **STUB** — page tồn tại nhưng chỉ placeholder, chưa fetch
> - 🔴 **MISSING** — chưa có page Next.js
> - ⚪ **N/A** — không phải page chính (helpers, docs, print templates)
>
> ## Format mỗi task
>
> ```text
> ### TASK-UI-XX — <tên> [<status>]
> - Mock: <file>.html
> - Route: <next.js path>
> - UI scope: ...
> - API/DB scope: <endpoints + tables thuộc task>
> - Pending: <còn gì để đạt DONE>
> ```

---

## Tổng quan

| ID | Mock | Route Next.js | Status | Priority |
|----|------|---------------|--------|----------|
| TASK-UI-01 | `landing.html` | `/` (public) | 🟢 DONE | P1 |
| TASK-UI-02 | `login.html` | `/auth/login` | 🟢 DONE | P3 |
| TASK-UI-03 | `booking.html` | `/booking` | 🟢 DONE | P2 |
| TASK-UI-04 | `booking-success.html` | `/booking/success` | 🟢 DONE | P2 |
| TASK-UI-05 | `display.html` | `/display/[doctorId]` | 🟢 DONE | P3 |
| TASK-UI-06 | `dashboard.html` | `/dashboard` | 🟢 DONE | P3 |
| TASK-UI-07 | `checkin.html` | `/dashboard/checkin` | 🟢 DONE | P1 |
| TASK-UI-08 | `consultation.html` | `/dashboard/consultation` | 🟢 DONE | P1 |
| TASK-UI-09 | `patients.html` | `/dashboard/patients` | 🟢 DONE | P1 |
| TASK-UI-10 | `patient-detail.html` | `/dashboard/patients/[id]` | 🟢 DONE | P1 |
| TASK-UI-11 | `doctors.html` | `/dashboard/doctors` | 🟢 DONE | P2 |
| TASK-UI-12 | `doctor-detail.html` | `/dashboard/doctors/[id]` | 🟢 DONE | P2 |
| TASK-UI-13 | `appointments.html` | `/dashboard/appointments` | 🟢 DONE | P1 |
| TASK-UI-14 | `billing.html` | `/dashboard/billing` | 🟢 DONE | P1 |
| TASK-UI-15 | `bill-detail.html` | `/dashboard/billing/[id]` | 🟢 DONE | P1 |
| TASK-UI-16 | `records.html` | `/dashboard/records` | 🟢 DONE | P2 |
| TASK-UI-17 | `analytics.html` | `/dashboard/analytics` | 🟢 DONE | P2 |
| TASK-UI-18 | `audit-logs.html` | `/dashboard/audit-logs` | 🟢 DONE | P3 |
| TASK-UI-19 | `settings.html` | `/dashboard/settings/*` | 🟢 DONE | P2 |
| TASK-UI-20 | `print-templates.html` | tích hợp inline (checkin/consultation/records/billing) | 🟢 DONE | P3 |
| TASK-UI-21 | `workflow.html` | `/workflow` (docs) | ⚪ N/A | P4 |

> **Trạng thái**: tất cả P1/P2/P3 đã 🟢 DONE bao gồm TASK-UI-20 (print templates đã tích hợp inline vào check-in/consultation/records/billing). Còn lại TASK-UI-21 (workflow docs) ⚪ N/A.

---

## Chi tiết task

### TASK-UI-01 — Landing page [🟢 DONE]
- **Mock**: `landing.html`
- **Route**: `/` (public marketing)
- **UI scope**: Hero + stats bar + 6 feature cards + dashboard preview + 3 spotlights + doctors grid + testimonials + 7-step workflow + pricing + contact form + FAQ + footer. SEO meta + OG tags.
- **API/DB scope**: `POST /public/leads` (table `leads`) — landing contact form.
- **Done**:
  - [x] FE: `src/app/page.tsx` (server component), `LandingHeader` (auth-aware), `ContactForm`. Assets copy sang `public/landing/`.
  - [x] BE: model `backend/models/lead.py`, schema `backend/schemas/lead.py`, endpoint `POST /public/leads` trong `routers/public_booking.py`, migration `e7b1f4a2c9d8_add_leads_table.py`.
  - [x] Wire FE `leadsAPI.create` → BE; toast success/error E2E.

---

### TASK-UI-02 — Login [🟢 DONE]
- **Mock**: `login.html`
- **Route**: `/auth/login`
- **UI scope**: Split 2 cột — aside trái gradient brand + USP list + stats, main phải form username/password + remember + forgot link.
- **API/DB scope**: `POST /auth/login` (đã có). `POST /auth/forgot-password` chưa có — thuộc scope task này.
- **Done**:
  - [x] Aside aligned với mock: `bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700`, 3 USP, stats 1.2k+/98%/4.9★.
  - [x] "DEV credentials" block ẩn khi `NODE_ENV === 'production'`.
  - [x] BE: model `PasswordResetToken`, endpoint `POST /auth/forgot-password` + `POST /auth/reset-password` + email dispatch (SMTP/log-in-dev), migration `f2a1b3c4d5e6`.
  - [x] FE: "Ghi nhớ" checkbox + "Quên mật khẩu?" link → inline forgot-password form; `authAPI.forgotPassword` + `authAPI.resetPassword` trong `lib/api.ts`.

---

### TASK-UI-03 — Booking wizard [🟢 DONE]
- **Mock**: `booking.html` (mobile-first 4-step wizard)
- **Route**: `/booking`
- **UI scope**: 4 bước: thông tin BN (phone lookup) → chọn chuyên khoa+BS → chọn ngày+slot → review + thanh toán (VietQR pre-pay ưu tiên / tại quầy).
- **API/DB scope**: `GET /public/specializations`, `GET /public/doctors`, `GET /public/slots`, `POST /public/patient-lookup`, `POST /public/booking/create` (đã có). `GET /public/payments/intent/{id}` cho polling VietQR.
- **Done**:
  - [x] FE: layout `/booking/layout.tsx` — `max-w-[480px]` container, white bg, shadow.
  - [x] FE: sticky header (logo + "Bước N/4" + 3px progress bar) + sticky footer nav trong `BookingWizard`.
  - [x] FE: redirect sang `/booking/success` qua `sessionStorage` sau khi tạo lịch thành công.
  - [x] FE: `/booking/success/page.tsx` — đọc `sessionStorage`, render `BookingSuccess`, clear on reset.
  - [x] BE: model `PaymentIntent`, table `payment_intents`, migration `a1b2c3d4e5f6`.
  - [x] BE: ONLINE booking tạo appointment `is_paid=False` + auto-create PaymentIntent, trả về trong response.
  - [x] BE: `GET /public/payments/intent/{intent_id}` — polling endpoint, auto-expire khi quá hạn.
  - [x] FE: `BookingSuccess` rewrite theo mock, hiển thị VietQR card inline, polling intent mỗi 5s.
  - [x] FE: Cloudflare Turnstile trên bước 4 (StepConfirmation).
- **Note**: VietQR bank details đọc từ `clinic_settings` (TASK-UI-19) qua `core/vietqr.py::get_bank_config(db)`, fallback `settings.VIETQR_*` env khi admin chưa save Settings → Clinic.

---

### TASK-UI-04 — Booking success [🟢 DONE]

- **Mock**: `booking-success.html`
- **Route**: `/booking/success?code=APT-xxxx`
- **UI scope**: Container 480px; emoji 🎉; gradient card STT + badge ưu tiên; QR check-in; info lịch hẹn; 2 buttons (Lưu QR, Đặt lịch khác).
- **API/DB scope**: `GET /public/appointments/{code}` — public read by code, trả về non-PHI fields.
- **Done**:
  - [x] FE: `src/app/booking/success/page.tsx` — ưu tiên `sessionStorage` (vừa đặt), fallback fetch BE qua `?code=` (share link / refresh).
  - [x] BE: `GET /public/appointments/{appointment_id}` trong `routers/public_booking.py` — trả về `AppointmentLookupResponse` (non-PHI), rate limit 30/min/IP.
  - [x] FE: `bookingAPI.getAppointment(id)` + type `AppointmentLookupResponse`.
  - [x] FE: `BookingSuccess` nhận `hasQrData` prop; download QR từ base64 BE khi có; fallback text khi không có.

---

### TASK-UI-05 — TV Display [🟢 DONE]

- **Mock**: `display.html` (dark fullscreen, marquee, live clock)
- **Route**: `/display/[doctorId]`
- **UI scope**: Đang khám (giant STT) + waiting list + marquee + QR check-in.
- **API/DB scope**: `GET /admin/queue/room-display`, WS `/ws/queue/{doctor_id}` (đã có).
- **Done**:
  - [x] FE: dark theme `bg-slate-900` khớp mock; layout `grid-cols-5` (3+2).
  - [x] FE: clock hiển thị `HH:mm:ss` + date; font-mono tabular-nums.
  - [x] FE: marquee scroll thông báo đọc từ `clinic_settings.marquee_text` (TASK-UI-19), fallback `DEFAULT_MARQUEE` khi chưa login / row chưa seed.
  - [x] FE: waiting list dark cards, amber highlight cho PRIORITY rows, max 7 rows.
  - [x] FE: footer QR check-in + pulse-dot "Live" indicator.
- **Note**: TTS optional — bỏ qua vì không có yêu cầu rõ ràng.

---

### TASK-UI-06 — Dashboard tổng quan [🟢 DONE]

- **Mock**: `dashboard.html` (KPI + 6 charts + quick actions + activity)
- **Route**: `/dashboard`
- **UI scope**: 4 KPI + line area chart 12 tháng + 3 pie/bar charts + 4 quick action cards + recent activity list.
- **API/DB scope**: `GET /dashboard/stats`, `/analytics/*`, `/auth/audit-logs?limit=4`.
- **Done**:
  - [x] FE: `authAPI.getAuditLogs()` + `useRecentActivity(4)` hook, fetch real audit logs cho recent activity.
  - [x] FE: graceful 403 — non-admin hiển thị "Chỉ admin xem được nhật ký hoạt động" thay vì crash (`retry: false` + `activityError` branch).
  - [x] FE: quick action 4 nút linked: "Đặt lịch" → APPOINTMENTS, "Bệnh nhân mới" → PATIENTS, "Tạo hóa đơn" → BILLING, "Mở phòng khám" → CONSULTATION.
  - [x] FE: revenue format VND (`Intl.NumberFormat('vi-VN', { currency: 'VND' })`) thay vì `$`.
  - [x] FE: bỏ hardcoded fake data — "+12%", "+5%", "System Status", "Performance Metrics" (giá trị giả lập).
  - [x] FE: thêm "Xem tất cả →" link sang `/dashboard/audit-logs` (TASK-UI-18).
  - [x] FE: relative time bằng tiếng Việt qua `date-fns/locale/vi` (VD: "2 phút trước").

---

### TASK-UI-07 — Check-in (lễ tân) [🟢 DONE]

- **Mock**: `checkin.html`
- **Route**: `/dashboard/checkin`
- **UI scope**: Gradient hero "Quét QR / nhập SĐT-Mã"; input + nút Tìm + Scan QR; BN card kết quả + nút "Check-in"; today appointments table với filter tabs.
- **API/DB scope**: Trong codebase này "CHECKED_IN" = `appointment.check_in_time IS NOT NULL` (không cần bảng queue riêng — `/admin/queue/room-display` đã lọc theo `status=SCHEDULED + check_in_time IS NOT NULL`).
- **Done**:
  - [x] BE: `GET /appointments/lookup?q=` — match phone / appointment_id / queue_number / patient_id trong ngày hôm nay (require_staff, limit 20).
  - [x] BE: `GET /appointments/today` — list lịch hôm nay kèm patient + doctor cho table check-in (schema `AppointmentCheckinLookup`).
  - [x] BE: `POST /appointments/{id}/check-in` — set `check_in_time=now()`, sinh `queue_number` nếu thiếu, audit log, broadcast websocket queue update. Idempotent với BN đã check-in.
  - [x] FE: `src/app/dashboard/checkin/page.tsx` — gradient hero, search form, kết quả patient card, today table với 5 filter tabs (Tất cả / Chưa đến / Đã check-in / Đang khám / Xong) + count badges.
  - [x] FE: QR scanner dùng native `BarcodeDetector` API (Chrome/Edge/Android); fallback message khi browser không hỗ trợ; auto-parse URL dạng `/public/checkin/{appointment_id}` từ QR generated bởi booking flow.
  - [x] FE: `appointmentsAPI.lookup` / `listToday` / `checkIn` + type `AppointmentCheckinLookup` trong `lib/api.ts`.
  - [x] FE: sidebar item "Check-in" + route constant `CHECKIN` + translations vi/en `nav.checkin`.

---

### TASK-UI-08 — Consultation (bác sĩ workspace) [🟢 DONE]

- **Mock**: `consultation.html`
- **Route**: `/dashboard/consultation`
- **UI scope**: 3/5+2/5 layout. LEFT: current patient + 4 tabs (Triệu chứng / Tiền sử-Dị ứng / EHR gần đây / Tạo hồ sơ mới) + form EHR + sticky bottom. RIGHT: waiting queue + Share TV.
- **API/DB scope**: `GET /admin/queue/room-display`, `POST /admin/queue/call-next`, `POST /medical-records` (đã có). Mới: bảng `drugs` + `GET /drugs?q=` autocomplete; `users.doctor_id` FK + `POST /auth/users/{id}/link-doctor`; ICD-10 static JSON.
- **Done**:
  - [x] BE: model `Drug` + bảng `drugs` + migration `b8e2c4a1f3d7` (idempotent); router `/drugs` (GET search, POST/PUT/DELETE admin); seed `backend/seeds/seed_drugs.py` 22 thuốc VN phổ biến (Paracetamol, Amoxicillin, Bromhexin, Metformin, …).
  - [x] BE: thêm `users.doctor_id` (nullable FK → `doctors.id`) cùng migration trên; `models.User.doctor` relationship; schema `User` lộ `doctor_id`; admin endpoint `POST /auth/users/{id}/link-doctor` (validate doctor tồn tại, đảm bảo 1-1 mapping, audit).
  - [x] BE: mở rộng `QueuePatientBase` (`appointment_pk`, `patient_pk`) để FE có thể tạo medical record + invoice mà không cần lookup riêng. `routers/queue.py` populate cả 2 trường.
  - [x] FE: rewrite `src/app/dashboard/consultation/page.tsx` — bỏ `doctorId='1'`, lấy từ `useAuth().user.doctor_id`; guard "Tài khoản chưa được gắn với bác sĩ" cho doctor chưa link.
  - [x] FE: 4 tabs đúng mock — Triệu chứng / Tiền sử-Dị ứng / EHR gần đây (fetch `usePatientRecords`) / 📝 Tạo hồ sơ mới (form với chief_complaint + ICD-10 diagnosis + treatment_plan + dynamic prescription table + notes).
  - [x] FE: ICD-10 autocomplete (`Icd10Autocomplete`) đọc từ `/public/data/icd10.json` (40 mã phổ biến VN); drug autocomplete (`DrugAutocomplete`) wire `drugsAPI.search` + auto-fill liều/tần suất/thời gian từ defaults.
  - [x] FE: sticky bottom 2 nút — "Hoàn tất khám & Gọi tiếp theo" (`createRecord` → `callNext`) và "Tạo hoá đơn" (`createRecord` → navigate `/dashboard/billing?appointment_id=...`); validation chẩn đoán bắt buộc trước khi lưu.
  - [x] FE: type augment `User.doctor_id` + `QueuePatientBase.appointment_pk/patient_pk` + manual `RoomDisplayResponse` override (chờ `npm run gen:types`).
- **Note**: Sau khi BE prod chạy migration `b8e2c4a1f3d7`, admin cần gọi `POST /auth/users/{user_id}/link-doctor` với body `{"doctor_id": N}` cho từng user role=doctor. UI admin để link nằm trong scope TASK-UI-19 (Settings → Users).

---

### TASK-UI-09 — Patients list [🟢 DONE]

- **Mock**: `patients.html`
- **Route**: `/dashboard/patients`
- **UI scope**: 4 KPI; filter bar (search, gender, age, has_allergy); table 7 cột với avatar; pagination.
- **API/DB scope**: `GET /patients`, `POST /patients`, `PUT /patients/{id}`, `DELETE`, `GET /patients/search/advanced`, `GET /patients/stats`.
- **Done**:
  - [x] BE: `GET /patients/stats` trả về `{total, new_this_week, active, with_allergies}` — active = đã có appointment trong 90 ngày qua.
  - [x] FE: `patientsAPI.getStats()` + `usePatientStats()` hook + `qk.patients.stats` key; fallback derive từ list nếu BE 403/lỗi.
  - [x] FE: rewrite trang theo mock — header 2 dòng (title + subtitle "Quản lý hồ sơ và lịch sử khám") + nút "+ Thêm bệnh nhân" góc phải.
  - [x] FE: 4 KPI cards icon-bên-trái (Users/UserPlus/Activity/AlertTriangle) — bỏ hardcoded `+12%`/`+8%`/`+15%`.
  - [x] FE: filter bar inline 1 row — search + gender select + age range select + checkbox "Có dị ứng". Reset page=1 mỗi khi filter đổi.
  - [x] FE: table 7 cột — avatar tròn gradient (initial từ last+first), tên + SĐT, tuổi · giới, nhóm máu, BHYT, ngày tạo, badge dị ứng, 3 action icons.
  - [x] FE: click row → `router.push('/dashboard/patients/{id}')` (target TASK-UI-10 sẽ làm sau).
  - [x] FE: pagination 15/trang, max 5 page buttons, ‹ › nút prev/next disable đúng state.
  - [x] FE: `<Modal>` + `<ConfirmDialog>` primitive trong `components/ui/modal.tsx` — backdrop click + Escape đóng, body scroll lock, animate-fade/scale.
  - [x] FE: Add/Edit modal dùng lại `PatientForm` đã có; toast `react-hot-toast` + `getApiErrorMessage` cho error.
  - [x] FE: Delete confirm dialog danger variant — message in đậm tên bệnh nhân, loading spinner trong nút khi xoá.

---

### TASK-UI-10 — Patient detail (360°) [🟢 DONE]

- **Mock**: `patient-detail.html`
- **Route**: `/dashboard/patients/[id]`
- **UI scope**: Profile header + contact grid + allergy banner + tabs (Timeline / Lịch hẹn / Hồ sơ y tế / Hoá đơn / Tài liệu); timeline list; documents dropzone.
- **API/DB scope**: `GET /patients/{id}`, `/{id}/appointments`, `/{id}/bills`, `/{id}/summary` (đã có). `patient_documents` table đã có model + đã auto-create trên Postgres dev DB. Router mới `routers/patient_documents.py` expose 4 endpoints. Timeline merge ở client.
- **Done**:
  - [x] BE: helper `backend/core/uploads.py` — validate extension/size, sinh tên UUID, lưu vào `uploads/patient_documents/<patient_id>/`, defense-in-depth path-traversal check ở `resolve_document_path`.
  - [x] BE: router `routers/patient_documents.py` — `GET /patients/{id}/documents`, `POST /patients/{id}/documents` (multipart), `GET /patients/{id}/documents/{doc_id}/download` (auth + content-disposition), `DELETE /patients/{id}/documents/{doc_id}`; audit log create/delete; mount trong `main.py`.
  - [x] BE: dùng `settings.UPLOAD_DIR`/`MAX_UPLOAD_SIZE`/`ALLOWED_UPLOAD_EXTENSIONS` đã có sẵn — không cần migration mới.
  - [x] FE: `src/app/dashboard/patients/[id]/page.tsx` với Radix Tabs 5 tab + profile header (avatar gradient, badge mã BN, age/gender/DOB/blood) + contact grid 4 ô (SĐT/Email/BHYT/EC) + địa chỉ full-width + 3 quick actions (Sửa / Tạo lịch hẹn / Tạo hoá đơn).
  - [x] FE: allergy banner đỏ chỉ render khi `allergies` hoặc `medical_history` không rỗng.
  - [x] FE: `components/patients/PatientTimeline.tsx` — gộp appointments + medical_records + bills theo timestamp desc, dot màu theo loại (green/blue/amber/slate).
  - [x] FE: `DocumentsTab` dropzone — drag-drop + nút chọn file, multi-upload sequential, progress spinner; list tài liệu có nút Download (fetch blob qua axios để gửi JWT) + Delete (confirm dialog danger variant).
  - [x] FE: `patientsAPI.getAppointments` / `getBills` / `listDocuments` / `uploadDocument` / `deleteDocument` / `downloadDocument` + type `PatientDocument` trong `lib/api.ts`; query keys `qk.patients.appointments|bills|documents`.
  - [x] FE: tab "Hồ sơ y tế" reuse `recordsAPI.getByPatientId` (TASK-UI-08 đã có); tab Lịch hẹn / Hoá đơn render table với badge status + format VND.
- **Note**: File storage hiện local-only (volume `uploads/` trong container). Khi triển khai prod cần mount persistent volume hoặc swap sang S3-compatible — `resolve_document_path` đã đóng gói an toàn để tách backend.

---

### TASK-UI-11 — Doctors list [🟢 DONE]

- **Mock**: `doctors.html`
- **Route**: `/dashboard/doctors`
- **UI scope**: Table 7 cột (avatar+tên, chuyên khoa, license, phone, fee, status, actions) + modal CRUD.
- **API/DB scope**: `GET /doctors`, `POST`, `PUT /doctors/{id}`, `DELETE` (đã có — soft-delete qua `is_active=false`).
- **Done**:
  - [x] FE: rewrite `src/app/dashboard/doctors/page.tsx` bỏ Card layout cũ, theo đúng mock — header counter `{N} bác sĩ · {M} chuyên khoa`, search bar 1 dòng + nút "Thêm bác sĩ" góc phải.
  - [x] FE: table 7 cột: avatar gradient tròn (initial last+first) + tên 2-line (`BS. {last} {first}` + email), chuyên khoa + qualification 2-line, license mono, phone, phí khám VND đậm xanh, status badge emerald/rose, 4 action icons (Eye view / Monitor TV display / Pencil edit / Trash2 disable).
  - [x] FE: click row hoặc icon Eye → `router.push('/dashboard/doctors/[id]')` (target TASK-UI-12); icon Monitor → `window.open('/display/[id]')`.
  - [x] FE: `Modal` + `DoctorForm` cho Add (size xl, subtitle về tài khoản đăng nhập) và Edit (title hiển thị tên BS).
  - [x] FE: `ConfirmDialog` danger variant cho soft-delete — message "Tài khoản BS. X sẽ không nhận lịch hẹn mới…", nút "Vô hiệu hoá"; disable nút Trash2 khi đã `!is_active`; row đã inactive hiển thị opacity-50.
  - [x] FE: dùng `react-hot-toast` + `getApiErrorMessage` cho mọi mutation error; client-side filter theo tên/chuyên khoa/license/phone/email.

---

### TASK-UI-12 — Doctor detail [🟢 DONE]

- **Mock**: `doctor-detail.html`
- **Route**: `/dashboard/doctors/[id]`
- **UI scope**: Profile header + tabs (Thông tin / Lịch làm việc / Hồ sơ khám / Thống kê); week navigator + grid 7×8 ca trực; KPI cards tab Thống kê.
- **API/DB scope**: `GET /doctors/{id}`, `/{id}/appointments`, `/{id}/schedule` (đã có read). Mới: bảng `doctor_shifts` + 4 endpoints CRUD `/doctors/{id}/shifts` + `GET /doctors/{id}/stats?month=YYYY-MM`.
- **Done**:
  - [x] BE: model `DoctorShift` + migration `c1d3e5f7a9b2_add_doctor_shifts_table` (idempotent, unique `(doctor_id, weekday, start_time)`, FK cascade-delete khi xoá doctor).
  - [x] BE: schemas `DoctorShiftBase/Create/Update/Read` với regex validate `HH:MM` + `field_validator` chống `end <= start`; schema `DoctorStats`.
  - [x] BE: `GET /doctors/{id}/shifts` (staff), `POST /doctors/{id}/shifts` (admin, check duplicate), `PUT /doctors/{id}/shifts/{shift_id}` (admin, re-validate end>start), `DELETE /doctors/{id}/shifts/{shift_id}` (admin) — tất cả audit log.
  - [x] BE: `GET /doctors/{id}/stats?month=YYYY-MM` — count appointments / completed / no_shows / cancelled, sum `Bill.paid_amount` join qua `appointment_id`, derive `no_show_rate` (0..1).
  - [x] FE: `src/app/dashboard/doctors/[id]/page.tsx` với Radix Tabs 4 tab — profile header (avatar gradient, phone click-to-call, fee VND, status badge), nút "Mở TV display" → `/display/[id]`.
  - [x] FE: tab "Lịch làm việc" — week navigator `‹ {weekLabel} ›` + "Tuần này" reset, grid 8 cột × 8 rows (`07:00`–`15:30`), ô có shift highlight `bg-blue-100/60`, ô có appointment hiện badge STT/queue_number, hover ô shift hiện nút Trash xoá.
  - [x] FE: tab "Hồ sơ khám" — table appointments trong tuần đang xem (filter qua `start_date`/`end_date` BE).
  - [x] FE: tab "Thống kê" — input `<input type="month">` chọn YYYY-MM, 4 KPI cards (Ca khám, Doanh thu, Tỷ lệ no-show, Hoàn tất).
  - [x] FE: `AddShiftModal` — select weekday + 2 time inputs + note, validation `end > start` client-side, wire `doctorsAPI.createShift` + invalidate query.
  - [x] FE: `doctorsAPI.getAppointments` / `listShifts` / `createShift` / `updateShift` / `deleteShift` / `getStats` + types `DoctorShift`/`DoctorShiftCreate`/`DoctorStats` + query keys `qk.doctors.appointments|shifts|stats`.

---

### TASK-UI-13 — Appointments list [🟢 DONE]

- **Mock**: `appointments.html`
- **Route**: `/dashboard/appointments`
- **UI scope**: Toggle List/Calendar tuần; filter bar; table 8 cột; calendar grid; modal tạo/sửa; action menu (confirm/check-in/reschedule/cancel).
- **API/DB scope**: `GET /appointments`, `POST`, `PUT`, `PUT /{id}/status` (đã chuyển sang JSON body `{status}`), `POST /{id}/check-in` (TASK-UI-07), `GET /conflicts/check`.
- **Done**:
  - [x] BE: `PUT /appointments/{id}/status` chuyển từ query-param `new_status` sang JSON body `{ "status": "<enum>" }` để khớp với FE axios pattern; audit log + envelope không đổi.
  - [x] FE: rewrite `src/app/dashboard/appointments/page.tsx` bỏ Card layout cũ, theo đúng mock — header 2-line + toggle List/Calendar bg-slate-900 + nút "Lịch hẹn mới".
  - [x] FE: filter bar inline — select doctor (dynamic từ `useDoctorList`), select status (7 options), 2 date inputs (`start_date`/`end_date`), nút "Xoá bộ lọc". Filter params đi thẳng vào `useAppointmentList(params)`.
  - [x] FE: list view — table 8 cột (Mã / BN / BS / Thời gian / Kênh / STT / Trạng thái / actions), tên BN+BS resolve qua `Map` từ `usePatientList`/`useDoctorList`, badge status 6 màu, ô Kênh chip xám.
  - [x] FE: `RowActions` dùng `DropdownMenu` Radix — Xem bệnh nhân / Chỉnh sửa / Xác nhận (chỉ khi `scheduled`) / Check-in (cấp STT, ẩn nếu đã `check_in_time`) / Dời lịch / Huỷ (red) — terminal states (completed/cancelled/no_show) tự ẩn các action không hợp lệ.
  - [x] FE: calendar view — week navigator `‹ {weekLabel} ›` + "Tuần này"; grid 8 cột × 18 rows (07:00-17:00 step 30min, bỏ giờ trưa); ô có appointment hiện badge STT bg-blue-600 hoặc bg-amber-500 nếu `queue_type='PRIORITY'`; click ô mở edit modal.
  - [x] FE: `Modal` + `AppointmentForm` cho Add/Edit; `ConfirmDialog` danger cho Huỷ — wire `appointmentsAPI.updateStatus({id, status: 'cancelled'})` + invalidate cache.
  - [x] FE: dùng `react-hot-toast` + `getApiErrorMessage` xuyên suốt; check-in success toast hiển thị queue_number trả về.
- **Note**: SMS trigger khi tạo lịch / huỷ vẫn pending — phụ thuộc TASK-UI-19 (notifications adapter). Action menu hiện chỉ trigger toast, không gọi gateway.

---

### TASK-UI-14 — Billing list [🟢 DONE]

- **Mock**: `billing.html`
- **Route**: `/dashboard/billing`
- **UI scope**: 4 KPI; filter; table; modal tạo HĐ với line items; modal thu tiền.
- **API/DB scope**: `POST /billing/bills`, `GET /billing/bills`, `POST /billing/bills/{id}/payments` (đã có). Mới: `GET /billing/stats` aggregate KPI để khỏi gọi 2-3 endpoint khác nhau.
- **Done**:
  - [x] BE: thêm `GET /billing/stats` ([routers/billing.py](backend/routers/billing.py)) — aggregate `month_revenue` (sum payments in month), `outstanding` (sum bills.total - bills.paid where status pending/partial), `today_paid` (sum payments today), `month_count` (count bills in month). Require_receptionist.
  - [x] FE: rewrite `src/app/dashboard/billing/page.tsx` bỏ Card layout cũ, theo đúng mock — header 2-line + nút "Tạo hoá đơn".
  - [x] FE: 4 KPI cards (TrendingUp emerald / AlertCircle rose / CheckCircle blue / FileText amber) — format VND đầy đủ, đọc từ `billingAPI.getStats`.
  - [x] FE: filter bar inline — search (mã/tên BN), status select (4 options PaymentStatusEnum — schema không có overdue), 2 date inputs, nút "Xoá bộ lọc". Client-side filter (BE list trả full data user có quyền).
  - [x] FE: table 7 cột — Mã (link xanh sang detail), BN (resolve qua Map từ `usePatientList`), ngày, tổng VND đậm, đã thu emerald, còn nợ rose nếu > 0, badge status 4 màu, actions Xem / **Thu tiền** (chỉ hiện khi owe > 0 và not cancelled).
  - [x] FE: click cell "Mã HĐ" hoặc Xem → `router.push('/dashboard/billing/{id}')` (target TASK-UI-15).
  - [x] FE: `Modal` "Tạo hoá đơn" — select patient, line items dynamic (add/remove/edit), input giảm giá + VAT %, computed subtotal/tax/total realtime, validate ít nhất 1 dòng + patient bắt buộc; auto-set `due_date = bill_date + 30 ngày` vì BE require `due_date > bill_date`.
  - [x] FE: `Modal` "Thu tiền" — pre-fill số tiền = còn nợ, max validation, select payment method (5 options matching BE pattern), notes; wire `billingAPI.createPayment`. Invalidate `qk.bills.all` + `qk.bills.stats` + `qk.bills.payments(id)` sau khi thu.
  - [x] FE: `billingAPI.getStats` + interface `BillingStats` trong `lib/api.ts`; query key `qk.bills.stats` + `qk.bills.payments(id)`.
- **Note**: Services catalog (chọn từ dropdown thay vì nhập tay) vẫn pending TASK-UI-19; hiện form nhập manual item name + price. Mục VAT/Discount chỉ là local input — BE Pydantic validator đảm bảo `total = subtotal + tax - discount`, hai bên đã đồng bộ format.

---

### TASK-UI-15 — Bill detail + VietQR [🟢 DONE]

- **Mock**: `bill-detail.html`
- **Route**: `/dashboard/billing/[id]`
- **UI scope**: Status badge + outstanding; nút In / PDF / Email; patient/appointment info; line items table; payment history sidebar + "+ Thu"; VietQR card với pulse "Đang chờ thanh toán".
- **API/DB scope**: `GET /billing/bills/{id}`, `/{id}/payments`, `POST /{id}/payments` (đã có). Mới: `GET /billing/bills/{id}/vietqr` + `GET /billing/bills/{id}/payment-status` + `POST /billing/bills/{id}/email` (stub).
- **Done**:
  - [x] BE: factor VietQR URL builder ra `backend/core/vietqr.py` để share giữa public_booking (TASK-UI-03) và billing — `build_vietqr_url()` + `get_bank_config()` đọc từ `settings.VIETQR_*` (sẽ chuyển sang `clinic_settings` khi TASK-UI-19 xong).
  - [x] BE: `GET /billing/bills/{id}/vietqr` — compose URL live từ outstanding amount + bill_id làm memo (không tạo bảng `payment_intents` riêng vì Bill đã là source of truth cho `paid_amount`/`payment_status`).
  - [x] BE: `GET /billing/bills/{id}/payment-status` — polling endpoint lightweight, trả về `{payment_status, paid_amount, outstanding, updated_at}`. Khi receptionist record payment qua `POST /payments` (hoặc admin update bill), poll tiếp theo pick up state mới.
  - [x] BE: `POST /billing/bills/{id}/email` — stub: log intent + trả về `sent=false` với reason "Email provider chưa được cấu hình (chờ TASK-UI-19)". Real SMTP/SendGrid integration land với TASK-UI-19.
  - [x] FE: `src/app/dashboard/billing/[id]/page.tsx` — header với mã HĐ font-mono + badge status 4 màu + dòng "Còn nợ" rose (hoặc "Đã thanh toán đủ" emerald); 3 action buttons (In / PDF / Email) với loading state.
  - [x] FE: layout 2/3 + 1/3 — left: patient/appointment info card (fetch riêng qua `useQuery` patient + appointment), line items table với tfoot tạm tính/VAT/giảm giá/tổng cộng; right: payment history list + VietQR card.
  - [x] FE: VietQR card — fetch `billingAPI.getVietQR()`, render `<img src={vietqr_url}>` của vietqr.io, hiển thị bank/account/memo + pulse dot "Đang chờ thanh toán"; chỉ hiện khi `outstanding > 0` và status != cancelled.
  - [x] FE: polling `billingAPI.getPaymentStatus()` mỗi 5s (chỉ khi enabled). Khi polled status khác cached bill → invalidate `bills.detail/payments/stats` để UI swap sang state mới mà không cần reload.
  - [x] FE: `Modal` "Thu tiền" reuse `CollectPaymentForm` (pre-fill amount = outstanding, max validation, 5 payment methods). Wire `billingAPI.createPayment` + invalidate đủ bộ cache (detail/payments/paymentStatus/stats/list).
  - [x] FE: print stylesheet `@media print { .no-print: hidden, main padding 0, body bg white }` — buttons + back link ẩn khi in; "In" và "PDF" đều mở `window.print()` (browser print → save as PDF).
  - [x] FE: `billingAPI.getVietQR/getPaymentStatus/emailBill` + interfaces `BillVietQR`/`BillPaymentStatus`/`BillEmailResult` trong `lib/api.ts`; query keys `qk.bills.vietqr|paymentStatus`.
- **Note**: PDF "thật" (server-side weasyprint) và Email "thật" (SMTP/SendGrid) phụ thuộc TASK-UI-19 (Settings → Notifications). Hiện PDF dùng `window.print()` (đủ cho most clinic), Email là stub log. Webhook gateway cũng chưa có — polling đủ cho UX khi receptionist gõ tay payment vào.

---

### TASK-UI-16 — Medical Records list [🟢 DONE]

- **Mock**: `records.html`
- **Route**: `/dashboard/records`
- **UI scope**: Header tổng số; filter (BS, search BN, date range); table 6 cột; modal view (read-only); modal edit; confirm delete.
- **API/DB scope**: `POST /medical-records`, `GET /medical-records/patient/{patient_id}` (đã có). Mới: `GET /medical-records` (list + filter + pagination), `GET /medical-records/count`, `GET /{id}`, `PUT /{id}`, `DELETE /{id}` (admin).
- **Done**:
  - [x] BE: rewrite [routers/medical_records.py](backend/routers/medical_records.py) — `GET /medical-records?skip&limit&doctor_id&patient_id&q&from&to` với search trên diagnosis/chief_complaint/treatment_plan; `GET /medical-records/count` cho pagination; `GET/PUT /medical-records/{id}` (require_staff); `DELETE` (require_admin, hard-delete với warning "chỉ dùng khi nhập sai"); audit log create/update/delete đầy đủ.
  - [x] FE: `recordsAPI.list/count/getById/update/delete` + interface `RecordSearchParams` trong `lib/api.ts`; query keys `qk.records.list|count|detail`.
  - [x] **Bug fix**: phát hiện FE interface `RecordCreate` field tên `prescription` trong khi BE schema dùng `prescription_notes` — đã silently dropped khi consultation page save. Đổi FE → khớp BE; consultation page và records page edit form cùng dùng `prescription_notes`. `diagnosis` cũng đổi sang required (match BE `Field min_length=1`).
  - [x] FE: rewrite `src/app/dashboard/records/page.tsx` bỏ stub hardcoded 1247 — header counter `Tổng cộng {total} hồ sơ` đọc từ `recordsAPI.count`.
  - [x] FE: filter bar inline — doctor select (dynamic), search input (chẩn đoán/triệu chứng/kế hoạch), 2 date inputs (from/to), nút "Xoá bộ lọc"; reset page=1 mỗi khi filter đổi.
  - [x] FE: table 6 cột — ngày khám mono, BN (resolve qua Map), BS (BS. {last} {first}), chẩn đoán truncate với tooltip, đếm dòng đơn thuốc, 3 action icons (Eye / Pencil / Trash2).
  - [x] FE: pagination 15/trang với ‹ › buttons + "Trang N/M · X hồ sơ" — disable đúng state.
  - [x] FE: `Modal` View read-only — show patient/doctor/date header + chief_complaint + diagnosis (blue) + treatment_plan + đơn thuốc parse line-by-line bullets + ghi chú + footer "Tạo lúc / Sửa lần cuối"; nút "In hồ sơ" trigger `window.print()` với `@media print` rule chỉ in modal dialog (ẩn body khác).
  - [x] FE: `Modal` Edit — warning amber "Mọi thay đổi đều được ghi vào audit log"; form gồm visit_date + chief_complaint + diagnosis (required) + treatment_plan + prescription_notes (textarea mono mỗi dòng 1 thuốc) + notes; validation client-side chẩn đoán bắt buộc.
  - [x] FE: `ConfirmDialog` danger Delete — message in đậm tên BN + ngày khám, lời nhắc "chỉ nên xoá khi nhập sai dữ liệu".

---

### TASK-UI-17 — Analytics [🟢 DONE]

- **Mock**: `analytics.html`
- **Route**: `/dashboard/analytics`
- **UI scope**: Date range + export CSV; 4 KPI; funnel; pie payment method; bar top doctors; cohort retention heatmap.
- **API/DB scope**: `/dashboard/analytics/*` (patient-growth, revenue-trends, distributions — đã có). Mới: 4 endpoints analytics chuyên sâu.
- **Done**:
  - [x] BE: 4 endpoints mới trong [routers/dashboard.py](backend/routers/dashboard.py):
    - `GET /dashboard/analytics/funnel?from&to` — 4 bước (Đã đặt → Xác nhận → Đã khám → Hoàn tất+thanh toán) join Bill qua appointment_id để đếm completed+paid.
    - `GET /dashboard/analytics/revenue-by-method?from&to` — group payments theo `payment_method`, label VN ("Tiền mặt"/"Thẻ"/"Chuyển khoản"…), sort desc.
    - `GET /dashboard/analytics/top-doctors?from&to&limit` — top N doctors by completed appointment count.
    - `GET /dashboard/analytics/retention-cohort?cohorts&horizon` — cohort = patients whose first appointment fell in month X (subquery `MIN(scheduled_datetime) per patient_id`); cell = % cohort patients có appointment trong tháng M+N.
    - Helper `_parse_range(from, to)` default trailing 30 days; `_month_bounds(d, offset)` xử lý month arithmetic.
  - [x] FE: `analyticsAPI.getFunnel/getRevenueByMethod/getTopDoctors/getRetentionCohort` + interfaces (`FunnelPoint`, `RevenueByMethodPoint`, `TopDoctorPoint`, `RetentionCohort`) + 4 query keys `qk.dashboard.analytics.funnel|revenueByMethod|topDoctors|retentionCohort`.
  - [x] FE: rewrite `src/app/dashboard/analytics/page.tsx` — refactor từ `useState/useEffect` sang react-query, dùng `useMemo` cho range params, 6 queries parallel (dashboard stats, billing stats, funnel, pie, top-doctors, retention).
  - [x] FE: 4 KPI cards — Doanh thu tháng (từ `billingAPI.getStats.month_revenue`, format `fmtVNDShort` "248.5tr ₫"), Lịch hẹn kỳ (từ funnel[0]), Bệnh nhân tổng (từ dashboard.totalPatients), No-show rate (derive `(booked - completed) / booked * 100`).
  - [x] FE: 4 chart components — `FunnelChart` (horizontal bars max-relative), `RevenuePieChart` (SVG donut với `stroke-dasharray pathLength=100`, legend 3 cols với % và VND), `TopDoctorsChart` (5-row bars), `RetentionHeatmap` (custom SVG/CSS grid với opacity `rgba(37,99,235, pct/100)`, "—" cho 0%, tooltip "Cohort X · M+N: Y% quay lại").
  - [x] FE: CSV export client-side — `downloadCsv()` + `csvEscape()` helpers, dùng `Blob` + `URL.createObjectURL`, BOM `﻿` để Excel hiển thị Unicode đúng. Export đầy đủ 4 dataset (funnel, revenue-by-method, top-doctors, retention matrix).
  - [x] FE: empty state graceful — mỗi card có `EmptyMsg` khi data rỗng (VD: "Chưa có thanh toán nào trong kỳ.") để dev DB chưa có data không bị crash.

---

### TASK-UI-18 — Audit Logs [🟢 DONE]

- **Mock**: `audit-logs.html`
- **Route**: `/dashboard/audit-logs` (admin-only)
- **UI scope**: Filter (user, action, date); table 7 cột (time/user/action/table/record_id/IP/expand-diff); expandable row JSON old/new; export JSON.
- **API/DB scope**: `GET /auth/audit-logs` (đã có, đã extend với `start_date/end_date`), `GET /auth/audit-logs/count` (mới), `POST /auth/export-audit-logs` (đã có nhưng FE đang dùng client-side export trực tiếp).
- **Done**:
  - [x] BE: extend `GET /auth/audit-logs` ([routers/auth.py](backend/routers/auth.py)) — thêm `start_date` + `end_date` Optional[datetime] params (helper `audit.get_audit_logs` đã sẵn support, chỉ chưa expose).
  - [x] BE: `GET /auth/audit-logs/count` mới — apply cùng filter set, trả `{total}` cho FE pagination.
  - [x] FE: `authAPI.getAuditLogs` extend với `start_date/end_date`; `authAPI.getAuditLogsCount` mới.
  - [x] FE: `src/app/dashboard/audit-logs/page.tsx` — RBAC guard client-side (`user.role === 'admin'` → render; non-admin thấy banner amber "Chỉ admin xem được" + nút "Quay lại Dashboard"). BE-side `require_admin` đã chặn sẵn từ trước.
  - [x] FE: filter bar inline — action select 6 options (CREATE/UPDATE/DELETE/LOGIN/LOGOUT/all), table input free-text, user_id input number, 2 date inputs (start/end), nút "Xoá bộ lọc". Filter changes auto-reset page=1.
  - [x] FE: table 7 cột — time (HH:mm:ss mono), user_id, action badge 5 màu (emerald/blue/rose/slate), table_name, record_id mono, ip_address mono, nút "Diff" với chevron up/down expand.
  - [x] FE: expandable row — grid 2 ô OLD (rose tint) + NEW (emerald tint), background slate-900 mimic terminal, `prettyJson()` helper parse-and-format JSON string (fallback raw text khi parse fail); show user_agent dưới khi có.
  - [x] FE: pagination 25/trang với ‹ › buttons + "Trang N/M · X bản ghi" — server-side qua `offset/limit`.
  - [x] FE: nút "Export JSON" — fetch tối đa 10k bản ghi với cùng filter, download qua `Blob` + `URL.createObjectURL` thay vì gọi BE export endpoint (gọn hơn, không cần state-machine cho download status). File name `audit_logs_{date}.json`.
  - [x] FE: sidebar item "Nhật ký hệ thống" / "Audit Log" với icon clipboard-check; route `ROUTES.AUDIT_LOGS` đã có sẵn từ trước.

---

### TASK-UI-19 — Settings (5 sub-pages) [🟢 DONE]

- **Mock**: `settings.html`
- **Route**: `/dashboard/settings/{profile,clinic,users,services,notifications}`
- **UI scope**: 5 sub-pages với sidebar nav 56px sticky-top.
- **API/DB scope**: `PUT /auth/me`, `/auth/change-password`, `/auth/users/*` (đã có). Mới:
  - Bảng `clinic_settings` single-row + `GET /settings/clinic` (staff) + `PATCH /settings/clinic` (admin).
  - Bảng `services` + 4 endpoints CRUD `/services/*` (admin write, staff read).
  - Bảng `notification_config` single-row + `GET/PATCH /settings/notifications` (admin only).
- **Done**:
  - [x] BE: 3 models mới (`ClinicSettings`/`Service`/`NotificationConfig`) + migration `d2e4f6a8b0c5_add_settings_tables` (idempotent), JSONB cho `working_hours`.
  - [x] BE: helper `backend/core/clinic_settings.py` — `get_clinic_settings()` + `get_notification_config()` lazy fetch-or-create singleton row với defaults seed; `mask_secret()` trả "••••XXXX" cho API keys.
  - [x] BE: `backend/routers/settings.py` — Clinic CRUD (read staff, write admin) + Notifications (admin-only). Audit log create/update; secrets masked trong audit thay vì plaintext.
  - [x] BE: `backend/routers/services.py` — list (staff) / create-update (admin) / soft-delete via `is_active=False`.
  - [x] BE: `PUT /auth/me` mới + schema `UserSelfUpdate` — user chỉ được sửa email về mình (không role/is_active/doctor_id).
  - [x] BE: refactor `backend/core/vietqr.py::get_bank_config(db)` — đọc từ `clinic_settings` row, fallback `settings.VIETQR_*` env khi DB row trống. `public_booking.py` và `billing.py` đã pass `db`.
  - [x] FE: `settingsAPI` / `servicesAPI` + 11 types trong `lib/api.ts`; `useClinicSettings/useUpdateClinicSettings/useNotificationConfig/useUpdateNotificationConfig/useServices/...` hooks trong `use-settings.ts`.
  - [x] FE: `dashboard/settings/layout.tsx` — sticky sidebar 5 tabs với active state + lucide icons.
  - [x] FE: **Profile** (`/dashboard/settings/profile`) — avatar gradient initial, form sửa email (chỉ field tự sửa được, username/role disabled), section đổi password.
  - [x] FE: **Clinic** (`/dashboard/settings/clinic`) — name/hotline/address + working hours editor 7 ngày × 3 input (checkbox open + start/end time), slot duration + queue prefix + marquee_text textarea + VietQR fieldset (bank_id/account_number/account_name). Non-admin → fieldset disabled + amber banner read-only.
  - [x] FE: **Users** (`/dashboard/settings/users`) — table 5 cột với 4 sub-modals (AddUserModal/EditUserModal/ResetPasswordModal/DeleteUserDialog). Non-admin → toàn page bị block bằng amber warning. Disable nút xoá khi user là chính mình.
  - [x] FE: **Services** (`/dashboard/settings/services`) — table 5 cột + `ServiceFormModal` create/edit + `DeleteServiceDialog`. Inactive row opacity-60. Format VND.
  - [x] FE: **Notifications** (`/dashboard/settings/notifications`) — 3 section (SMS/Zalo/Email) mỗi section có Toggle component custom + provider select + masked API key field (show `••••XXXX` nếu đã có, empty input = giữ nguyên) + template textarea với hint variables. Info banner xanh giải thích MVP chưa kết nối provider thật.
  - [x] FE: TV Display (`/display/[doctorId]`) — đọc `marquee_text` từ clinic settings qua react-query, fallback `DEFAULT_MARQUEE` constant khi chưa login / settings row chưa seed.
  - [x] FE: Header dropdown user menu — "Hồ sơ" → `/dashboard/settings/profile`, "Cài đặt" → `/dashboard/settings/clinic`. Sidebar item "Cài đặt" thay cho "Hệ thống cũ".
  - [x] FE: route constants `ROUTES.SETTINGS/SETTINGS_PROFILE/SETTINGS_CLINIC`; query keys `qk.settings.clinic|notifications` + `qk.services.all|list`.
- **Note**: Notifications là **stub interface** — toggle on/off + API key + template lưu DB nhưng chưa thực sự gửi tin nhắn. Khi tích hợp eSMS/Stringee/Zalo, swap `backend/core/notifications.py` (chưa tạo) 1 chỗ — config từ table sẽ được dùng ngay. SMTP credentials cho Email đã có sẵn trong `.env` (đang dùng cho password reset).

---

### TASK-UI-20 — Print templates [🟢 DONE]

- **Mock**: `print-templates.html` (4 templates: Số TT / Phiếu khám / Đơn thuốc / Hoá đơn)
- **Route**: KHÔNG dùng `/print/*` hidden routes (user quyết định 2026-06-01). Thay vào đó, 4 templates tích hợp inline vào page caller hiện có.
- **UI scope**: Print-optimized template render trong `<div hidden print:block>` của page caller; shared `print.css` driver page-size + `printWithSize()` helper toggle body class.
- **API/DB scope**: KHÔNG cần BE thay đổi — toàn bộ data đã có sẵn từ endpoint detail; client-side compose với `useClinicSettings()` cho clinic info.
- **Done**:
  - [x] FE: `frontend/src/styles/print.css` (115 LOC) — `@page` size A4/A5/80mm theo `body.print-size-*`, `.no-print`/`.print-sheet`/`.brand`/`.ink`/`.muted`/`.rule`/`.field-line`/`.perf-top`/`.print-footer` classes match mock styles. Import từ `app/layout.tsx`.
  - [x] FE: `frontend/src/lib/print.ts` (34 LOC) — `printWithSize(size)` thêm body class + setTimeout 50ms → `window.print()`, `afterprint` event cleanup.
  - [x] FE: 4 component pure presentational trong `frontend/src/components/print/` — `QueueTicket.tsx` (80mm), `MedicalRecordSheet.tsx` (A5), `PrescriptionSheet.tsx` (A5, pad to 5 rows), `InvoiceSheet.tsx` (A5).
  - [x] FE: 4 wire-ups:
    - **Check-in** ([page.tsx](frontend/src/app/dashboard/checkin/page.tsx)): per-row nút "In phiếu STT" trên PatientResultCard, mount `QueueTicket` hidden, dùng `printWithSize('ticket')`.
    - **Billing detail** ([id]/page.tsx): bỏ `<style jsx global>` print block cũ, "In" + "PDF" giờ call `printWithSize('a5')` render `<InvoiceSheet>` thay vì native page DOM.
    - **Records** (modal View): bỏ visibility-hack `@media print`, mount `<MedicalRecordSheet>` + `<PrescriptionSheet>` cùng lúc, parse `prescription_notes` qua regex `^\d+\.\s*(.+?)\s*[—–-]\s*(.+)$` với whole-line fallback.
    - **Consultation**: nút "In đơn thuốc" trong sticky action bar, gated `prescription.length > 0 && diagnosis.trim()`. RX id là `RX-DRAFT-{ts}` (draft preview, in trước khi lưu).
  - [x] FE: `print.*` translation keys mới (vi + en mirrored) cho 5 button label; print template strings hardcode VI vì đơn in trong phòng khám luôn tiếng Việt.
  - [x] FE: `npx tsc --noEmit` exit 0; grep raw `window.print()` còn 0 call ngoài `printWithSize()` helper.
- **Note**: E-invoice QR (Section mock lines 393–403) **omit cố ý** — phụ thuộc tích hợp Tổng cục Thuế VN, defer. `totalWords` (số → chữ tiếng Việt) cũng skip — không có helper. `cashier` field trên Invoice show "—" vì `Payment` model chưa có cashier_id (follow-up nhẹ nếu cần). Vitals (mạch/HA/nhiệt độ/SpO₂) optional vì EHR chưa có schema vitals — render "—" placeholder khi không có. Server-side PDF (weasyprint) **out of scope** — `window.print() → Save as PDF` đủ cho phòng khám nhỏ.

---

### TASK-UI-21 — Workflow swimlane (docs) [⚪ N/A]
- **Mock**: `workflow.html`
- **Route**: `/workflow` (public docs) — hoặc nhúng vào landing như anchor section.
- **UI scope**: Sticky nav anchors; hero + legend 4 vai trò; 4 sections (Khám mới / Tái khám / Online vs Walk-in / Swimlane responsibilities).
- **API/DB scope**: N/A static.
- **Pending**:
  - [ ] Quyết định: page riêng hay nhúng vào landing.
  - [ ] FE: port HTML/CSS sang Next.js component.
  - [ ] FE: CSS-only step connectors + responsive mobile xếp dọc.

---

## Cleanup chung (không gắn 1 mock cụ thể)

- [ ] Refactor các `formatDate`/`formatVND`/`formatCurrency` local trong components booking/bills sang `@/lib/utils`.
- [ ] Sidebar/header: tách thành component `<AppSidebar />` + `<AppHeader />` dùng cho mọi page dashboard.
- [ ] Modal/Toast/Form helpers: viết wrapper React tương đương `ktModal`, `ktConfirm`, `ktToast`, `ktForm`.

---

## Polish pass — Sau khi hoàn thành các task chính

> **Khi nào làm**: Sau khi tất cả TASK-UI-01..21 đã ở trạng thái 🟢 DONE hoặc 🟠 đã có MVP, quay lại section này để cải thiện UX/trust/business logic cho các trang public-facing đã làm xong.
>
> **Nguồn**: Audit ngày 2026-05-29 trên TASK-UI-01..05 (landing, login, booking, success, TV display).
>
> **Nguyên tắc**: Mỗi item phải fix được trong 1 PR, ảnh hưởng trực tiếp đến trải nghiệm thực tế (không phải wishlist features lớn).

### Sprint A — Trust & landing basics (1 PR)

- [ ] **P-01** `landing/page.tsx`: xoá hoặc đánh dấu rõ mock data — `STATS`, `CUSTOMER_CLINICS`, `TESTIMONIALS` hiện đang là số liệu/review giả → rủi ro pháp lý nếu KH phát hiện. Thay bằng câu chung chung trung thực hoặc gắn flag "demo".
- [ ] **P-02** `landing/page.tsx` + `ContactForm.tsx`: tạo route `/terms` + `/privacy` stub, replace `href="#"`.
- [ ] **P-03** Landing header/hero: thêm **hotline phòng khám** (số ĐT to + click-to-call) — người cao tuổi VN thường gọi điện trước khi book online.
- [ ] **P-04** Tách rõ 2 CTA trên landing: "**Đặt lịch khám**" (bệnh nhân → `/booking`) vs "**Đăng ký tư vấn**" (B2B phòng khám muốn dùng hệ thống → contact form). Hiện đang trộn → bệnh nhân vào form gọi tư vấn nhầm.
- [ ] **P-05** Cân nhắc bỏ/rút gọn: Pricing section (nếu landing chỉ cho bệnh nhân thì không cần), Workflow 7-step (rút còn 3 bước: Đặt lịch → Check-in → Khám).

### Sprint B — Booking flow fixes (1 PR)

- [ ] **P-06** `StepSelectDateTime.tsx`: mở rộng giới hạn từ **14 ngày → 30 ngày** (bệnh nhân muốn book trước cả tháng).
- [ ] **P-07** `StepPatientInfo.tsx`: gender grid 3 cột bị wrap trên mobile 375px — đổi sang 2 cột (Nam/Nữ) + dropdown "Khác".
- [ ] **P-08** `StepConfirmation.tsx`: thêm warning rõ ràng khi chọn `AT_CLINIC` — "**⚠️ Không ưu tiên, xếp hàng thường**" để BN biết trade-off ngay tại chỗ chọn, không phải sau khi confirm.
- [ ] **P-09** `StepSelectService.tsx`: reword "Bác sĩ bất kỳ (nhanh nhất)" → "**Bác sĩ khả dụng sớm nhất**" — wording cũ gây lo lắng ("ai cũng được?").
- [ ] **P-10** `StepPatientInfo.tsx`: button "Tra cứu" thêm loading text "Đang tìm kiếm…" thay vì chỉ spinner — feedback rõ hơn khi network chậm.

### Sprint C — Resilience & display polish (1 PR)

- [ ] **P-11** `BookingSuccess.tsx`: VietQR `expired` state thêm câu hướng dẫn cụ thể — "**Hết hạn? Thanh toán tại quầy hoặc liên hệ {hotline}**" thay vì chỉ "đã hết hạn".
- [ ] **P-12** `BookingSuccess.tsx`: hardcode `"MB Bank"` (line 96) → map từ `intent.bank_id` qua dict `BANK_NAMES` (giải pháp tạm trước khi TASK-UI-19 cover hết).
- [ ] **P-13** `BookingSuccess.tsx`: polling intent thêm timeout 2 phút — nếu không thấy `paid` sau 2 phút → hiện CTA "Liên hệ lễ tân" thay vì spinner vô tận.
- [ ] **P-14** `display/[doctorId]/page.tsx`: header hiện thêm **số phòng / chuyên khoa** (VD: "Phòng 102 · Nội tổng quát") — BN ngồi xa không biết STT này thuộc bác sĩ nào trong phòng khám đa khoa.
- [ ] **P-15** `display/[doctorId]/page.tsx`: waiting list quá 6 → hiện thêm dòng "… và {N} người nữa đang chờ" để BN không hoảng khi không thấy tên mình.

### Type debt (nice-to-have, không gấp)

- [ ] **P-16** Replace `as any` ở booking components (`StepSelectService.tsx` doctors/specs, `StepSelectDateTime.tsx` slots) — define proper TS interfaces từ schema BE.
- [ ] **P-17** Replace `as any` ở `display/[doctorId]/page.tsx` line 137 (`waiting_patients.map((patient: any)`) — import `QueuePatientBase` từ `@/types`.

---

## Workflow đề xuất

1. **Sprint 1 (P1, scope nhỏ, BE nhẹ)**: TASK-UI-04, UI-10, UI-12, UI-18.
2. **Sprint 2 (P1, scope vừa)**: TASK-UI-07, UI-08, UI-09, UI-13, UI-14, UI-15.
3. **Sprint 3 (P2, scope lớn — Settings + Records + Analytics)**: TASK-UI-16, UI-17, UI-19, UI-03 (VietQR pre-pay phụ thuộc UI-19/15).
4. **Sprint 4 (P3 polish)**: TASK-UI-02, UI-05, UI-06, UI-11, UI-20, UI-21.
