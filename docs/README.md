# 📚 Kimthanh Clinic — Project Knowledge Base

Thư mục này chứa toàn bộ kiến thức quan trọng của dự án Kimthanh Clinic, được tổ chức để bất kỳ AI model nào (Claude, ChatGPT, Gemini, etc.) cũng có thể tự tham khảo và hiểu được toàn bộ hệ thống.

## 📖 Mục lục

| File | Mô tả |
|------|-------|
| [`architecture.md`](./architecture.md) | Tổng quan kiến trúc hệ thống |
| [`modules.md`](./modules.md) | Chi tiết từng module (backend + frontend) |
| [`patterns.md`](./patterns.md) | Design patterns được sử dụng trong dự án |
| [`knowledge.md`](./knowledge.md) | Kiến thức quan trọng, conventions, best practices |
| [`api-overview.md`](./api-overview.md) | Tổng quan toàn bộ API endpoints |
| [`database-schema.md`](./database-schema.md) | Schema database chi tiết |
| [`frontend-architecture.md`](./frontend-architecture.md) | Kiến trúc frontend chi tiết |
| [`security-audit.md`](./security-audit.md) | 🔒 Báo cáo kiểm tra bảo mật toàn diện |

## 🚀 Cách sử dụng cho AI Models

Khi một AI model được giao nhiệm vụ làm việc với dự án này, hãy đọc các file theo thứ tự:

1. **`README.md`** (file này) — Hiểu cấu trúc docs
2. **`architecture.md`** — Nắm tổng quan toàn hệ thống
3. **`modules.md`** — Hiểu chi tiết từng module
4. **`knowledge.md`** — Nắm các conventions và patterns quan trọng
5. **`security-audit.md`** — Nắm các lỗ hổng bảo mật hiện tại và cách khắc phục
6. **Các file cụ thể** — Tùy theo nhiệm vụ (API, Database, Frontend)

## 📊 Tổng quan nhanh

- **Tên dự án:** Kimthanh Clinic — Clinic Management System
- **Backend:** FastAPI (Python 3.11+)
- **Frontend:** Next.js 14 + Tailwind CSS + TypeScript
- **Database:** SQLite (dev) → PostgreSQL (prod)
- **Authentication:** JWT + Role-based
- **Deployment:** Docker Compose