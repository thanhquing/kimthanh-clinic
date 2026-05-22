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

**Requirements**: Node.js 18+, Python 3.10+, Git, Docker (optional)

```bash
# Clone the repo
git clone https://github.com/thanhquing/kimthanh-clinic.git
cd kimthanh-clinic

# Create environment file
cp backend/.env.example .env
```

### Option 1: Without Docker

```bash
# ---- Terminal 1: Backend ----
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload --port 8000

# ---- Terminal 2: Frontend ----
cd frontend
npm install
npm run dev
```

> **Note:** Frontend requires Node.js 18+. If you use nvm: `nvm use 18`

### Option 2: With Docker (Dev)

```bash
docker compose -f docker-compose.dev.yml up --build
```

This starts PostgreSQL, Redis, backend, and frontend automatically.
Code changes are **hot-reloaded** — edit files on your machine and both backend (uvicorn `--reload`) and frontend (Next.js dev server) will auto-update, no rebuild needed.

### Database Migrations

Whenever you pull new code with database changes, you need to run Alembic migrations to update your local database schema:

**If using Docker:**
```bash
docker compose -f docker-compose.dev.yml exec backend alembic upgrade head
```

**If running locally (Option 1):**
```bash
# Ensure your venv is activated
alembic upgrade head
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
