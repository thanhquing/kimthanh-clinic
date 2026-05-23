# 🏥 Kimthanh Clinic

> 🤖 **AI agents (Claude, Cursor, Copilot, Cline, …): read [CLAUDE.md](CLAUDE.md) first** — it tells you which docs to load before doing any work in this repo.

[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

![Demo](demo.gif)

Open source hospital management system.
Built to replace 💰 expensive, outdated enterprise software.
Free forever, fully self-hostable, no vendor lock-in.

---

## ✨ Why Kimthanh Clinic

Hospitals and clinics often pay 5 figures a year for slow, clunky software.
Kimthanh Clinic is built to give them a modern, reliable alternative without the cost.
It has all the core modules you need to run a hospital.

---

## 🛠 Features

* 🧑‍⚕️ Full patient, doctor, appointment, billing, inventory, and admin modules
* 🔐 Role-based access control and secure authentication
* 📊 Real-time dashboards and activity tracking
* 📱 Works on desktop, tablet, and mobile
* 💾 100% self-hostable, you own your data

---

## 💻 Tech Stack

**Frontend**: Next.js 14, Tailwind CSS, TypeScript
**Backend**: FastAPI, PostgreSQL, SQLAlchemy
**Auth**: JWT, RBAC
**Other**: Framer Motion, Pydantic, bcrypt

---

## 🚀 Quick Start

**Requirements**: Docker + Docker Compose. (For non-Docker dev: Node.js 18+, Python 3.10+, a running PostgreSQL 16.)

```bash
git clone https://github.com/thanhquing/kimthanh-clinic.git
cd kimthanh-clinic
cp backend/.env.example .env   # optional — sane dev defaults exist
```

### Option 1: With Docker (recommended)

```bash
docker compose -f docker-compose.dev.yml up --build
```

This brings up PostgreSQL 16, Redis 7, the FastAPI backend, and the Next.js frontend. Code changes are **hot-reloaded** on both sides. The backend container's entrypoint ([scripts/dev-entrypoint.sh](scripts/dev-entrypoint.sh)) bootstraps the schema and runs Alembic automatically — **no manual migration step needed**.

To reset the DB (loses data):

```bash
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up
```

See [docs/docker-review.md](docs/docker-review.md) for full container startup flow.

### Option 2: Without Docker (local dev)

You must point `DATABASE_URL` at a **PostgreSQL** instance — SQLite is not supported.

```bash
# ---- Terminal 1: Backend ----
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgresql://kimthanh_dev:kimthanh_dev@localhost:5432/kimthanh_dev
alembic upgrade head
uvicorn backend.main:app --reload --port 8000

# ---- Terminal 2: Frontend ----
cd frontend
nvm use 18    # or any Node ≥ 18.17
npm install
npm run dev
```

### When you change models

```bash
docker compose -f docker-compose.dev.yml exec backend \
  alembic revision --autogenerate -m "your description"
# Edit the generated file, then restart backend → entrypoint applies it.
```

### Access

| Service | URL |
|---------|-----|
| Frontend | [http://localhost:3000](http://localhost:3000) |
| Backend API | [http://localhost:8000](http://localhost:8000) |
| API Docs (Swagger) | [http://localhost:8000/docs](http://localhost:8000/docs) |
| API Docs (ReDoc) | [http://localhost:8000/redoc](http://localhost:8000/redoc) |

### Demo Login

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `admin123` |
| Doctor | `doctor` | `doctor123` |
| Staff | `staff` | `staff123` |

---

## 📜 License

MIT License — free to use, modify, and share.

---

## ❤️ Support

If you believe in open healthcare software, share it with others.
Every clinic that uses Kimthanh Clinic instead of a closed, overpriced system is a win.
