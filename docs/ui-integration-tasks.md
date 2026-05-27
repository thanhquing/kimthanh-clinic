# UI Integration Tasks — Mock → Next.js App

> **Source**: `frontend/mocks/*.html` là source of truth thiết kế. File này theo dõi tiến độ chuyển từng mock thành page Next.js thật + dependency backend (API/DB).
>
> **Created**: 2026-05-27 · **Owner**: Frontend team
>
> **Status legend**
> - 🟢 **DONE** — page có và polished, đã wire API thật
> - 🟡 **PARTIAL** — page tồn tại nhưng cần refactor UI theo mock / wire thêm API
> - 🟠 **STUB** — page tồn tại nhưng UI chỉ là placeholder, chưa fetch
> - 🔴 **MISSING** — chưa có page trong app
> - ⚪ **N/A** — không phải page chính (helpers, docs, print templates)
>
> **Backend legend**
> - ✅ Có sẵn endpoint
> - ⚠️ Có một phần / thiếu field
> - ❌ Chưa có endpoint / chưa có table
>
> Mỗi task có format:
> ```
> ### TASK-UI-XX — <tên> [<status>]
> - Mock: ...
> - Route: ...
> - UI scope: ...
> - Backend: ✅/⚠️/❌ ...
> - Pending (tồn đọng): ...
> ```

---

## Tổng quan

| ID | Mock | Route Next.js | Status UI | Backend | Priority |
|----|------|---------------|-----------|---------|----------|
| TASK-UI-01 | `landing.html` | `/` (public) | 🔴 MISSING | N/A static | P1 |
| TASK-UI-02 | `login.html` | `/auth/login` | 🟢 DONE | ✅ | P3 (polish) |
| TASK-UI-03 | `booking.html` | `/booking` | 🟡 PARTIAL | ✅ | P2 |
| TASK-UI-04 | `booking-success.html` | `/booking/success` | 🔴 MISSING | ✅ | P2 |
| TASK-UI-05 | `display.html` | `/display/[doctorId]` | 🟢 DONE | ✅ | P3 (polish) |
| TASK-UI-06 | `dashboard.html` | `/dashboard` | 🟢 DONE | ✅ | P3 (polish) |
| TASK-UI-07 | `checkin.html` | `/dashboard/checkin` | 🔴 MISSING | ⚠️ | P1 |
| TASK-UI-08 | `consultation.html` | `/dashboard/consultation` | 🟡 PARTIAL | ✅ | P1 |
| TASK-UI-09 | `patients.html` | `/dashboard/patients` | 🟡 PARTIAL | ✅ | P1 |
| TASK-UI-10 | `patient-detail.html` | `/dashboard/patients/[id]` | 🔴 MISSING | ✅ | P1 |
| TASK-UI-11 | `doctors.html` | `/dashboard/doctors` | 🟡 PARTIAL | ✅ | P2 |
| TASK-UI-12 | `doctor-detail.html` | `/dashboard/doctors/[id]` | 🔴 MISSING | ✅ | P2 |
| TASK-UI-13 | `appointments.html` | `/dashboard/appointments` | 🟡 PARTIAL | ✅ | P1 |
| TASK-UI-14 | `billing.html` | `/dashboard/billing` | 🟡 PARTIAL | ✅ | P1 |
| TASK-UI-15 | `bill-detail.html` | `/dashboard/billing/[id]` | 🔴 MISSING | ⚠️ | P1 |
| TASK-UI-16 | `records.html` | `/dashboard/records` | 🟠 STUB | ⚠️ | P2 |
| TASK-UI-17 | `analytics.html` | `/dashboard/analytics` | 🟡 PARTIAL | ⚠️ | P2 |
| TASK-UI-18 | `audit-logs.html` | `/dashboard/audit-logs` | 🔴 MISSING | ✅ | P3 |
| TASK-UI-19 | `settings.html` | `/dashboard/settings/*` | 🟠 STUB (`/dashboard/system`) | ❌ | P2 |
| TASK-UI-20 | `print-templates.html` | `/print/*` (hidden routes) | ⚪ N/A | ❌ | P3 |
| TASK-UI-21 | `workflow.html` | `/workflow` (docs) | ⚪ N/A | N/A static | P4 |

> **Đang block**: TASK-UI-19 (Settings) đợi backend; TASK-UI-15 (Bill detail VietQR) đợi backend payment polling/webhook; TASK-UI-04 đợi confirm flow public.
>
> **Quick wins (backend đã đủ, chỉ thiếu UI)**: TASK-UI-10, TASK-UI-12, TASK-UI-15 (skip VietQR), TASK-UI-18.

---

## Chi tiết task

### TASK-UI-01 — Landing page [🔴 MISSING]
- **Mock**: `landing.html` (20 KB, full marketing)
- **Route**: `/` (hiện tại là redirect đơn `dashboard` / `login`)
- **UI scope**: Sticky nav + hero (h1 + 2 CTA + lifestyle image + floating stats); stats bar; 6 feature cards; 3 feature spotlights with photos; doctors grid 3 cards; testimonials dark; workflow 7-step; pricing + FAQ + footer.
- **Backend**: N/A static. Optional `POST /leads` cho contact form (chưa có). `GET /public/doctors?featured=true` cho doctors grid (đã có `GET /public/doctors`).
- **Pending**:
  - [ ] Tách logic redirect khỏi `src/app/page.tsx` (chuyển vào middleware hoặc `/dashboard/page.tsx`).
  - [ ] Tạo landing component dùng Next.js Image cho hero/feature/testimonial.
  - [ ] Copy SEO meta + OG tags từ mock.
  - [ ] Optional: contact lead form (cần `POST /leads` backend).
  - [ ] Mobile responsive đã có trong mock — verify lại sau khi port.

---

### TASK-UI-02 — Login [🟢 DONE]
- **Mock**: `login.html` (split 2 cột với brand panel)
- **Route**: `/auth/login` (đã có, `src/app/auth/login/page.tsx`)
- **UI scope**: Đã wire `useAuth().login()`, có error parsing, i18n toast.
- **Backend**: ✅ `POST /auth/login`.
- **Pending** (polish theo mock):
  - [ ] So sánh layout app vs mock: mock có aside trái với gradient brand + USP list + stats — kiểm tra đã có chưa.
  - [ ] Ẩn "DEV credentials" warning ở production (nếu đang hiển thị).
  - [ ] "Forgot password" link → wire `POST /auth/forgot-password` (cần backend nếu chưa có).

---

### TASK-UI-03 — Booking wizard [🟡 PARTIAL]
- **Mock**: `booking.html` (mobile-first 4-step wizard)
- **Route**: `/booking` (đã có, render `<BookingWizard />`)
- **UI scope**: 4 bước: thông tin BN (phone lookup) → chọn chuyên khoa+BS → chọn ngày+slot → review + thanh toán (VietQR pre-pay ưu tiên / tại quầy).
- **Backend**: ✅ `GET /public/specializations`, `GET /public/doctors`, `GET /public/slots`, `POST /public/patient-lookup`, `POST /public/booking/create`. ❌ Thiếu `POST /payments/intent` cho VietQR pre-pay.
- **Pending**:
  - [ ] So sánh UI mock vs `BookingWizard` component hiện tại — port sticky header + progress bar nếu khác.
  - [ ] Thêm option "Thanh toán trước qua VietQR" — cần backend payment intent.
  - [ ] Đảm bảo wizard redirect sang `/booking/success` (TASK-UI-04) sau khi tạo.

---

### TASK-UI-04 — Booking success [🔴 MISSING]
- **Mock**: `booking-success.html` (mobile, hiển thị STT + QR)
- **Route**: `/booking/success` (chưa có)
- **UI scope**: Container 480px; emoji 🎉; gradient card STT to (KT-102) + badge ưu tiên (`?priority=1`); QR SVG; info lịch hẹn (BN, BS, time, fee); 2 buttons (Lưu QR, Đặt lịch khác).
- **Backend**: ✅ `POST /public/booking/create` trả về `appointment.code` & `queue_no`. ⚠️ Thiếu `GET /public/appointments/:code` để re-fetch nếu user reload trang (cần thêm endpoint public read-by-code).
- **Pending**:
  - [ ] Tạo page `src/app/booking/success/page.tsx` đọc từ query `?code=...` hoặc nhận state từ wizard (sessionStorage).
  - [ ] Tạo QR component dùng `qrcode.react` (đã có dependency).
  - [ ] Backend: thêm `GET /public/appointments/{code}` (public read by code, return non-PHI fields).
  - [ ] Wire "Lưu ảnh QR" download (canvas → png).

---

### TASK-UI-05 — TV Display [🟢 DONE]
- **Mock**: `display.html` (dark fullscreen, marquee, live clock)
- **Route**: `/display/[doctorId]` (đã có)
- **UI scope**: Đang khám (giant STT) + waiting list + marquee + QR check-in.
- **Backend**: ✅ `GET /admin/queue/room-display`, `useQueueWebSocket`.
- **Pending** (polish theo mock):
  - [ ] So sánh tone đậm/cỡ chữ với mock — adjust nếu lệch.
  - [ ] Marquee scroll thông báo (text từ settings clinic).
  - [ ] Optional: text-to-speech khi gọi tên BN.

---

### TASK-UI-06 — Dashboard tổng quan [🟢 DONE]
- **Mock**: `dashboard.html` (KPI + 6 charts + quick actions + activity)
- **Route**: `/dashboard` (đã có)
- **UI scope**: 4 KPI + line area chart 12 tháng + 3 pie/bar charts + 4 quick action cards + recent activity list.
- **Backend**: ✅ `GET /dashboard/stats`, `/analytics/patient-growth`, `/analytics/revenue-trends`, `/analytics/department-distribution`, `/analytics/gender-distribution`, `/analytics/age-distribution`.
- **Pending** (polish theo mock):
  - [ ] Recent activity list — verify gọi `GET /auth/audit-logs?limit=4`.
  - [ ] Quick action "Mở phòng khám" → `/dashboard/consultation`.

---

### TASK-UI-07 — Check-in (lễ tân) [🔴 MISSING]
- **Mock**: `checkin.html`
- **Route**: `/dashboard/checkin` (chưa có)
- **UI scope**: Gradient hero "Quét QR / nhập SĐT-Mã"; input + nút Tìm + Scan QR; BN card kết quả + nút "Check-in"; Today appointments table với filter tabs (Tất cả / Chưa đến / Đã check-in / Đang khám / Xong).
- **Backend**: ⚠️ Đã có `PUT /appointments/{id}/status` (chuyển sang CHECKED_IN). Thiếu:
  - ❌ `GET /appointments/lookup?q=` (search theo phone OR code OR QR token) — hiện tại phải tự filter ở client.
  - ❌ Queue number assignment khi check-in — đã có queue system, cần đảm bảo PUT status → tạo queue entry.
- **Pending**:
  - [ ] Tạo page `src/app/dashboard/checkin/page.tsx`.
  - [ ] Component QR scanner (cân nhắc `html5-qrcode` hoặc native BarcodeDetector).
  - [ ] Backend: thêm `GET /appointments/lookup?q=` (server-side OR query).
  - [ ] Verify queue entry tự tạo khi `status=CHECKED_IN`.
  - [ ] Toast khi check-in xong (mock có `ktToast` pattern).
  - [ ] Thêm menu item "Check-in" vào sidebar (`shared.js` có sẵn).

---

### TASK-UI-08 — Consultation (bác sĩ workspace) [🟡 PARTIAL]
- **Mock**: `consultation.html`
- **Route**: `/dashboard/consultation` (đã có)
- **UI scope**: 3/5+2/5 layout. LEFT: current patient + tabs (Triệu chứng / Tiền sử-Dị ứng / EHR gần đây / Tạo hồ sơ mới) + form EHR + sticky bottom (Hoàn tất khám & Gọi tiếp, Tạo HĐ). RIGHT: waiting queue + Share TV button.
- **Backend**: ✅ Queue/medical-records/appointments có đủ. Thiếu:
  - ⚠️ `GET /medical-records/by-appointment/{id}` hoặc filter ở client.
  - ❌ `GET /drugs?q=` cho autocomplete đơn thuốc.
  - ❌ ICD-10 autocomplete (có thể static JSON).
- **Pending**:
  - [ ] **Bỏ hardcode `doctorId='1'`** — lấy từ `useAuth()`.
  - [ ] Bổ sung tabs (mock có 4 tabs, code hiện tại có thể thiếu).
  - [ ] Form EHR: chief complaint / dx ICD-10 / plan / prescription table / internal notes — wire `POST /medical-records`.
  - [ ] Tích hợp drug autocomplete (cần backend hoặc static danh mục thuốc cơ bản VN).
  - [ ] Sticky bottom: "Hoàn tất khám" → `PUT /appointments/{id}/status=COMPLETED` + "Gọi tiếp theo" → `POST /admin/queue/call-next`.
  - [ ] "Tạo hoá đơn" → navigate `/dashboard/billing/new?appointment_id=`.

---

### TASK-UI-09 — Patients list [🟡 PARTIAL]
- **Mock**: `patients.html`
- **Route**: `/dashboard/patients` (đã có)
- **UI scope**: 4 KPI; filter bar (search, gender, age, has_allergy); table 7 cột với avatar; pagination.
- **Backend**: ✅ `GET /patients`, `POST /patients`, `PUT /patients/{id}`, `DELETE`, `GET /patients/search/advanced`. ⚠️ Thiếu `GET /patients/kpis` riêng (có thể derive từ list).
- **Pending**:
  - [ ] Wire `showAddModal` (đang declared nhưng modal chưa hoạt động).
  - [ ] Tách form CRUD (`PatientForm` component giống `DoctorForm`).
  - [ ] So sánh KPI cards với mock — port nếu thiếu.
  - [ ] Filter "Có dị ứng" checkbox.
  - [ ] Click row → `/dashboard/patients/[id]` (TASK-UI-10).

---

### TASK-UI-10 — Patient detail (360°) [🔴 MISSING]
- **Mock**: `patient-detail.html`
- **Route**: `/dashboard/patients/[id]` (chưa có)
- **UI scope**: Back link; profile header (avatar, name, code, demographics, action buttons); contact grid; red allergy banner; tabs (Timeline / Lịch hẹn / Hồ sơ y tế / Hoá đơn / Tài liệu); timeline list; documents dropzone.
- **Backend**: ✅ `GET /patients/{id}`, `GET /patients/{id}/appointments`, `GET /patients/{id}/bills`, `GET /patients/{id}/summary`. ⚠️ Thiếu:
  - ❌ `GET /patients/{id}/timeline` (có thể merge appointments + bills + records ở client).
  - ❌ `GET /patients/{id}/documents`, `POST /patients/{id}/documents` (multipart).
  - ⚠️ Bảng `patient_documents` đã có trong DB, cần expose router.
- **Pending**:
  - [ ] Tạo `src/app/dashboard/patients/[id]/page.tsx`.
  - [ ] Tabs container dùng Radix Tabs (đã có).
  - [ ] Timeline component — gộp data từ 3 endpoint nếu chưa có dedicated.
  - [ ] Documents upload dropzone — **chờ backend** `patient_documents` router.
  - [ ] Allergy banner conditional khi `patient.allergies` không rỗng.

---

### TASK-UI-11 — Doctors list [🟡 PARTIAL]
- **Mock**: `doctors.html`
- **Route**: `/dashboard/doctors` (đã có)
- **UI scope**: Table 7 cột + modal CRUD đầy đủ.
- **Backend**: ✅ Đủ.
- **Pending** (polish):
  - [ ] So sánh layout vs mock (avatar + name 2-line, status badge).
  - [ ] Confirm dialog cho soft-delete (mock dùng `ktConfirm` pattern).
  - [ ] Click row → `/dashboard/doctors/[id]` (TASK-UI-12).

---

### TASK-UI-12 — Doctor detail [🔴 MISSING]
- **Mock**: `doctor-detail.html`
- **Route**: `/dashboard/doctors/[id]` (chưa có)
- **UI scope**: Profile header + nút "Mở TV display"; tabs (Thông tin / Lịch làm việc / Hồ sơ khám / Thống kê); week navigator + grid 7×8 ca trực; KPI cards tab Thống kê.
- **Backend**: ✅ `GET /doctors/{id}`, `GET /doctors/{id}/appointments`, `GET /doctors/{id}/schedule`. ⚠️ Thiếu:
  - ❌ `POST /doctors/{id}/shifts` (write schedule slots).
  - ❌ `GET /doctors/{id}/stats?month=` — có thể derive client.
- **Pending**:
  - [ ] Tạo `src/app/dashboard/doctors/[id]/page.tsx`.
  - [ ] Week navigator + grid schedule (UI-only ban đầu, write API sau).
  - [ ] Link "Mở TV display" → `/display/[doctorId]` (đã có).
  - [ ] Backend: `POST/PUT /doctors/{id}/schedule` để chỉnh ca trực.

---

### TASK-UI-13 — Appointments list [🟡 PARTIAL]
- **Mock**: `appointments.html`
- **Route**: `/dashboard/appointments` (đã có, render `<AppointmentList />`)
- **UI scope**: Toggle List/Calendar tuần; filter bar (BS, status, date range); table 8 cột; calendar grid; modal tạo/sửa; action menu modal.
- **Backend**: ✅ `GET /appointments`, `POST`, `PUT`, `PUT /{id}/status`, `GET /calendar/{doctor_id}`, `GET /conflicts/check`.
- **Pending**:
  - [ ] Verify Calendar view đã có chưa (mock có toggle).
  - [ ] Action menu (confirm/check-in/reschedule/cancel) — từng action map sang `PUT /{id}/status`.
  - [ ] SMS confirm sau khi tạo (cần notification integration — TASK-UI-19).

---

### TASK-UI-14 — Billing list [🟡 PARTIAL]
- **Mock**: `billing.html`
- **Route**: `/dashboard/billing` (đã có, render `<BillList />`)
- **UI scope**: 4 KPI; filter; table; modal tạo HĐ với line items; modal thu tiền.
- **Backend**: ✅ `POST /billing/bills`, `GET /billing/bills`, `POST /billing/bills/{id}/payments`, `GET /billing/reports/revenue`, `/outstanding-bills`.
- **Pending**:
  - [ ] Modal tạo HĐ với line items — cần catalog services (TASK-UI-19 settings).
  - [ ] Click row → `/dashboard/billing/[id]` (TASK-UI-15).
  - [ ] KPI cards cần aggregate: today_paid, month_revenue, outstanding, count — có thể derive từ existing endpoints.

---

### TASK-UI-15 — Bill detail + VietQR [🔴 MISSING]
- **Mock**: `bill-detail.html`
- **Route**: `/dashboard/billing/[id]` (chưa có)
- **UI scope**: Status badge + outstanding; nút In / PDF / Email; patient & appointment info; line items table; payment history sidebar + "+ Thu"; VietQR card với QR pulse "Đang chờ thanh toán".
- **Backend**: ✅ `GET /billing/bills/{id}`, `GET /billing/bills/{id}/payments`, `POST /billing/bills/{id}/payments`. ⚠️ Thiếu:
  - ❌ `GET /billing/bills/{id}/pdf`.
  - ❌ `POST /billing/bills/{id}/email`.
  - ❌ `GET /billing/bills/{id}/vietqr` (generate VietQR image + transaction reference).
  - ❌ Payment webhook hoặc polling endpoint để cập nhật trạng thái khi BN quét QR thanh toán.
- **Pending**:
  - [ ] Tạo `src/app/dashboard/billing/[id]/page.tsx`.
  - [ ] VietQR component (có thể tạo URL VietQR.io theo spec sandbox trước).
  - [ ] Modal "+ Thu" — POST payment.
  - [ ] Print: `window.print()` với @media print rule (xem TASK-UI-20).
  - [ ] **Backend cần làm**: PDF gen, email dispatch, VietQR polling/webhook.

---

### TASK-UI-16 — Medical Records list [🟠 STUB]
- **Mock**: `records.html`
- **Route**: `/dashboard/records` (đã có nhưng stub hardcoded 1247)
- **UI scope**: Header tổng số; filter (BS, search BN, date range); table 6 cột; modal view (read-only); modal edit; confirm delete.
- **Backend**: ⚠️ Có `POST /medical-records`, `GET /medical-records/patient/{patient_id}`. ❌ Thiếu:
  - `GET /medical-records` (list all với filter).
  - `GET /medical-records/{id}`.
  - `PUT /medical-records/{id}`, `DELETE`.
- **Pending**:
  - [ ] **Backend**: bổ sung CRUD đầy đủ + list endpoint với pagination + filter.
  - [ ] Rewrite UI bỏ stub, dùng react-query.
  - [ ] Modal view có nút "In hồ sơ" (TASK-UI-20 print template).
  - [ ] Edit modal cảnh báo audit log.

---

### TASK-UI-17 — Analytics [🟡 PARTIAL]
- **Mock**: `analytics.html`
- **Route**: `/dashboard/analytics` (đã có)
- **UI scope**: Date range + export CSV; 4 KPI; funnel; pie payment method; bar top doctors; cohort retention heatmap.
- **Backend**: ⚠️ Có `/dashboard/analytics/*` (patient-growth, revenue-trends, distributions). ❌ Thiếu:
  - `GET /analytics/funnel?from=&to=`.
  - `GET /analytics/revenue-by-method`.
  - `GET /analytics/top-doctors`.
  - `GET /analytics/retention-cohort`.
  - `GET /analytics/export.csv`.
- **Pending**:
  - [ ] Refactor từ `useState/useEffect` sang react-query (consistency).
  - [ ] **Backend**: bổ sung 5 endpoints analytics chuyên sâu.
  - [ ] CSV export client-side hoặc server-side.
  - [ ] Heatmap component (Recharts không có sẵn — cân nhắc custom SVG).

---

### TASK-UI-18 — Audit Logs [🔴 MISSING]
- **Mock**: `audit-logs.html`
- **Route**: `/dashboard/audit-logs` (chưa có)
- **UI scope**: Filter (user, action, date); table 7 cột (time/user/action/table/record_id/IP/expand-diff); expandable row JSON old/new; export JSON.
- **Backend**: ✅ `GET /auth/audit-logs`, `POST /auth/export-audit-logs`.
- **Pending**:
  - [ ] Tạo `src/app/dashboard/audit-logs/page.tsx`.
  - [ ] RBAC guard chỉ cho admin.
  - [ ] Expandable row hiển thị `old_value`/`new_value` JSON (pretty-print).
  - [ ] Pagination + server-side filter.
  - [ ] Sidebar item "Audit log" (đã có trong mock `shared.js`).

---

### TASK-UI-19 — Settings (5 sub-pages) [🟠 STUB]
- **Mock**: `settings.html`
- **Route**: `/dashboard/settings/*` (hiện gộp tạm trong `/dashboard/system` — stub)
- **UI scope**: 5 sub-sections:
  1. **Profile** — avatar + 4 fields + form đổi password.
  2. **Clinic** — name/hotline/address/working_hours (7 ngày × 2 time inputs)/slot_duration/queue_prefix/VietQR account.
  3. **Users** — table với role/status + CRUD + reset password.
  4. **Services** — catalog (tên/desc/giá) cho line items hoá đơn.
  5. **Notifications** — toggle SMS/Zalo/Email + API key + textarea template với variables `{{doctor}}/{{time}}/{{date}}`.
- **Backend**:
  - ✅ Profile/password: `GET /auth/me`, `POST /auth/change-password` (có).
  - ✅ Users CRUD: `/auth/users` (có).
  - ❌ Clinic settings: chưa có table `clinic_settings` hay router.
  - ❌ Services catalog: chưa có table `services`.
  - ❌ Notification config: chưa có.
- **Pending**:
  - [ ] **Backend**: tạo `clinic_settings` (single-row table hoặc key-value), `services` catalog table + CRUD, `notification_config`.
  - [ ] Alembic migration cho 3 bảng mới.
  - [ ] Frontend: tách `/dashboard/system` thành `/dashboard/settings/{profile,clinic,users,services,notifications}` hoặc dùng tabs trên một page.
  - [ ] Sticky sidebar nav giống mock.
  - [ ] Mask sensitive fields (API key).
  - [ ] Working hours editor cho 7 ngày.

---

### TASK-UI-20 — Print templates (Số TT / Phiếu khám / Đơn thuốc / Hoá đơn) [⚪ N/A]
- **Mock**: `print-templates.html` (4 templates trong 1 file)
- **Route**: Không phải page đứng riêng. Đề xuất:
  - `/print/ticket/[id]` — 80mm thermal số TT.
  - `/print/record/[id]` — A5 phiếu khám.
  - `/print/rx/[id]` — A5 đơn thuốc.
  - `/print/invoice/[id]` — A5 hoá đơn.
- **UI scope**: Print-optimized layout với `@media print`, page-size hints, footer brand. Mock dùng `window.KTPrint.fill(data)` + `data-bind`.
- **Backend**: ❌ Thiếu print-data endpoints:
  - `GET /tickets/{id}/print-data`.
  - `GET /medical-records/{id}/print-data` (gộp patient + record + prescription).
  - `GET /prescriptions/{id}/print-data`.
  - `GET /billing/bills/{id}/print-data` (có thể derive từ `GET /billing/bills/{id}` + clinic settings).
- **Pending**:
  - [ ] Tạo 4 components React tương ứng (`PrintTicket`, `PrintRecord`, `PrintPrescription`, `PrintInvoice`).
  - [ ] CSS print: page-size A4/A5/80mm + `@media print` ẩn UI dashboard.
  - [ ] Mỗi page wrap trong layout không có sidebar/header.
  - [ ] Backend: aggregate endpoints hoặc dùng existing endpoint + client merge.
  - [ ] E-invoice QR cho hoá đơn (TASK-UI-15 phụ thuộc).
  - [ ] Optional: server-side PDF gen (`weasyprint` / `wkhtmltopdf`).

---

### TASK-UI-21 — Workflow swimlane (docs/onboarding) [⚪ N/A]
- **Mock**: `workflow.html` (4 quy trình + swimlane diagram, static)
- **Route**: `/workflow` (public docs) — hoặc nhúng vào landing như anchor section.
- **UI scope**: Sticky nav anchors; hero + legend 4 vai trò; 4 sections (Khám mới / Tái khám / Online vs Walk-in / Swimlane responsibilities).
- **Backend**: N/A static.
- **Pending**:
  - [ ] Quyết định: tạo `/workflow` page riêng hay nhúng vào landing.
  - [ ] Port HTML/CSS sang Next.js component (mostly static).
  - [ ] CSS-only step connectors (`::after` lines).
  - [ ] Responsive mobile xếp dọc.

---

## Cleanup chung (không gắn 1 mock cụ thể)

- [ ] Refactor các `formatDate`/`formatVND`/`formatCurrency` local trong components booking/bills sang `@/lib/utils` (đã expose ở bước 1).
- [ ] Đồng bộ font Inter + JetBrains Mono trên mọi page (đã setup ở bước 1).
- [ ] Sidebar/header: tách thành component `<AppSidebar />` + `<AppHeader />` dùng cho mọi page dashboard (giống `mountSidebar` trong mock `shared.js`).
- [ ] Modal/Toast/Form helpers: viết wrapper React tương đương `ktModal`, `ktConfirm`, `ktToast`, `ktForm`.
- [ ] Add menu items mới vào sidebar: Check-in, Audit log, Settings (đã có trong mock).

---

## Backend tasks cần làm (gộp từ các task UI)

| ID | Endpoint / Bảng mới | Liên quan task |
|----|---------------------|----------------|
| BE-01 | `GET /public/appointments/{code}` | TASK-UI-04 |
| BE-02 | `GET /appointments/lookup?q=` | TASK-UI-07 |
| BE-03 | Drug catalog + `GET /drugs?q=` | TASK-UI-08 |
| BE-04 | ICD-10 static / endpoint | TASK-UI-08 |
| BE-05 | `patient_documents` router (đã có table) | TASK-UI-10 |
| BE-06 | `POST/PUT /doctors/{id}/schedule` | TASK-UI-12 |
| BE-07 | `GET /medical-records` (list + filter + CRUD) | TASK-UI-16 |
| BE-08 | Analytics: funnel, revenue-by-method, top-doctors, retention, export | TASK-UI-17 |
| BE-09 | `clinic_settings` table + CRUD | TASK-UI-19 |
| BE-10 | `services` catalog table + CRUD | TASK-UI-19 |
| BE-11 | `notification_config` + SMS/Zalo/Email integration | TASK-UI-19 |
| BE-12 | Bill PDF gen, email dispatch | TASK-UI-15 |
| BE-13 | VietQR: generate QR + payment webhook/polling | TASK-UI-15, TASK-UI-03 |
| BE-14 | Print-data aggregate endpoints (4 templates) | TASK-UI-20 |
| BE-15 | `POST /leads` (marketing form) | TASK-UI-01 |

---

## Workflow đề xuất

1. **Sprint 1 (P1, không cần backend mới)**: TASK-UI-10, UI-12, UI-18, UI-04. Refactor UI-09, UI-13, UI-14 theo mock.
2. **Sprint 2 (P1, cần backend nhỏ)**: TASK-UI-07 (BE-02), UI-08 (BE-03/04), UI-15 (BE-12, skip VietQR live).
3. **Sprint 3 (P2)**: TASK-UI-01, UI-03 (VietQR pre-pay), UI-16 (BE-07), UI-19 (BE-09/10/11), UI-17 (BE-08).
4. **Sprint 4 (P3 polish)**: TASK-UI-02, UI-05, UI-06, UI-20 (BE-14), UI-21.
