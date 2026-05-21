# 📱 Trang Đặt Lịch Khám Bệnh Nhân (`/booking`) — Implementation Plan

Trang công khai cho bệnh nhân tự đặt lịch khám qua Web App trên điện thoại / máy tính. Đây là **Phương thức tiếp nhận #1 (Web App)** trong tài liệu [patient-booking-system.md](file:///Users/thanh.nguyen/Desktop/My%20Projects/software-system/kimthanh-clinic/docs/patient-booking-system.md).

---

## User Review Required

> [!IMPORTANT]
> **Routing & Quyền truy cập:**
> - Route `/booking` sẽ là trang **công khai** (Public), bệnh nhân **KHÔNG cần đăng nhập** để đặt lịch.
> - Trang `/` hiện tại đang redirect tự động sang `/auth/login` hoặc `/dashboard`. Sau này khi làm Landing Page B2B SaaS, trang `/` sẽ là trang giới thiệu marketing, còn `/booking` là cổng đặt lịch cho bệnh nhân.
> - Bạn có muốn giữ nguyên flow redirect hiện tại của `/` không? Hay muốn thay đổi ngay?

> [!IMPORTANT]
> **Thanh toán trước (VietQR) hay chỉ đặt lịch trước?**
> - Theo tài liệu business flow, bệnh nhân đặt online có 2 lựa chọn:
>   - ✅ **Thanh toán trước** qua VietQR → xếp thẳng Hàng đợi Ưu tiên (Priority Queue)
>   - ⏳ **Đặt lịch trước, thanh toán tại phòng khám** → xếp Hàng đợi Bình thường (Normal Queue)
> - Trong phiên bản đầu tiên, bạn muốn tích hợp VietQR ngay hay chỉ làm form đặt lịch + hiển thị QR code tĩnh (hướng dẫn bệnh nhân chuyển khoản thủ công)?

> [!WARNING]
> **Bệnh nhân mới vs Bệnh nhân cũ:**
> - Bệnh nhân mới (chưa có trong hệ thống): Cần nhập đầy đủ thông tin cá nhân → hệ thống tự tạo hồ sơ bệnh nhân mới.
> - Bệnh nhân cũ (đã khám trước đó): Chỉ cần nhập SĐT → hệ thống lookup và tự điền thông tin còn lại.
> - Bạn muốn hỗ trợ cả 2 luồng từ đầu hay chỉ luồng bệnh nhân mới trước?

---

## Open Questions

> [!IMPORTANT]
> 1. **Phí khám cố định hay theo bác sĩ?** Hiện tại model `Doctor` có trường `consultation_fee`. Trang booking sẽ hiển thị phí khám theo bác sĩ được chọn hay một mức giá cố định (ví dụ: 150.000đ)?
> 2. **Chọn bác sĩ cụ thể hay chỉ chọn chuyên khoa?** Bệnh nhân có cần chọn đích danh bác sĩ hay chỉ cần chọn chuyên khoa (ví dụ: Nhi khoa, Nội khoa) rồi hệ thống tự phân bổ?
> 3. **Thời gian khả dụng (Time slots):** Lấy từ lịch làm việc cố định (ví dụ: 7:00 - 11:30, 13:30 - 17:00) chia thành các slot 30 phút? Hay bác sĩ tự quản lý lịch trống?
> 4. **Xác nhận đặt lịch:** Sau khi bệnh nhân đặt lịch thành công, cần gửi SMS/Zalo OA xác nhận không? Hay chỉ hiển thị trên màn hình?

---

## Proposed Changes

### 1. Frontend — Trang Booking (`/booking`)

#### [NEW] [page.tsx](file:///Users/thanh.nguyen/Desktop/My%20Projects/software-system/kimthanh-clinic/frontend/src/app/booking/page.tsx)

Route: `/booking` — Trang đặt lịch công khai dạng **multi-step wizard** trên mobile-first.

**Giao diện gồm 4 bước (Stepper):**

| Bước | Tên | Nội dung |
|:---:|:---|:---|
| 1 | **Thông tin bệnh nhân** | Nhập họ tên, SĐT, ngày sinh, giới tính, địa chỉ. (Nếu là bệnh nhân cũ → nhập SĐT trước, hệ thống tự điền) |
| 2 | **Chọn dịch vụ & bác sĩ** | Chọn chuyên khoa → chọn bác sĩ (hoặc "Bác sĩ bất kỳ") → mô tả ngắn triệu chứng |
| 3 | **Chọn ngày & giờ khám** | Calendar picker chọn ngày → hiển thị danh sách time slots trống (ví dụ: 07:00, 07:30, 08:00...) |
| 4 | **Xác nhận & Thanh toán** | Tóm tắt thông tin đặt lịch → 2 nút: "Thanh toán trước (Ưu tiên)" hoặc "Thanh toán tại phòng khám" → Hiển thị mã QR booking + số thứ tự |

**Thiết kế UI:**
- **Mobile-first**: Tối ưu cho màn hình điện thoại (max-width: 480px là trải nghiệm chính)
- **Stepper progress bar** phía trên: Hiển thị 4 bước, step hiện tại highlight bằng màu `#007AFF`
- **Nền trắng** sạch sẽ, typography lớn dễ đọc, border-radius bo tròn Apple-style
- **Nút CTA chính**: Màu `#007AFF` (xanh dương), nút phụ: Màu `#34C759` (xanh lá)
- **Logo KimThanh Clinic** ở đầu trang kèm tagline nhỏ
- **Animation**: Slide transition mượt giữa các bước (framer-motion)
- **Validation real-time**: Hiển thị lỗi ngay khi người dùng rời khỏi field (react-hook-form + zod)

---

#### [NEW] [layout.tsx](file:///Users/thanh.nguyen/Desktop/My%20Projects/software-system/kimthanh-clinic/frontend/src/app/booking/layout.tsx)

Layout riêng cho trang booking (KHÔNG dùng layout dashboard):
- Không có sidebar, không có header admin
- Header đơn giản: Logo + "Đặt lịch khám" + nút "Quay lại trang chủ"
- Footer nhỏ: SĐT Hotline + Địa chỉ phòng khám + Giờ làm việc

---

### 2. Frontend — Components mới

#### [NEW] `components/booking/BookingWizard.tsx`
Component chính chứa logic stepper, quản lý state form qua react-hook-form với zod schema.

#### [NEW] `components/booking/StepPatientInfo.tsx`
Form nhập thông tin bệnh nhân: Họ tên, SĐT, Ngày sinh, Giới tính, Địa chỉ.
- Input SĐT có nút "Tra cứu" để kiểm tra bệnh nhân cũ.

#### [NEW] `components/booking/StepSelectService.tsx`
Chọn chuyên khoa (hiển thị dạng card grid icon) → Chọn bác sĩ (hiển thị danh sách avatar + tên + chuyên khoa + phí khám).
- Có option "Bác sĩ bất kỳ (nhanh nhất)"
- Textarea mô tả triệu chứng / lý do khám

#### [NEW] `components/booking/StepSelectDateTime.tsx`
- Calendar component chọn ngày (chỉ cho chọn từ hôm nay trở đi, disable ngày quá khứ, disable Chủ nhật nếu phòng khám không làm)
- Sau khi chọn ngày → hiển thị grid các time slot trống (chia theo buổi sáng/chiều)
- Slot đã đầy hiển thị disabled (xám), slot trống hiển thị xanh dương, slot đang chọn highlight

#### [NEW] `components/booking/StepConfirmation.tsx`
- Tóm tắt card: Thông tin bệnh nhân, Bác sĩ, Ngày giờ, Phí khám
- 2 nút CTA lớn:
  - 🟢 **"Thanh toán trước — Ưu tiên khám nhanh"** → Hiển thị QR VietQR (hoặc hướng dẫn chuyển khoản)
  - 🔵 **"Thanh toán tại phòng khám"** → Đặt lịch luôn, xếp hàng đợi bình thường

#### [NEW] `components/booking/BookingSuccess.tsx`
Màn hình kết quả sau khi đặt thành công:
- ✅ Icon check lớn + animation confetti nhẹ
- Mã booking (ví dụ: `KT-102`)
- Mã QR để check-in tại phòng khám
- Thông tin tóm tắt: Ngày giờ, Bác sĩ, Trạng thái thanh toán
- Nút "Lưu về điện thoại" (download ảnh QR)
- Nút "Đặt lịch khám mới"

---

### 3. Frontend — Hooks & API Client

#### [NEW] `hooks/use-booking.ts`
```typescript
// Các hooks phục vụ trang booking công khai (không cần auth)
export function usePublicDoctors(specialization?: string)
  // GET /public/doctors?specialization=xxx → Danh sách bác sĩ đang làm việc

export function useAvailableSlots(doctorId: number, date: string)
  // GET /public/slots?doctor_id=xxx&date=yyyy-mm-dd → Danh sách slot trống

export function useLookupPatient()
  // POST /public/patient-lookup → Tìm bệnh nhân theo SĐT

export function useCreateBooking()
  // POST /public/booking/create → Tạo booking mới
```

#### [MODIFY] [api.ts](file:///Users/thanh.nguyen/Desktop/My%20Projects/software-system/kimthanh-clinic/frontend/src/lib/api.ts)
Thêm `bookingAPI` object với các endpoint public (không cần Bearer token).

#### [MODIFY] [constants.ts](file:///Users/thanh.nguyen/Desktop/My%20Projects/software-system/kimthanh-clinic/frontend/src/lib/constants.ts)
Thêm route: `BOOKING: '/booking'`

---

### 4. Backend — API Endpoints mới (Public)

#### [NEW] `routers/public_booking.py`

Tất cả endpoint dưới prefix `/public/` — **không yêu cầu authentication**:

| Method | Endpoint | Mô tả |
|:---|:---|:---|
| `GET` | `/public/doctors` | Danh sách bác sĩ đang hoạt động (chỉ trả về: id, tên, chuyên khoa, phí khám, avatar) |
| `GET` | `/public/specializations` | Danh sách các chuyên khoa có bác sĩ đang hoạt động |
| `GET` | `/public/slots` | Danh sách time slot trống theo `doctor_id` + `date` |
| `POST` | `/public/patient-lookup` | Tìm bệnh nhân theo SĐT (trả về: tên, ngày sinh, giới tính — **ẩn thông tin nhạy cảm**) |
| `POST` | `/public/booking/create` | Tạo lịch khám mới → trả về mã booking + QR code |

**Logic nghiệp vụ quan trọng:**

```
POST /public/booking/create
├── Input: { patient_info, doctor_id, datetime, symptoms, payment_method }
├── Kiểm tra slot còn trống không
├── Nếu bệnh nhân mới → tự tạo record Patient
├── Nếu bệnh nhân cũ (tra theo SĐT) → liên kết với Patient có sẵn
├── Tạo Appointment với:
│   ├── booking_channel = 'WEB'
│   ├── queue_type = 'PRIORITY' (nếu đã thanh toán) hoặc 'NORMAL' (nếu chưa)
│   ├── is_paid = true/false
│   └── queue_number = generate_queue_number() → ví dụ: "KT-102"
├── Tạo mã QR chứa appointment_id (dùng để check-in tại phòng khám)
└── Response: { booking_id, queue_number, qr_code_base64, appointment_details }
```

---

### 5. Backend — Model & Schema Updates

#### [MODIFY] [appointment.py](file:///Users/thanh.nguyen/Desktop/My%20Projects/software-system/kimthanh-clinic/backend/models/appointment.py)
Thêm các trường mới vào model `Appointment`:

```python
booking_channel = Column(String(20), default='WEB')       # WEB, PHONE, WALK_IN
is_paid = Column(Boolean, default=False)                    # Đã thanh toán phí khám chưa
queue_type = Column(String(20), default='NORMAL')           # PRIORITY, NORMAL
queue_number = Column(String(10))                           # VD: "KT-102"
check_in_time = Column(DateTime(timezone=True))             # Thời điểm check-in thực tế
symptoms = Column(Text)                                     # Triệu chứng ban đầu bệnh nhân mô tả
```

#### [NEW] `schemas/public_booking.py`
Pydantic schemas cho các endpoint public:

```python
class PublicBookingCreate(BaseModel):
    # Thông tin bệnh nhân
    patient_name: str
    patient_phone: str
    patient_dob: date
    patient_gender: Literal['male', 'female', 'other']
    patient_address: str

    # Thông tin lịch khám
    doctor_id: int
    scheduled_datetime: datetime
    symptoms: str
    payment_method: Literal['ONLINE', 'AT_CLINIC']  # Thanh toán trước hay tại phòng khám

class PublicBookingResponse(BaseModel):
    booking_id: str        # "KT-102"
    queue_number: str
    queue_type: str        # "PRIORITY" hoặc "NORMAL"
    doctor_name: str
    scheduled_datetime: datetime
    consultation_fee: float
    is_paid: bool
    qr_code_base64: str   # QR code dùng để check-in
```

---

### 6. Backend — Tạo thêm Utility

#### [NEW] `core/queue_service.py`
Service sinh mã thứ tự hàng đợi:

```python
def generate_queue_number(prefix: str = "KT") -> str:
    """Sinh mã thứ tự dạng KT-001, KT-002... reset hàng ngày"""

def generate_booking_qr(appointment_id: str) -> str:
    """Tạo QR code base64 chứa link check-in"""
```

---

## Tóm tắt File Changes

| Trạng thái | Loại | File | Mô tả |
|:---|:---|:---|:---|
| ✅ Xong | Frontend | `src/app/booking/page.tsx` | Trang đặt lịch chính |
| ✅ Xong | Frontend | `src/app/booking/layout.tsx` | Layout riêng (không sidebar) |
| ✅ Xong | Frontend | `src/components/booking/BookingWizard.tsx` | Component stepper chính |
| ✅ Xong | Frontend | `src/components/booking/StepPatientInfo.tsx` | Bước 1: Thông tin bệnh nhân |
| ✅ Xong | Frontend | `src/components/booking/StepSelectService.tsx` | Bước 2: Chọn dịch vụ & bác sĩ |
| ✅ Xong | Frontend | `src/components/booking/StepSelectDateTime.tsx` | Bước 3: Chọn ngày giờ |
| ✅ Xong | Frontend | `src/components/booking/StepConfirmation.tsx` | Bước 4: Xác nhận & thanh toán |
| ✅ Xong | Frontend | `src/components/booking/BookingSuccess.tsx` | Màn hình thành công |
| ✅ Xong | Frontend | `src/hooks/use-booking.ts` | Hooks API booking |
| ✅ Xong | Frontend | `src/lib/api.ts` | Thêm `bookingAPI` & Fix lỗi gitignore |
| ✅ Xong | Frontend | `src/lib/constants.ts` | Thêm route `BOOKING` |
| ✅ Xong | Backend | `routers/public_booking.py` | Endpoints công khai |
| ✅ Xong | Backend | `schemas/public_booking.py` | Pydantic schemas |
| ✅ Xong | Backend | `models/appointment.py` | Thêm 6 trường mới + Fix lỗi migration/Alembic |
| ✅ Xong | Backend | `core/queue_service.py` | Service sinh mã QR + thứ tự |
| ✅ Xong | Backend | `main.py` | Include router mới |

---

## Verification Plan

### Automated Tests
1. **Frontend**: Chạy `npm run build` để kiểm tra TypeScript compile thành công
2. **Backend**: Chạy Alembic migration để kiểm tra schema DB mới
3. **E2E Flow**: Mở browser test flow 4 bước đặt lịch từ đầu đến cuối

### Manual Verification
1. Mở trang `/booking` trên Chrome DevTools ở chế độ **iPhone SE / iPhone 14 Pro** để kiểm tra responsive mobile-first
2. Thử đặt lịch với bệnh nhân mới → kiểm tra DB có tạo Patient + Appointment đúng
3. Kiểm tra QR code sinh ra có decode được đúng `appointment_id` không
4. Kiểm tra slot trống hiển thị chính xác (không cho đặt trùng giờ)
