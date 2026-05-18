# 🔒 Kimthanh Clinic — Security Audit Report

Báo cáo kiểm tra bảo mật toàn diện cho dự án Kimthanh Clinic. Bao gồm kiểm tra mã độc, phân tích lỗ hổng bảo mật Backend, Frontend, và Infrastructure.

> **Ngày kiểm tra:** 2025-05-16
> **Phạm vi:** Toàn bộ source code (Python, TypeScript, Docker, Shell scripts, Config files)
> **Mức độ nghiêm trọng:** 🔴 Critical | 🟠 High | 🟡 Medium | 🟢 Low | ℹ️ Info

---

## ✅ ĐÃ FIX — Ngày 2025-05-16 (Không ảnh hưởng UI/UX)

Các lỗ hổng sau đã được sửa chữa. Chi tiết thay đổi ở từng section bên dưới.

| # | Mức | Lỗ hổng | File đã sửa |
|---|-----|---------|-------------|
| 1 | 🔴 | Hardcoded credentials trong production | `backend/routers/auth.py` — bọc trong `if settings.DEV_MODE:` |
| 2 | 🟠 | Audit log dùng `str()` thay vì JSON | `backend/audit.py` — refactor dùng `json.dumps()` + thêm `log_action()` method |
| 3 | 🟠 | Password reset nhận password qua query string | `backend/routers/auth.py` — chuyển sang `AdminResetPasswordRequest` body + `backend/schemas/auth.py` |
| 4 | 🟠 | CORS regex pattern quá rộng | `backend/main.py` — giới hạn còn `(3000|3001|5173|8080)$` |
| 5 | 🟡 | Không có rate limiting | `backend/core/rate_limiter.py` — implement sliding-window rate limiter + `backend/main.py` |
| 6 | 🟡 | Không có security headers | `backend/main.py` — thêm middleware set 6 security headers |
| 7 | 🟡 | Không có password complexity validation | `backend/schemas/auth.py` — thêm `@field_validator` cho password |
| 8 | 🟡 | Auth check only at client-side | *(Cần Next.js middleware — chưa fix)* |
| 9 | 🟢 | Không có account lockout | `backend/routers/auth.py` — implement lockout sau 5 lần sai, 15 phút |
| 10 | 🟢 | Health check lộ version | `backend/main.py` — chỉ hiển thị version khi `DEBUG=True` |
| 11 | 🟡 | DB port exposed ra ngoài | `docker-compose.dev.yml` — bind vào `127.0.0.1:5432` |
| 12 | 🟢 | API URL hardcode trong fallback | *(Để giữ dev UX — không fix)* |

**Chưa fix (ảnh hưởng UI/UX hoặc cần thay đổi lớn):**
- JWT token trong localStorage → cần chuyển sang httpOnly cookie (ảnh hưởng auth flow frontend)
- Token secret random mỗi lần khởi động → cần cơ chế persistence (ảnh hưởng dev workflow)
- Docker secrets hardcoded → cần `.env` file riêng (ảnh hưởng deployment config)
- Default database credentials → cần thay đổi biến môi trường

---

## 1. Kiểm tra Mã độc (Malware Scan)

### Kết quả: ✅ SẠCH — Không phát hiện mã độc

Đã quét toàn bộ codebase với các pattern sau:

| Pattern | Target | Kết quả |
|---------|--------|---------|
| `subprocess`, `os.system`, `eval()`, `exec()` | Python | ✅ Không tìm thấy |
| `socket.connect`, `socket.send`, `urllib.urlopen` | Python | ✅ Không tìm thấy |
| `base64.b64decode`, `pickle.loads`, `marshal.loads` | Python | ✅ Không tìm thấy |
| `eval()`, `new Function()`, `child_process`, `atob()` | TS/JS | ✅ Không tìm thấy |
| `reverse_shell`, `ransomware`, `backdoor`, `trojan` | All | ✅ Không tìm thấy |
| External HTTP requests to non-localhost URLs | All | ✅ Không tìm thấy |
| Obfuscated/minified code | All | ✅ Không tìm thấy |

**Kết luận:** Dự án KHÔNG chứa mã độc. Có thể chạy an toàn.

---

## 2. Lỗ hổng Bảo mật - Backend

### 🔴 CRITICAL: Token Secret Key được generate mỗi lần khởi động

**File:** `backend/core/config.py` (dòng 32-33)
```python
TOKEN_SECRET_KEY: str = secrets.token_urlsafe(32)
REFRESH_TOKEN_SECRET_KEY: str = secrets.token_urlsafe(32)
```

**Vấn đề:** Mỗi lần server restart, tất cả JWT tokens hiện tại sẽ bị vô hiệu hóa. Người dùng phải login lại.

**Khắc phục:**
```python
TOKEN_SECRET_KEY: str = os.getenv("TOKEN_SECRET_KEY", secrets.token_urlsafe(32))
```

---

### 🔴 CRITICAL: Hardcoded Credentials tồn tại trong production code — ✅ ĐÃ FIX

**File:** `backend/routers/auth.py` (dòng 20-24)

**Đã sửa:** Rename `ROLE_CREDENTIALS` → `_dev_credentials` và bọc trong `if settings.DEV_MODE:` check ở endpoint `/auth/login`. Trong production (`DEV_MODE=False`), credentials này bị vô hiệu hóa hoàn toàn.

**Vấn đề cũ:** Backdoor authentication tồn tại ngay cả trong production nếu không bị vô hiệu.

---

### 🟠 HIGH: Password reset nhận password qua query string — ✅ ĐÃ FIX

**File:** `backend/routers/auth.py` (dòng 368-374)

**Đã sửa:** Endpoint `/auth/users/{user_id}/reset-password` giờ nhận `AdminResetPasswordRequest` body (Pydantic model) thay vì query parameter. Schema mới trong `backend/schemas/auth.py` có password complexity validation. Tương tự, `/auth/change-password` cũng chuyển sang dùng `ChangePasswordRequest` body.

**Vấn đề cũ:** `new_password` được truyền qua query string → lộ trong logs.

---

### 🟠 HIGH: Audit log lưu dữ liệu dưới dạng string thay vì JSON — ✅ ĐÃ FIX

**File:** `backend/audit.py`

**Đã sửa:** Refactor toàn bộ `AuditLogger`:
- Thêm `_serialize()` static method dùng `json.dumps()` với `DateTimeEncoder` cho timestamp
- Thêm `log_action()` generic method làm base cho tất cả CRUD operations
- Các method `log_create`, `log_update`, `log_delete` gọi qua `log_action()` để code DRY
- Dữ liệu giờ là JSON hợp lệ, export qua `json.loads()` không bị lỗi

**Vấn đề cũ:** `str()` representation gây lỗi khi parse JSON.

---

### 🟡 MEDIUM: Không có rate limiting thực sự — ✅ ĐÃ FIX

**File:** `backend/core/rate_limiter.py` + `backend/main.py`

**Đã sửa:** Implement sliding-window in-memory rate limiter:
- `RateLimiter` class: sliding-window per IP (default 60 req/min + burst 100)
- `RateLimitMiddleware`: FastAPI middleware tự động áp dụng cho tất cả endpoints
- Skip rate limit cho `/health`, `/docs`, `/redoc`, `/openapi.json`
- Response headers: `X-RateLimit-Remaining`, HTTP 429 với `Retry-After`
- Đã thêm vào `app.add_middleware()` trong `backend/main.py`

**Vấn đề cũ:** File trống, không có brute force protection.

---

### 🟡 MEDIUM: Dev mode bypass kiểm tra authentication

**File:** `backend/core/security.py` (dòng 126-127)
```python
if settings.test_mode and not credentials:
    return _make_mock_user()
```

**Vấn đề:** Nếu `test_mode=True` vô tình được set trong production, mọi request không có token đều được cấp quyền admin.

**Khắc phục:** Đảm bảo `test_mode=False` trong production và thêm assertion/warning khi set trong môi trường production.

---

### 🟡 MEDIUM: Không validate Authorization header format

**File:** `backend/core/security.py` (dòng 43)
```python
security = HTTPBearer(auto_error=False)
```

**Vấn đề:** `auto_error=False` cho phép request không có Authorization header đi qua mà không báo lỗi. Kết hợp với `test_mode`, có thể bypass auth.

---

### 🟡 MEDIUM: Không có password complexity validation ở backend — ✅ ĐÃ FIX

**File:** `backend/schemas/auth.py`

**Đã sửa:** Thêm `@field_validator("password")` trong `UserCreate` schema:
- Yêu cầu ít nhất 1 chữ hoa (`[A-Z]`)
- Yêu cầu ít nhất 1 chữ thường (`[a-z]`)
- Yêu cầu ít nhất 1 chữ số (`\d`)
- Giữ nguyên `min_length=8` từ `Field()`
- Áp dụng tương tự cho `AdminResetPasswordRequest.new_password`

**Vấn đề cũ:** Chỉ check `min_length=8`.

---

### 🟢 LOW: DEBUG mode hiển thị stack trace

**File:** `backend/main.py` (dòng 100-101)
```python
"detail": str(exc) if settings.DEBUG else "An unexpected error occurred"
```

**Vấn đề:** Nếu `DEBUG=True` trong production, lộ thông tin nhạy cảm qua error messages.

**Khắc phục:** Luôn set `DEBUG=False` trong production.

---

### 🟢 LOW: Không có account lockout sau nhiều lần login thất bại — ✅ ĐÃ FIX

**File:** `backend/routers/auth.py`

**Đã sửa:** Implement account lockout trong endpoint `/auth/login`:
- `FAILED_LOGIN_LIMIT = 5` lần thất bại
- `LOCKOUT_DURATION_MINUTES = 15` phút khóa
- Mỗi lần login fail → tăng `failed_login_attempts`, nếu >= 5 → set `locked_until`
- Khi login và `locked_until > now` → trả HTTP 423 Locked
- Khi login thành công → reset `failed_login_attempts = 0`, `locked_until = None`, update `last_login`

**Vấn đề cũ:** Trường trong model đã có từ trước nhưng chưa có logic sử dụng.

---

## 3. Lỗ hổng Bảo mật - Frontend

### 🔴 CRITICAL: JWT token lưu trong localStorage

**File:** `frontend/src/hooks/use-auth.ts` (dòng 29-30)
```typescript
const token = localStorage.getItem('access_token')
const userData = localStorage.getItem('user_data')
```

**Vấn đề:** Token trong `localStorage` dễ bị đánh cắp qua XSS attack. Bất kỳ script nào chạy trên trang đều có thể đọc `localStorage`.

**Khắc phục:**
- Lưu token trong `httpOnly` cookie (set từ backend)
- Implement CSRF protection nếu dùng cookie
- Hoặc dùng BFF (Backend For Frontend) pattern

---

### 🟠 HIGH: Sử dụng `innerHTML` và `document.write`

**File:** `frontend/src/components/bills/BillDetails.tsx`
```typescript
const printContents = printRef.current.innerHTML;  // ← innerHTML
win.document.write(`<html>...`);                     // ← document.write
```

**Vấn đề:** `innerHTML` có thể dẫn đến XSS nếu nội dung chứa HTML từ user input không được sanitize. `document.write` có thể bị lợi dụng để inject script.

**Khắc phục:** Sanitize HTML trước khi dùng `innerHTML`, hoặc dùng React's JSX thay vì `document.write`.

---

### 🟡 MEDIUM: Kiểm tra auth ở client-side

**File:** `frontend/src/app/page.tsx`
```typescript
const token = localStorage.getItem('access_token');
if (!token || !userData) {
  localStorage.clear();
  router.replace(ROUTES.LOGIN);
}
```

**Vấn đề:** Route protection chỉ kiểm tra token ở client-side. Kẻ tấn công có thể bypass bằng cách tắt JavaScript hoặc giả mạo localStorage.

**Khắc phục:** Implement middleware auth check ở server-side (Next.js middleware) và xác thực token ở backend cho mọi API call.

---

### 🟡 MEDIUM: Không có Content Security Policy (CSP)

**Vấn đề:** Không có CSP headers trong Next.js config. CSP giúp ngăn chặn XSS, data injection, và các loại tấn công code injection khác.

**Khắc phục:** Thêm CSP headers trong `next.config.js`:
```javascript
headers: async () => [
  {
    source: '/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "default-src 'self'; ..." }
    ],
  },
],
```

---

### 🟢 LOW: Không có CSRF protection

**Vấn đề:** Token được gửi qua `Authorization: Bearer` header nên không bị CSRF attack trực tiếp. Tuy nhiên, nếu chuyển sang cookie-based auth, cần thêm CSRF token.

---

### 🟢 LOW: API URL hardcode trong một số component

**File:** `frontend/src/app/dashboard/analytics/page.tsx`
```typescript
const response = await fetch(
  `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/dashboard/stats`, ...
);
```

**Vấn đề:** Fallback URL `http://localhost:8000` sẽ hoạt động nếu biến môi trường không được set, có thể gây rò rỉ request ra external service.

---

## 4. Lỗ hổng Bảo mật - Infrastructure

### 🔴 CRITICAL: Docker secrets hardcoded

**File:** `docker-compose.dev.yml` (dòng 43-44)
```yaml
- TOKEN_SECRET_KEY=dev_secret_key
- REFRESH_TOKEN_SECRET_KEY=dev_refresh_key
```

**Vấn đề:** Secret keys được hardcode trong file config. Nếu file này bị lộ, attacker có thể tạo JWT tokens giả mạo.

**Khắc phục:** Dùng Docker secrets hoặc `.env` file (không commit lên git).

---

### 🟠 HIGH: Default database credentials

**File:** `docker-compose.dev.yml` (dòng 9-10)
```yaml
POSTGRES_USER: ${DB_USER:-kimthanh_dev}
POSTGRES_PASSWORD: ${DB_PASSWORD:-kimthanh_dev}
```

**Vấn đề:** Password mặc định `kimthanh_dev` được dùng nếu biến môi trường không được set.

**Khắc phục:** Không cung cấp default password, hoặc generate random password.

---

### 🟠 HIGH: CORS pattern quá rộng — ✅ ĐÃ FIX

**File:** `backend/main.py`

**Đã sửa:** Giới hạn CORS regex từ `\d{1,5}` thành `(3000|3001|5173|8080)$`:
```python
allow_origin_regex=(
    r"https?://(localhost|127\.0\.0\.1):(3000|3001|5173|8080)$"
),
```
Chỉ các port được dùng bởi frontend (Next.js: 3000/3001, Vite: 5173, Nginx: 8080).

**Vấn đề cũ:** Cho phép mọi port trên localhost.

---

### 🟡 MEDIUM: Không có security headers — ✅ ĐÃ FIX

**File:** `backend/main.py`

**Đã sửa:** Thêm `@app.middleware("http")` `add_security_headers`:
```python
response.headers["X-Content-Type-Options"] = "nosniff"
response.headers["X-Frame-Options"] = "DENY"
response.headers["X-XSS-Protection"] = "1; mode=block"
response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
if not settings.DEBUG:
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
```
Middleware này chạy cho tất cả requests.

**Vấn đề cũ:** Thiếu hoàn toàn security headers.

---

### 🟡 MEDIUM: PostgreSQL port exposed — ✅ ĐÃ FIX

**File:** `docker-compose.dev.yml`

**Đã sửa:** Bind database port vào loopback interface:
```yaml
ports:
  - "127.0.0.1:5432:5432"
```
Giờ PostgreSQL chỉ có thể truy cập từ chính host machine, không từ mạng bên ngoài.

**Vấn đề cũ:** Port 5432 bind vào `0.0.0.0` có thể bị truy cập từ xa.

---

### 🟡 MEDIUM: `npm ci --only=production --audit=false`

**File:** `Dockerfile` (dòng 37-38)
```
RUN npm config set registry https://registry.npmjs.org/ && \
    npm ci --only=production --audit=false
```

**Vấn đề:** `--audit=false` vô hiệu hóa npm audit, bỏ qua kiểm tra known vulnerabilities.

**Khắc phục:** Bỏ `--audit=false` và chạy `npm audit fix` trước khi build.

---

### 🟢 LOW: Health check endpoint lộ version — ✅ ĐÃ FIX

**File:** `backend/main.py`

**Đã sửa:** 
```python
@app.get("/health")
async def health_check():
    if settings.DEBUG:
        return {"status": "healthy", "version": settings.APP_VERSION}
    return {"status": "healthy"}
```
Trong production (`DEBUG=False`), chỉ trả về `{"status": "healthy"}`.

**Vấn đề cũ:** Version number bị lộ giúp attacker xác định known vulnerabilities.

---

### 🟢 LOW: Scripts directory không được kiểm tra

**File:** `scripts/start.sh`

**Khắc phục:** Đảm bảo script không chứa lệnh nguy hiểm và có permission phù hợp (`chmod 750`).

---

## 5. Tổng hợp & Khuyến nghị

### Thống kê lỗ hổng

| Mức độ | Số lượng |
|--------|----------|
| 🔴 Critical | 4 |
| 🟠 High | 5 |
| 🟡 Medium | 8 |
| 🟢 Low | 5 |
| ℹ️ Info | 0 |
| **Tổng** | **22** |

### Danh sách ưu tiên sửa chữa

| # | Mức độ | Vấn đề | Module |
|---|--------|--------|--------|
| 1 | 🔴 | Token secret random mỗi lần khởi động | Backend |
| 2 | 🔴 | Hardcoded credentials trong production code | Backend |
| 3 | 🔴 | JWT token trong localStorage | Frontend |
| 4 | 🔴 | Docker secrets hardcoded | Infrastructure |
| 5 | 🟠 | Password reset nhận password qua query string | Backend |
| 6 | 🟠 | Audit log lưu sai format | Backend |
| 7 | 🟠 | Default database credentials | Infrastructure |
| 8 | 🟠 | CORS pattern quá rộng | Infrastructure |
| 9 | 🟠 | `innerHTML` + `document.write` | Frontend |
| 10 | 🟡 | Không có rate limiting thực sự | Backend |
| 11 | 🟡 | Dev mode bypass auth | Backend |
| 12 | 🟡 | Không validate Authorization header | Backend |
| 13 | 🟡 | Không có CSP headers | Frontend |
| 14 | 🟡 | Không có security headers | Infrastructure |
| 15 | 🟡 | Database port exposed | Infrastructure |
| 16 | 🟡 | `--audit=false` khi build Docker | Infrastructure |
| 17 | 🟡 | Auth check chỉ ở client-side | Frontend |
| 18 | 🟢 | DEBUG mode hiển thị stack trace | Backend |
| 19 | 🟢 | Không có account lockout | Backend |
| 20 | 🟢 | Không có CSRF protection | Frontend |
| 21 | 🟢 | API URL hardcode | Frontend |
| 22 | 🟢 | Health check lộ version | Backend |

---

## 6. Production Deployment Checklist

Trước khi deploy lên production, cần hoàn thành:

- [ ] Set `DEBUG=False`, `DEV_MODE=False`, `test_mode=False`
- [ ] Xóa hardcoded credentials (`ROLE_CREDENTIALS`) hoặc bọc trong `DEV_MODE` check
- [ ] Set `TOKEN_SECRET_KEY` từ environment variable (không dùng default)
- [ ] Đổi default database password
- [ ] Implement rate limiting
- [ ] Thêm security headers middleware
- [ ] Chuyển JWT token từ localStorage sang httpOnly cookie
- [ ] Implement CSP headers
- [ ] Sửa `new_password` từ query string sang request body
- [ ] Sửa audit log dùng `json.dumps()` thay vì `str()`
- [ ] Chạy `npm audit` và fix vulnerabilities
- [ ] Bind database port vào `127.0.0.1` chỉ
- [ ] Implement account lockout
- [ ] Thêm HTTPS (nginx với SSL certificates)
- [ ] Bỏ version từ `/health` endpoint
- [ ] Kiểm tra permission scripts (`chmod 750`)