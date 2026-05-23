# 🏥 Thiết kế Hệ thống Đăng ký, Đặt lịch khám đa kênh & Quy trình vận hành thực tế phòng khám KimThanh Clinic

Tài liệu này đặc tả thiết kế, kiến trúc và quy trình vận hành thực tế của **KimThanh Clinic**, giúp nâng cấp hệ thống từ phần mềm quản lý nội bộ thành giải pháp y tế số toàn diện. Thiết kế này được tối ưu hóa cho mô hình phòng khám tư nhân: từ phòng khám quy mô nhỏ (1 bác sĩ làm chủ kết hợp với 1-2 dược sĩ kiêm nhiệm cả lễ tân và bán thuốc) cho đến quy mô vừa (2-5 bác sĩ, chia làm nhiều phòng khám nhỏ).

---

## 📌 1. Kiến trúc Hệ thống Tổng quan

Hệ thống hỗ trợ quy trình khép kín từ tiếp nhận đa kênh, tự động phân luồng hàng đợi thông minh dựa trên thanh toán, xếp hàng trước cửa phòng khám, cho đến phát thuốc và thanh toán một điểm.

```mermaid
graph TD
    subgraph 3 Phương thức Tiếp nhận (Multi-channel Intake)
        App[1. Web App - Bệnh nhân tự đặt] --> |Nhập thông tin & Triệu chứng| Q_Sort{Phân Loại Thanh Toán}
        Phone[2. Điện thoại - Tiếp tân đặt] --> |Tiếp tân nhập thông tin| Confirm_Now[Khám Ngay / Đóng Tiền Quầy]
        WalkIn[3. Tự đến - Walk-in] --> |Tiếp tân tiếp đón & Nhập hệ thống| Confirm_Now
    end

    subgraph Quy trình Phân luồng Hàng đợi (Smart Queue Engine)
        Q_Sort --> |Đã chuyển khoản VietQR| PQ[Hàng đợi Ưu tiên - Priority Queue]
        Q_Sort --> |Chưa thanh toán trước| NQ[Hàng đợi Bình thường - Normal Queue]
        Confirm_Now --> |Đóng tiền tại quầy| PQ
        NQ --> |Đến khám & Đóng tiền tại quầy| PQ
    end

    subgraph Xếp phòng khám & Thăm khám (Doctor Consultation)
        PQ --> |Tự động xếp phòng khám| Screen[Màn hình trước cửa: Hiển thị 5-10 số vào phòng chờ]
        Screen --> |Bác sĩ khám| EHR[Bệnh án điện tử & Kê đơn thuốc số]
    end

    subgraph Nhận thuốc & Thanh toán một điểm (One-Stop Pharmacy)
        EHR --> |Tự động chuyển đơn thuốc| Pharmacy[Quầy thuốc - Dược sĩ gọi tên]
        Pharmacy --> |Đóng tiền thuốc & Nhận thuốc| Patient_Out[Hoàn tất khám bệnh]
    end
```

---

## 🔑 2. Các Phân hệ Nghiệp vụ Thực tế Chi tiết

### 📦 Phân hệ A: Tiếp nhận Đa kênh linh hoạt (Multi-channel Intake)
Để phù hợp với thói quen của mọi đối tượng bệnh nhân, hệ thống hỗ trợ 3 phương thức đặt lịch đồng thời:
1.  **Đặt lịch qua Web App (Bệnh nhân chủ động):** Bệnh nhân truy cập cổng điện thoại di động công khai, tự nhập thông tin cá nhân, chọn chuyên khoa/bác sĩ, giờ khám và triệu chứng sơ bộ, sau đó bấm đặt lịch.
2.  **Đặt lịch qua Điện thoại (Tiếp tân hỗ trợ):** Bệnh nhân gọi điện trực tiếp đến hotline phòng khám. Tiếp tân (hoặc dược sĩ đa nhiệm) mở giao diện quản trị nhanh, nhập thông tin và đặt lịch trực tiếp trên hệ thống cho bệnh nhân.
3.  **Tự đến phòng khám (Walk-in):** Bệnh nhân trực tiếp đến quầy. Lễ tân nhập thông tin vào hệ thống và đăng ký khám ngay tại thời điểm đó.

### 📅 Phân hệ B: Động cơ Phân luồng Hàng đợi thông minh (Smart Payment-based Queue Engine)
Để giải quyết bài toán chống bùng lịch và tối ưu hóa thời gian chờ đợi của bệnh nhân đóng tiền trước, hệ thống chia làm 2 luồng hàng đợi:
*   **Hàng đợi Ưu tiên (Priority Queue):**
    *   **Đối tượng:** Bệnh nhân đặt lịch qua Web App và thực hiện chuyển khoản thanh toán cọc/phí khám trước qua VietQR/Ví điện tử.
    *   **Trải nghiệm:** Khi đến phòng khám, bệnh nhân chỉ cần quét mã QR check-in tự động tại Kiosk hoặc báo tiếp tân là được xếp thẳng vào **Hàng đợi ưu tiên** của bác sĩ (thời gian chờ cực ngắn).
*   **Hàng đợi Bình thường (Normal Queue):**
    *   **Đối tượng:** Bệnh nhân đặt lịch online nhưng chọn "Thanh toán sau tại phòng khám", bệnh nhân đặt qua điện thoại chưa đóng tiền, hoặc bệnh nhân tự đến khám (Walk-in).
    *   **Trải nghiệm:** Bệnh nhân xếp vào hàng đợi bình thường. (Nếu bệnh nhân đặt online không đến khám, lịch tự hủy sau thời gian cấu hình mà không ảnh hưởng phòng khám). Khi bệnh nhân đến khám, họ phải đóng tiền khám tại quầy tiếp tân. Ngay khi tiếp tân bấm "Xác nhận đã thu tiền", hệ thống tự động chuyển (upgrade) bệnh nhân đó sang **Hàng đợi ưu tiên** của bác sĩ để chờ khám.

### 🖥️ Phân hệ C: Điều phối phòng khám & Màn hình hiển thị số chờ
Để giữ trật tự và giảm áp lực đứng xếp hàng chen chúc trước cửa phòng bác sĩ:
*   **Màn hình hiển thị thông minh (Smart Room Screen):** Phía trước cửa mỗi phòng khám bác sĩ sẽ lắp đặt một màn hình hiển thị tự động kết nối với Redis Queue.
*   **Cơ chế gọi số:** Màn hình luôn hiển thị danh sách từ **5 đến 10 số thứ tự tiếp theo** được quyền vào khu vực ghế chờ trước cửa phòng khám để chuẩn bị gặp bác sĩ.
*   **Phân quyền quy mô phòng khám:**
    *   *Phòng khám nhỏ (1 bác sĩ làm chủ):* Chỉ cần 1 màn hình duy nhất hiển thị số chờ.
    *   *Phòng khám lớn (2-5 bác sĩ):* Phân chia tự động bệnh nhân theo chuyên khoa hoặc điều phối thông minh sang các phòng khám có lượng chờ ít hơn, hiển thị danh sách số chờ riêng biệt trước mỗi phòng.

### 💊 Phân hệ D: Quy trình Nhận thuốc & Thanh toán một điểm (One-Stop Pharmacy)
Đơn giản hóa thủ tục hành chính sau khám để bệnh nhân không phải xếp hàng nhiều lần:
1.  **Kê đơn số:** Sau khi khám xong, bác sĩ lưu bệnh án và kê đơn thuốc trực tiếp trên phần mềm. Đơn thuốc tự động được đẩy tức thời xuống máy tính của Quầy thuốc.
2.  **Chuẩn bị thuốc:** Dược sĩ tại quầy thuốc nhận được đơn, tiến hành soạn thuốc sẵn theo đơn.
3.  **Gọi tên & Thanh toán một điểm:** Dược sĩ nhấn gọi tên bệnh nhân theo số thứ tự thuốc. Bệnh nhân chỉ cần đi xuống quầy thuốc, nghe gọi tên, thanh toán tiền thuốc trực tiếp tại quầy thuốc và nhận thuốc ra về.
*   **Tối ưu hóa đa nhiệm cho phòng khám nhỏ (1 bác sĩ + 1-2 dược sĩ):**
    *   Dược sĩ đóng vai trò kép: Vừa làm tiếp đón lễ tân, thu tiền khám ở giai đoạn đầu, vừa chuẩn bị thuốc, thu tiền thuốc và phát thuốc ở giai đoạn cuối.
    *   Hệ thống cung cấp giao diện "Một màn hình" (Single-pane of glass) giúp dược sĩ dễ dàng thao tác chuyển đổi giữa quản lý tiếp nhận khám và xuất hóa đơn thuốc nhanh chóng.

---

## 💻 3. Đặc tả Kỹ thuật (Technical Specification)

### 🗄️ 3.1 Thiết kế Cơ sở dữ liệu Leads & Bảng Hàng Đợi thực tế

Bổ sung các bảng và trường dữ liệu để hỗ trợ luồng nghiệp vụ thực tế này:

#### 1. Cập nhật bảng `appointments` (Quản lý hàng đợi và thanh toán)
```sql
ALTER TABLE appointments ADD COLUMN booking_channel VARCHAR(20) DEFAULT 'WEB'; -- WEB, PHONE, WALK_IN
ALTER TABLE appointments ADD COLUMN is_paid BOOLEAN DEFAULT FALSE; -- Trạng thái đóng tiền khám ban đầu
ALTER TABLE appointments ADD COLUMN queue_type VARCHAR(20) DEFAULT 'NORMAL'; -- PRIORITY, NORMAL
ALTER TABLE appointments ADD COLUMN queue_number VARCHAR(10);
ALTER TABLE appointments ADD COLUMN check_in_time TIMESTAMP;
```

#### 2. Thêm bảng `demo_requests` (Lưu trữ đăng ký tư vấn & Báo giá từ Landing Page SaaS B2B)
```sql
CREATE TABLE demo_requests (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100),
    clinic_name VARCHAR(150) NOT NULL,
    clinic_size VARCHAR(50), -- Ví dụ: "1 bác sĩ (Chủ phòng khám + Dược sĩ)", "2-5 bác sĩ"
    specialization VARCHAR(100),
    preferred_date TIMESTAMP,
    status VARCHAR(30) DEFAULT 'NEW', -- NEW, CONTACTED, DEMO_SCHEDULED, WON, LOST
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

### 🌐 3.2 Thiết kế API Endpoints FastAPI

Các API phục vụ luồng khám thực tế và quản lý B2B Leads:

| Method | Endpoint | Quyền truy cập | Mô tả |
| :--- | :--- | :--- | :--- |
| **POST** | `/public/demo-requests` | Công khai | Đăng ký Demo/Nhận báo giá B2B dành cho bác sĩ |
| **POST** | `/public/booking/create` | Bệnh nhân | Đăng ký khám online từ Web App |
| **POST** | `/admin/appointments/walk-in` | Staff (Dược sĩ) | Đăng ký lịch khám trực tiếp tại quầy hoặc qua điện thoại |
| **POST** | `/admin/appointments/{id}/confirm-payment` | Staff (Dược sĩ) | Thu tiền khám tại quầy, tự động nâng cấp lịch lên hàng đợi PRIORITY |
| **GET** | `/admin/queue/room-display?doctor_id={id}` | Màn hình | Lấy danh sách 5-10 số chờ hiển thị trước cửa phòng khám |
| **GET** | `/admin/pharmacy/pending-prescriptions` | Staff (Dược sĩ) | Lấy danh sách các đơn thuốc đã kê chờ soạn và thu tiền |
| **POST** | `/admin/pharmacy/dispense` | Staff (Dược sĩ) | Xác nhận đóng tiền thuốc và đã phát thuốc cho bệnh nhân |

---

## 🏃‍♂️ 4. Kịch bản Trải nghiệm Nghiệp vụ Lý tưởng (Ideal Business Flow)

### 🩺 Kịch bản 1: Bệnh nhân đặt lịch khám qua Web App và đóng tiền trước (Priority Flow)
1. **Đặt lịch:** Bố/mẹ đặt lịch cho con trên Web App trên điện thoại -> Thanh toán VietQR 150k -> Nhận mã QR và số khám `KT-102` (Hàng đợi `PRIORITY`).
2. **Đến phòng khám:** Bố/mẹ đưa con đến phòng khám, quét QR tại quầy tiếp nhận -> Hệ thống tự động Check-in thành công.
3. **Chờ khám:** Màn hình trước phòng khám bác sĩ hiển thị số `KT-102` thuộc danh sách 5 số chờ tiếp theo. Bố/mẹ dắt con vào ghế ngồi chờ.
4. **Khám & Nhận thuốc:** Bác sĩ khám xong, kê đơn thuốc trên máy tính. Bố/mẹ dắt con xuống Quầy thuốc, Dược sĩ gọi tên "KT-102", bố/mẹ thanh toán tiền thuốc và nhận thuốc ra về.

### 📞 Kịch bản 2: Bệnh nhân tự đến khám hoặc đặt qua điện thoại (Normal Flow -> Priority)
1. **Tiếp nhận:** Bệnh nhân tự đến phòng khám. Dược sĩ kiêm lễ tân nhập thông tin vào máy -> Cấp số khám `KT-205` (Hàng đợi `NORMAL`).
2. **Thanh toán tại quầy:** Bệnh nhân đóng tiền khám 150k cho dược sĩ. Dược sĩ bấm xác nhận trên Dashboard -> Hệ thống tự động nâng cấp `KT-205` lên hàng đợi `PRIORITY`.
3. **Chờ khám & Khám:** Số `KT-205` xuất hiện trên màn hình LED trước phòng bác sĩ. Bác sĩ gọi vào khám và kê đơn trực tiếp trên EHR.
4. **Nhận thuốc một điểm:** Dược sĩ quầy thuốc soạn thuốc xong, gọi tên bệnh nhân `KT-205`. Bệnh nhân thanh toán tiền thuốc và nhận thuốc nhanh chóng tại quầy dược sĩ.

---

## 🏆 5. Tiến độ Hiện tại (Current Status)

### ✅ Đã hoàn thành (Giai đoạn 1)
1. **Thiết kế & Khởi tạo UI Đặt lịch:** Hoàn thành giao diện Đặt lịch khám trực tuyến (Booking Wizard 4 bước) thân thiện với mobile.
2. **Cập nhật CSDL:** Đã thêm các trường cần thiết (`booking_channel`, `is_paid`, `queue_type`, `queue_number`...) vào model `Appointment`.
3. **Backend API:** Đã tạo các endpoint API public (`/public/booking/*`) phục vụ tra cứu bác sĩ, tra cứu bệnh nhân cũ, và submit đặt lịch.
4. **Fix lỗi tích hợp (Integration Fixes):** Khắc phục thành công lỗi không track file `api.ts` (gitignore), cấu hình lại CORS, và sửa lỗi Alembic Database Migration trong môi trường Docker giúp việc deploy trơn tru.

### ⏳ Các việc còn tồn đọng (Pending Tasks)
1. **Quyết định luồng Thanh toán (Open Question):** Cần thống nhất tích hợp ngay thanh toán VietQR cho Hàng đợi Ưu tiên (Priority Queue) hay tạm thời chỉ hỗ trợ đặt lịch suông (Normal Queue).
2. **Dashboard Lễ tân:** Xây dựng màn hình quản lý lịch khám mới, cho phép lễ tân xác nhận thu tiền mặt tại quầy và chuyển trạng thái bệnh nhân sang hàng đợi ưu tiên.
3. **Màn hình gọi số (Smart Room Screen):** Triển khai giao diện màn hình TV/Tablet hiển thị danh sách 5-10 số chờ theo từng phòng khám.
4. **Quản lý Quầy thuốc (One-stop Pharmacy):** Hoàn thiện chức năng kê đơn từ bác sĩ và màn hình nhận/thanh toán thuốc cho dược sĩ.
5. **Landing Page B2B:** Xây dựng trang đích marketing (giới thiệu phần mềm) có form đăng ký `/public/demo-requests` dành cho các chủ phòng khám khác muốn mua giải pháp.

---

## 💰 6. Định hướng Thương mại hóa

Chiến lược biến sản phẩm này thành SaaS B2B có dòng tiền bền vững (Cloud subscription + Self-host license + Usage add-ons + Marketplace) được tách thành tài liệu riêng:

➡️ **Xem [docs/monetization-plan.md](monetization-plan.md)** — pricing, ICP, roadmap 4 giai đoạn, và các thay đổi kiến trúc cần có (multi-tenancy, billing, feature flags, license server).
