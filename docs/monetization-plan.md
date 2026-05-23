# 💰 KimThanh Clinic — Monetization & Productization Plan

> **Mục đích:** Roadmap biến KimThanh Clinic từ phần mềm nội bộ thành sản phẩm SaaS B2B có dòng tiền bền vững.
> **Đối tượng đọc:** Chỉ tác giả (founder) + AI assistant. Đây là tài liệu chiến lược nội bộ, không public.
> **Liên quan:** [patient-booking-system.md](patient-booking-system.md) — nghiệp vụ gốc; [architecture.md](architecture.md) — kiến trúc kỹ thuật.

---

## 1. Tầm nhìn Sản phẩm

KimThanh Clinic sẽ phát triển theo mô hình **open-core SaaS** với 3 edition song song:

| Edition | Hình thức | Đối tượng | Mục tiêu doanh thu |
| :--- | :--- | :--- | :--- |
| **Community** | Open-source (MIT), self-host miễn phí | Bác sĩ kỹ thuật, sinh viên, lab nhỏ | Lead-gen, brand, contributor |
| **Cloud SaaS** | Subscription hàng tháng/năm | Phòng khám 1–5 BS (90% thị trường) | **Dòng tiền chính** |
| **Enterprise** | Self-host license + maintenance | Chuỗi phòng khám, bệnh viện tư | Deal lớn, biên cao |

Bổ sung **usage-based add-ons** (SMS, VietQR, AI, Telemedicine) trên cả Cloud và Enterprise để tăng ARPU.

---

## 2. Các Hướng Doanh thu (Revenue Streams)

### 🥇 2.1 Cloud SaaS Subscription (Trụ cột chính)

| Plan | Giá/tháng | Giới hạn | Tính năng chính |
| :--- | :--- | :--- | :--- |
| **Free / Starter** | 0đ | 1 BS, ≤50 lịch/tháng | Booking cơ bản, có watermark "Powered by KimThanh" |
| **Standard** | 299k–499k | 1 BS, unlimited booking | + VietQR, 1 màn hình queue, EHR cơ bản |
| **Pro** | 990k–1.5tr | 2–5 BS | + Multi-room queue, Pharmacy module, Analytics, SMS/Zalo |
| **Business** | 2.5tr–5tr+ | Chuỗi 5+ chi nhánh | + Multi-branch, API, SSO, priority support, SLA |

**Chính sách:**
- Annual prepay giảm 2 tháng (17% off) → khoá cashflow.
- 14 ngày free trial Pro, không cần thẻ.
- "Early bird" lifetime discount 30% cho 10 phòng khám đầu tiên → lấy case study + testimonial.

### 🥈 2.2 Self-host License (Enterprise)

- **One-time license:** 15–30tr/lần (theo số BS / số chi nhánh).
- **Annual maintenance:** 20% giá license/năm (update + support + security patches).
- **Activation online:** license key phải gọi về `license.kimthanh.vn` ít nhất 30 ngày/lần → chống crack + biết khách còn dùng.
- **Phiên bản Community (open-core):** core booking/EHR miễn phí MIT. Các module sau **đóng + license-gated**:
  - Pharmacy module
  - Smart Queue + Room Screen
  - Analytics nâng cao
  - Multi-branch
  - SSO / LDAP

### 🥉 2.3 Usage-based Add-ons (Biên cao nhất, dễ upsell)

| Add-on | Giá đề xuất | Cost gốc | Margin |
| :--- | :--- | :--- | :--- |
| SMS nhắc lịch | 350đ/tin | ~250đ | ~30% |
| Zalo OA notification | 200đ/tin | ~100đ | ~50% |
| VietQR/VNPay collection | 0.8% transaction | 0.3–0.5% | ~50% |
| AI triệu chứng (triage) | 99k/tháng hoặc 500đ/lượt | ~LLM API cost | 60%+ |
| Telemedicine video | 50k/cuộc hoặc 299k/tháng unlimited | ~bandwidth | 70%+ |
| Cloud backup/DR | 99k/tháng | ~S3 cost | 80%+ |
| E-prescription → nhà thuốc ngoài | Revenue share với chain pharmacy | — | — |

### 🏅 2.4 Marketplace (Long-term moat, năm 2+)

Chỉ khả thi khi có ≥50 phòng khám trên nền tảng:
- **Patient portal chung** (kimthanh.vn/clinics/xxx): bệnh nhân tìm phòng khám gần → commission **5–15%/booking** từ kênh public.
- **Featured listing / ads** cho phòng khám: 500k–2tr/tháng.
- **Embeddable booking widget** (iframe) cho website phòng khám → viral loop, miễn phí kèm subscription Pro.

### 🎁 2.5 Hardware Bundle (Lock-in + biên ngắn hạn)

- Smart Room Screen (Android TV box pre-configured): 2–3tr/màn hình.
- Kiosk check-in QR (tablet + stand): 5–8tr.
- Thermal printer số thứ tự + đơn thuốc: 1.5tr.
- **Combo "Phòng khám trọn gói":** 1 màn hình + 1 kiosk + 1 năm Pro = 15tr (anchor cao, dễ chốt).

---

## 3. Pricing Strategy & ICP (Ideal Customer Profile)

**ICP cốt lõi (90% effort):**
- Phòng khám tư 1–5 bác sĩ tại VN.
- Chủ phòng khám là **bác sĩ** (không phải IT) → cần plug-and-play, support tiếng Việt.
- Đang dùng Excel/sổ giấy hoặc phần mềm cũ khó dùng.
- Có ≥30 bệnh nhân/ngày → đủ pain để trả tiền.

**Anti-ICP (từ chối):**
- Bệnh viện công (procurement phức tạp, không trả được giá).
- Phòng khám <10 bệnh nhân/ngày (chưa đủ pain).
- Khách hỏi customization sâu mà không trả Enterprise.

**Pricing anchor:**
- Quy đổi: 1 ca khám ~150k → Plan Pro 990k = **6–7 ca khám/tháng** → quá rẻ so với value. Đây là framing chính khi sale.

---

## 4. Thay đổi Kiến trúc Cần Có

> Đây là phần technical foundation. Mỗi mục tương ứng task trong roadmap mục 5.

### 4.1 Multi-tenancy (P0 — blocker cho mọi thứ)
- Thêm `clinics` table (id, name, slug, plan_id, status, trial_ends_at, created_at).
- Thêm `clinic_id` FK vào **mọi business table**: `patients`, `appointments`, `doctors`, `bills`, `medical_records`, `inventory`...
- **Tenant middleware** ở FastAPI: extract `clinic_id` từ JWT, inject vào mọi query qua dependency.
- **Row-level isolation:** dùng SQLAlchemy event listener hoặc PostgreSQL RLS để chặn cross-tenant leak.
- `clinic_users(user_id, clinic_id, role)` — 1 user có thể thuộc nhiều clinic (cho chuỗi).

### 4.2 Subscription & Billing (P1)
- `plans` table: code, name, price_monthly, price_yearly, limits (json: max_doctors, max_appointments_month, features[]).
- `subscriptions` table: clinic_id, plan_id, status (trial/active/past_due/canceled), current_period_end, payment_provider_id.
- `invoices` + `payment_methods`.
- Tích hợp **VNPay recurring** (hoặc Casso webhook để verify chuyển khoản thủ công ban đầu — MVP nhanh).
- Stripe cho khách quốc tế (sau).

### 4.3 Feature Flag & Plan Gating (P1)
- `@require_feature("pharmacy_module")` decorator trên router.
- Frontend: `useFeature("pharmacy_module")` hook → ẩn/show menu + show upgrade CTA.
- Soft limits: warning khi gần limit; hard limits: block + upgrade prompt.

### 4.4 Usage Metering (P1)
- `usage_events` table: clinic_id, event_type, quantity, occurred_at.
- Cron job hàng đêm tổng hợp → `usage_summaries` (cho billing).
- Track: SMS sent, bookings created, storage MB, AI calls.

### 4.5 Audit Log (P2 — bắt buộc cho Enterprise)
- `audit_logs`: clinic_id, user_id, action, entity_type, entity_id, diff (json), ip, occurred_at.
- Append-only, không cho xoá.

### 4.6 License Server (P2 — cho self-host)
- Service riêng `license.kimthanh.vn`.
- Self-host instance gửi heartbeat mỗi 24h kèm `clinic_id + license_key + usage_stats`.
- Server trả `valid_until`. Nếu offline >30 ngày → degraded mode (read-only).

### 4.7 Compliance & Security (P3)
- Encryption at rest: `pgcrypto` cho `medical_records.notes`, `patients.phone`.
- RBAC chi tiết: owner / admin / doctor / pharmacist / receptionist.
- Data export API (GDPR-style) — khách an tâm về data ownership.
- Backup tự động + restore tested.

---

## 5. Roadmap Triển khai theo Giai đoạn

### 📍 Giai đoạn 0 — Hoàn thiện Sản phẩm Nội bộ (Tháng hiện tại → +3 tháng)
**Mục tiêu:** Chạy được tại KimThanh Clinic thật, chứng minh product-market fit cho chính mình.

- [ ] Hoàn thành 5 pending tasks trong [patient-booking-system.md](patient-booking-system.md) (Dashboard lễ tân, Smart Room Screen, Pharmacy, Landing B2B, Payment decision).
- [ ] Dùng nội bộ ≥4 tuần, log mọi pain point.
- [ ] Quay video demo 3 phút cho landing page.

**KPI:** Phòng khám chạy 100% trên hệ thống, không cần Excel song song.

---

### 📍 Giai đoạn 1 — Foundation cho SaaS (+3 → +6 tháng)
**Mục tiêu:** Biến codebase single-tenant thành multi-tenant, sẵn sàng onboard khách pilot.

- [ ] **P0.1** Thiết kế schema multi-tenancy (`clinics`, `clinic_users`, `clinic_id` FK).
- [ ] **P0.2** Alembic migration + backfill (clinic_id = 1 cho data hiện tại).
- [ ] **P0.3** Tenant middleware + RLS / query filter.
- [ ] **P0.4** Refactor toàn bộ router để inject `current_clinic`.
- [ ] **P0.5** JWT chứa `clinic_id` + `role`; login chọn clinic nếu user thuộc nhiều.
- [ ] **P0.6** Onboarding flow: signup → tạo clinic → wizard config (giờ làm, BS, dịch vụ).
- [ ] **P0.7** Audit log table (chuẩn bị sẵn cho Enterprise, dùng nội bộ trước).

**KPI:** Có thể tạo 2 clinic độc lập trên cùng 1 instance, data hoàn toàn cách ly.

**Test bằng:** Onboard **3–5 phòng khám pilot** với giá ưu đãi 199k/tháng "early bird vĩnh viễn" → lấy testimonial + feedback. Thanh toán thủ công qua VietQR (chưa cần auto billing).

---

### 📍 Giai đoạn 2 — Billing & Plan Gating (+6 → +9 tháng)
**Mục tiêu:** Tự động hoá doanh thu, public lên Cloud chính thức.

- [ ] **P1.1** `plans` + `subscriptions` + `invoices` tables.
- [ ] **P1.2** Feature flag service + decorator backend + hook frontend.
- [ ] **P1.3** Tích hợp **Casso** (webhook verify chuyển khoản VN — MVP nhanh) HOẶC **VNPay recurring**.
- [ ] **P1.4** Self-serve billing portal: xem invoice, đổi plan, hủy, gia hạn.
- [ ] **P1.5** Usage metering: SMS, booking count, storage.
- [ ] **P1.6** Email/Zalo notification: trial sắp hết, payment failed, invoice ready.
- [ ] **P1.7** Public landing page + signup flow (link từ `/public/demo-requests`).
- [ ] **P1.8** Add-on **SMS/Zalo nhắc lịch** (margin cao nhất, dễ làm trước).

**KPI:** 10 phòng khám trả tiền tự động, MRR ≥ 5tr/tháng.

---

### 📍 Giai đoạn 3 — Enterprise Self-host & Add-ons (+9 → +12 tháng)
**Chỉ làm khi đã có ≥1 khách Enterprise hỏi mua. Đừng build trước.**

- [ ] **P2.1** Tách repo: `kimthanh-core` (open-source) vs `kimthanh-enterprise` (proprietary modules).
- [ ] **P2.2** License server + key activation flow.
- [ ] **P2.3** Docker image Enterprise + Helm chart + docs install.
- [ ] **P2.4** Add-on **VietQR collection** (transaction fee).
- [ ] **P2.5** Add-on **Telemedicine** (video call qua Daily.co / Agora).
- [ ] **P2.6** Add-on **AI triage** (Claude/GPT API).
- [ ] **P2.7** RBAC chi tiết + encryption at rest cho PII/PHI.

**KPI:** 1 deal Enterprise ≥ 30tr + 30 clinic Cloud + MRR ≥ 25tr/tháng.

---

### 📍 Giai đoạn 4 — Marketplace & Growth Loop (Năm 2)
**Chỉ làm khi có ≥50 clinics active.**

- [ ] **P3.1** Public patient portal `kimthanh.vn/clinics/xxx` — SEO-friendly.
- [ ] **P3.2** Commission engine cho booking từ kênh public.
- [ ] **P3.3** Embeddable booking widget (iframe + JS SDK).
- [ ] **P3.4** Referral program clinic→clinic.
- [ ] **P3.5** Featured listing / ads marketplace.
- [ ] **P3.6** Hardware bundle SKU + supplier partnership.

**KPI:** 100+ clinics, ARR ≥ 1.5 tỷ, ≥20% revenue từ marketplace + add-ons.

---

## 6. Risk & Open Questions

| Vấn đề | Tác động | Cần quyết |
| :--- | :--- | :--- |
| **Pháp lý dữ liệu y tế VN** | Cao — có thể bị tuýt còi khi scale | Tham vấn luật sư trước Giai đoạn 2 |
| **Open-source vs closed core** | Trung — ảnh hưởng GTM | Quyết trước Giai đoạn 3; tạm thời giữ **private repo** |
| **Pricing VND quá rẻ vs cost cloud USD** | Cao — biên có thể âm với Free tier | Tính kỹ unit economics trước khi launch Free plan |
| **Single founder bandwidth** | Rất cao | Ưu tiên automation, không nhận khách custom đòi hỏi nhiều |
| **VNPay vs Casso vs MoMo recurring** | Trung | Spike test ở Giai đoạn 1 cuối, chọn 1 ở Giai đoạn 2 |

---

## 7. Nguyên tắc Vận hành (cho chính mình)

1. **Không build feature trước khi có khách hỏi.** Marketplace, AI, Telemed đều chờ signal.
2. **Mỗi giai đoạn phải tự sinh tiền nuôi giai đoạn sau.** Không tự fund quá 6 tháng cho 1 hướng.
3. **Open-core là cam kết một chiều** — đã open thì khó đóng lại. Cân nhắc kỹ ranh giới module nào open / module nào đóng trước Giai đoạn 3.
4. **Anti-feature creep:** mọi feature mới phải map vào 1 trong 5 revenue streams ở mục 2. Nếu không map được → từ chối.
5. **Một mình + AI là một team thật sự** — ưu tiên tooling, automation, và doc tốt hơn là code "đẹp".

---

## 8. Trạng thái Hiện tại

- **Giai đoạn:** 0 — Hoàn thiện sản phẩm nội bộ.
- **Bước tiếp theo:** Hoàn thành 5 pending tasks ở [patient-booking-system.md §5](patient-booking-system.md).
- **Quyết định gần nhất cần ra:** VietQR cho Priority Queue — làm ngay (Giai đoạn 0) hay defer sang Giai đoạn 2?

> Cập nhật mục này mỗi khi đổi giai đoạn hoặc ra quyết định lớn.
