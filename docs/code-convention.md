# Kimthanh Clinic — Code Convention

> **Version:** 1.0  
> **Last updated:** 2026-05-22  
> **Scope:** Python backend (FastAPI) + Next.js frontend  
> **Audience:** Human developers and AI coding agents

---

## Table of Contents

1. [General Engineering Principles](#1-general-engineering-principles)
2. [Python / Backend Convention](#2-python--backend-convention)
3. [Next.js / Frontend Convention](#3-nextjs--frontend-convention)
4. [Shared Rules](#4-shared-rules)

---

## 1. General Engineering Principles

### 1.1 Core Values

| Priority | Principle |
|----------|-----------|
| 1 | **Simplicity** — prefer the simplest solution that works correctly |
| 2 | **Readability** — code is read 10× more than it is written |
| 3 | **Maintainability** — ease of future change beats cleverness |
| 4 | **Backward Compatibility** — never silently break existing consumers |
| 5 | **Minimal Invasive Changes** — small, safe, reversible steps |

### 1.2 Design Guidelines

- **DRY** — eliminate duplication, but only when the duplication is _accidental_ (same logic, same context). Do not DRY things that merely _look_ similar but represent different domain concepts.
- **SOLID** — apply practically. Not every module needs an abstract interface. Use Single Responsibility and Dependency Inversion where they reduce coupling; skip the rest when it adds boilerplate without value.
- **Composition over Inheritance** — prefer injecting behavior (functions, dependency arguments) over deep class hierarchies.
- **Predictable patterns** — when two modules do the same category of work, they should follow the same structural pattern (e.g., all routers follow the same CRUD flow).

### 1.3 Forbidden Anti-Patterns

- God modules that do everything
- Nested `try/except` swallowing errors silently
- Magic strings that differ across files for the same concept
- Copy-pasting 50+ lines instead of extracting a utility
- Premature optimization that obscures intent

---

## 2. Python / Backend Convention

### 2.1 Project Structure (Current)

```
backend/
├── main.py                  # FastAPI app entry point, middleware, routers
├── core/
│   ├── config.py            # Pydantic Settings (singleton `settings`)
│   ├── database.py          # SQLAlchemy engine, SessionLocal, get_db
│   ├── security.py          # Auth helpers, JWT, password hashing, role guards
│   ├── rate_limiter.py      # In-memory rate limiter middleware
│   ├── queue_service.py     # Queue number generation, QR generation
│   └── websocket.py         # WebSocket connection manager
├── models/
│   ├── __init__.py          # Re-exports all models + Base
│   ├── user.py
│   ├── patient.py           # includes is_active flag (TASK-AS-020)
│   ├── doctor.py
│   ├── appointment.py
│   ├── billing.py
│   └── medical_record.py
├── schemas/
│   ├── __init__.py          # Wildcard re-exports
│   ├── auth.py
│   ├── patient.py
│   ├── doctor.py
│   ├── appointment.py
│   ├── billing.py
│   ├── medical_record.py
│   ├── public_booking.py
│   ├── queue.py
│   ├── dashboard.py
│   └── common.py
├── routers/
│   ├── __init__.py
│   ├── auth.py
│   ├── patients.py
│   ├── doctors.py
│   ├── appointments.py
│   ├── billing.py
│   ├── dashboard.py
│   ├── medical_records.py
│   ├── public_booking.py
│   └── queue.py
├── exceptions.py            # Custom exception hierarchy
├── audit.py                 # AuditLogger class + query helpers
└── seeds/                   # Dev seed scripts (run as `python -m backend.seeds.<name>`)
    ├── __init__.py
    ├── seed_accounts.py     # 4 role accounts (admin/doctor/staff/super_owner)
    ├── seed_queue.py        # queue testing
    ├── seed_drugs.py        # drugs catalog
    └── seed_inventory.py    # inventory items
```

**Seed/migration placement:** one-off DB seed scripts live under `backend/seeds/`
(run as modules). Schema migrations live under `alembic/versions/`. Do not scatter
`seed_*.py` at the `backend/` root.

> Previous revisions of this doc referenced `backend/middleware.py`, `backend/logger.py`, and `backend/backup.py` as legacy modules. They have all been removed (see TASK-AS-031).

### 2.2 Typing

| Rule | Detail |
|------|--------|
| **Function signatures** | All public functions MUST have full type annotations (parameters + return type). |
| **Variables** | Annotate when the type is not obvious from the right-hand side. |
| **`Optional`** | Use `Optional[T]` (or `T | None` on Python 3.10+) explicitly. Never leave `None` implicit. |
| **`Any`** | FORBIDDEN in new code. Use concrete types, `dict[str, ...]`, or Pydantic models. |
| **Generic containers** | Use `list[T]`, `dict[K, V]` (lowercase) in Python ≥3.9. `from typing import List` only in existing code. |

### 2.3 Naming

| Entity | Convention | Example |
|--------|-----------|---------|
| File | `snake_case.py` | `public_booking.py` |
| Class | `PascalCase` | `AuditLogger`, `RateLimitMiddleware` |
| Function / Method | `snake_case` | `create_access_token`, `get_current_user` |
| Constant | `UPPER_SNAKE_CASE` | `FAILED_LOGIN_LIMIT`, `SLOT_DURATION_MINUTES` |
| Pydantic model | `PascalCase`, matching domain noun | `PatientCreate`, `Token`, `DashboardStats` |
| SQLAlchemy model | `PascalCase` singular | `Patient`, `Appointment` |
| Enum class | `PascalCase` + `Enum` suffix | `GenderEnum`, `AppointmentStatusEnum` |
| Router variable | `router` (one per module) | `router = APIRouter(...)` |

### 2.4 Imports

```python
# 1. Standard library
from datetime import datetime, timedelta
from typing import Optional, List

# 2. Third-party
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

# 3. Project (absolute from package root)
from backend import models, schemas
from backend.core import database, security
from backend.core.config import settings
```

- **Always use absolute imports** from `backend.*`.
- **Never use relative imports** except within `__init__.py` re-exports.
- **Never import from `_original.py`** files — these are deprecated snapshots.

### 2.5 API Structure (Router Convention)

Each router module MUST follow this pattern:

```python
from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from sqlalchemy.orm import Session
from backend import models, schemas
from backend.core import database
from backend.core import security as auth
from backend import audit

router = APIRouter(prefix="/resource", tags=["Resource Name"])

# POST   / → create
# GET    / → list (with pagination: skip, limit)
# GET    /{id} → get by primary key
# PUT    /{id} → update
# DELETE /{id} → delete
```

**Endpoint rules:**
- Use `response_model` on all endpoints returning data.
- Use `status_code=201` for creation endpoints.
- Use `status_code=204` for deletion endpoints that return no body.
- Pagination via `skip: int = 0, limit: int = 100` query params.
- Search/filter via `Optional` query params with `Query(None, description=...)`.

### 2.6 Database / ORM Patterns

- **PostgreSQL only.** SQLite URLs are rejected at startup ([backend/core/config.py](../backend/core/config.py)).
- **Schema is managed by Alembic.** The app's `lifespan` MUST NOT call `Base.metadata.create_all()`. In Docker dev, [scripts/dev-entrypoint.sh](../scripts/dev-entrypoint.sh) bootstraps fresh DBs from models then `alembic stamp head`; existing DBs run `alembic upgrade head`. See [docs/docker-review.md](docker-review.md).
- **New migrations MUST be idempotent.** Use `op.execute("CREATE INDEX IF NOT EXISTS ...")` / `ADD COLUMN IF NOT EXISTS` because `create_all()` may have applied the change first. For Postgres type changes, use raw `ALTER TABLE ... TYPE ... USING ...` (SQLAlchemy `alter_column` does not emit `USING`).
- **Session injection**: Always use `db: Session = Depends(database.get_db)`.
- **Never create raw sessions** outside the dependency system (except in scripts/seeds).
- **Commit strategy**: Router handles `db.commit()`. The `get_db` dependency rolls back on unhandled exceptions.
- **Querying**: Use SQLAlchemy ORM query API. No raw SQL strings in routers (raw SQL in Alembic migrations is fine).
- **Pagination**: Always apply `.offset(skip).limit(limit)` before `.all()`.
- **Existence checks**: Query → check `None` → raise `HTTPException(404)`.

```python
# ✅ Correct pattern
entity = db.query(models.Entity).filter(models.Entity.id == entity_id).first()
if not entity:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Entity not found")
```

### 2.7 Validation (Pydantic Schemas)

- All request bodies MUST use Pydantic schemas with `Field(...)` constraints.
- Passwords MUST be validated with complexity rules (uppercase, lowercase, digit).
- Phone numbers MUST be validated via `@field_validator`.
- Financial amounts MUST use `ge=0` constraints.
- Create schemas inherit from a `Base` schema; Update schemas use all `Optional` fields.
- Use `model_dump(exclude_unset=True)` for partial updates.

### 2.8 Exception Handling & Error Codes

All API responses use the `StandardResponse[T]` envelope:

```json
{ "success": true|false, "data": <payload>|null, "error_code": null|<int>, "message": null|"..." }
```

#### 2.8.1 Response helpers — always use these in routers

| Situation                              | Code                                             |
| -------------------------------------- | ------------------------------------------------ |
| Found data                             | `return R.ok(entity)`                            |
| No data found (not an error)           | `return R.empty()`                               |
| Business logic error                   | `raise AppError(E.CODE, "msg")`                  |
| Business error with custom HTTP status | `raise AppError(E.CODE, "msg", http_status=401)` |

**Never raise `HTTPException` directly in routers.** Use `AppError` for all business errors.  
**Never return HTTP 404 for missing data** — that means the endpoint doesn't exist. Use `R.empty()` (HTTP 200 + `error_code=2000`) for "record not found" cases.

#### 2.8.2 Error code ranges — `backend/core/error_codes.py`

| Range | Meaning |
|-------|---------|
| `2000–2999` | Success with no data (`EMPTY_RESULT = 2000`) |
| `4001–4009` | Authentication errors |
| `4010–4019` | Permission errors |
| `4020–4029` | Duplicate / conflict (unique constraint violations) |
| `4030–4039` | Validation errors |
| `4040–4049` | Business logic errors |
| `5000–5999` | Server / unexpected errors |

#### 2.8.3 Adding a new error — full checklist

When you need a new error condition, update **all four locations** in order:

1. **`backend/core/error_codes.py`** — add the integer constant in the correct range:
   ```python
   NEW_ERROR = 4044  # short description of when this fires
   ```

2. **`backend/routers/<router>.py`** — raise it:
   ```python
   raise AppError(E.NEW_ERROR, "Internal message for logs/debug")
   ```

3. **`frontend/src/lib/error-messages.ts`** — add the key mapping:
   ```typescript
   4044: 'error.newError',
   ```

4. **`frontend/src/lib/translations.ts`** — add the key in **both** `vi` and `en` sections:
   ```typescript
   // vi
   'error.newError': 'Mô tả lỗi bằng tiếng Việt.',
   // en
   'error.newError': 'Error description in English.',
   ```

Missing any of the four steps will cause either a broken key (`error.unknown` fallback) or untranslated text. Treat the checklist as atomic.

#### 2.8.4 Router response model

Every router endpoint must declare `response_model=schemas.StandardResponse[T]`:

```python
@router.get("/{id}", response_model=schemas.StandardResponse[schemas.Patient])
async def get_patient(id: int, db: Session = Depends(database.get_db)):
    patient = db.query(models.Patient).filter(models.Patient.id == id).first()
    if not patient:
        return R.empty()
    return R.ok(patient)
```

#### 2.8.5 Audit logging failures must not break the operation

```python
try:
    audit.AuditLogger.log_create(db, user_id, "resource", entity.id, data, request)
except Exception as exc:
    logger.error("Audit logging failed: %s", exc)

# ❌ Forbidden: silently swallowing
try:
    do_something()
except Exception:
    pass
```

### 2.9 Logging

- Use `logging.getLogger(__name__)` per module.
- `print()` statements are ONLY acceptable in `main.py` lifespan events and dev/seed scripts.
- In production code, use `logger.info()`, `logger.warning()`, `logger.error()`.
- Never log sensitive data (passwords, tokens, full patient records).

### 2.10 Authentication & Authorization

- **Auth flow**: JWT Bearer tokens via `python-jose`. Tokens carry `sub` (username), `user_id`, `role`.
- **Dependencies**: Use `Depends(security.get_current_active_user)` for authenticated endpoints.
- **Role guards**: Use `Depends(security.require_admin)`, `Depends(security.require_staff)`, etc.
- **Public endpoints**: No auth dependency (e.g., `/public/*` routes).
- **Dev mode bypass**: `test_mode` returns mock admin user when no credentials. MUST NOT be enabled in production.
- **Never put passwords/secrets in query strings** — always use request body.

### 2.11 Audit Logging

- All CUD (Create, Update, Delete) operations MUST call `AuditLogger.log_create/update/delete`.
- Login/logout events MUST be logged via `AuditLogger.log_login/log_logout`.
- Audit log failures MUST NOT break the main operation — wrap in try/except with logging.

### 2.12 Settings & Environment

- All configuration lives in `backend/core/config.py` as a Pydantic `Settings` class.
- Access via the singleton: `from backend.core.config import settings`.
- **Never use `os.getenv()` directly in application code** — add the setting to `config.py`.
- Secrets MUST have sane defaults for development but MUST be overridden in production.
- `.env` files are NOT committed to git.

### 2.13 Security Practices

| Practice | Status |
|----------|--------|
| Password hashing (bcrypt) | ✅ Implemented |
| JWT with expiration | ✅ Implemented |
| Account lockout after N failures | ✅ Implemented |
| Rate limiting (in-memory) | ✅ Implemented |
| Security headers (X-Frame-Options, etc.) | ✅ Implemented |
| CORS whitelist | ✅ Implemented |
| Input validation via Pydantic | ✅ Implemented |
| Audit trail | ✅ Implemented |
| No raw SQL | ✅ Enforced via ORM |
| Secrets not in query strings | ✅ Enforced |
| HSTS in production | ✅ Implemented |

### 2.16 Request Protection Rules

Every endpoint and form must be classified against three independent layers. Missing any layer is a bug, not a TODO.

#### Layers

| Layer | Mechanism | Where configured |
|---|---|---|
| **Global rate limit** | `RateLimitMiddleware` (100 req/min/IP) | `main.py` — applies to all routes automatically |
| **Per-endpoint rate limit** | `check_*_rate_limit` FastAPI `Depends` | `backend/core/rate_limiter.py` + wired in each router |
| **Bot / human verification** | Cloudflare Turnstile `check_turnstile` FastAPI `Depends` | `backend/core/turnstile.py` + wired in each router |

The global middleware covers everything. Per-endpoint RL and Turnstile must be added **manually** per the table below.

#### Protection matrix — current rules

| Endpoint | Per-endpoint RL | Turnstile | Limiter constant | Notes |
|---|---|---|---|---|
| `POST /auth/login` | ✅ 5/min/IP | ✅ | `_login_limiter` | Brute-force protection |
| `POST /public/booking/create` | ✅ 10/min/IP | ✅ | `_booking_limiter` | Primary write endpoint |
| `POST /public/patient-lookup` | ✅ 20/min/IP | ❌ | `_lookup_limiter` | Prevent phone enumeration |
| `GET /public/payments/intent/{id}` | ✅ 60/min/IP | ❌ | `_intent_poll_limiter` | FE polling, GET so no Turnstile |
| `POST /public/leads` | ✅ 5/10min/IP | ✅ | `_leads_limiter` | Contact/spam form |
| `GET /public/specializations` | global only | ❌ | — | Read-only catalog, low risk |
| `GET /public/doctors` | global only | ❌ | — | Read-only catalog, low risk |
| `GET /public/slots` | global only | ❌ | — | Read-only, changes with bookings |

#### Rules for new endpoints / forms

**Backend — when to add per-endpoint RL:**
- Any `POST`/`PUT`/`DELETE` on a public (unauthenticated) route → **required**.
- Any endpoint that queries PII by user-supplied input (phone, email, ID) → **required**.
- Polling / read endpoints that clients call in a loop → **required** (set limit ≥ expected call rate × 2).
- `GET` read-only catalog data (no PII, no write) → global middleware is sufficient.

**Backend — when to add Turnstile:**
- Any public `POST` that **creates data or triggers a side-effect** (booking, lead, password reset) → **required**.
- Polling / read-only `GET` → **never** (Turnstile is invisible widget, not suitable for polling).
- Authenticated endpoints (dashboard) → **never** (user already proved identity via JWT).

**Frontend — rules matching backend:**
- Every form that hits a Turnstile-protected endpoint MUST render `<TurnstileWidget>` and disable its submit button until `turnstileToken !== null`.
- Reset `turnstileToken` to `null` on every submit error (forces re-verification).
- Polling hooks (`useEffect` + `setInterval`) must check a terminal condition and clear the interval: `if status !== 'pending' → clearInterval`.

#### Adding a new limiter — checklist

1. Add `_<name>_limiter = _make_limiter(N, window_seconds, "<prefix>")` in `rate_limiter.py`.
2. Add `def check_<name>_rate_limit(request: Request) -> None` using `_raise_429(msg)`.
3. Wire `_rl: None = Depends(check_<name>_rate_limit)` into the router endpoint.
4. Add a row to the **Protection matrix** table above.
5. If the endpoint is also Turnstile-protected, wire `_ts: None = Depends(check_turnstile)` and add `<TurnstileWidget>` in the corresponding FE form.

---

### 2.14 Async Usage

- All router endpoints are declared `async def` for consistency.
- Database operations use synchronous SQLAlchemy (no `async` session). This is acceptable with `SQLAlchemy + sync engine`.
- WebSocket handlers use native `async`.
- Do NOT mix sync and async DB sessions — stick with the sync pattern.

### 2.15 Testing

- Tests live in `backend/tests/`.
- Test files follow `test_<module>.py` naming.
- Use pytest + FastAPI `TestClient`.
- Tests MUST NOT modify the production database — use test fixtures.

---

## 3. Next.js / Frontend Convention

### 3.1 Project Structure (Current)

```
frontend/src/
├── app/                     # Next.js App Router pages
│   ├── layout.tsx           # Root layout (providers, global CSS)
│   ├── page.tsx             # Landing / redirect page
│   ├── globals.css          # Global styles + design tokens
│   ├── auth/
│   │   └── login/page.tsx
│   ├── dashboard/
│   │   ├── layout.tsx       # Dashboard layout (sidebar + header)
│   │   ├── page.tsx         # Main dashboard
│   │   ├── patients/
│   │   ├── doctors/
│   │   ├── appointments/
│   │   ├── billing/
│   │   ├── consultation/
│   │   ├── records/
│   │   ├── inventory/
│   │   ├── analytics/
│   │   └── system/
│   ├── booking/             # Public booking flow
│   └── display/             # Queue display (TV screens)
├── components/
│   ├── ui/                  # Reusable primitives (Button, Input, Card, etc.)
│   ├── layout/              # Layout components (Header, Sidebar, DashboardStats)
│   ├── providers/           # Context providers (Theme, Query)
│   ├── Patients/
│   ├── doctors/
│   ├── appointments/
│   ├── bills/
│   ├── booking/
│   ├── charts/
│   ├── consultation/
│   ├── forms/
│   ├── inventory/
│   └── records/
├── hooks/                   # Custom React hooks
│   ├── use-auth.ts
│   ├── use-patients.ts
│   ├── use-doctors.ts
│   ├── use-booking.ts
│   ├── use-queue-websocket.ts
│   └── use-language.tsx
├── lib/                     # Utilities and API client
│   ├── api.ts               # Axios-based API client + endpoint definitions
│   ├── constants.ts         # Route constants
│   ├── translations.ts      # i18n translations
│   └── utils.ts             # cn(), formatDate()
├── types/
│   └── api.ts               # TypeScript interfaces for API data
└── __tests__/               # Jest tests
```

### 3.2 Server vs Client Components

- **Default to Server Components** for pages that only fetch and display data.
- Use `'use client'` directive ONLY when the component uses: `useState`, `useEffect`, `useRef`, event handlers, browser APIs (`localStorage`, `window`), or third-party client-only libraries.
- **Providers** (`ThemeProvider`, `QueryProvider`, `LanguageProvider`) are client components and wrap the app in `layout.tsx`.
- **Pages** in `app/` are typically client components because they use hooks for data fetching and state.

### 3.3 Folder & File Naming

| Entity | Convention | Example |
|--------|-----------|---------|
| Page file | `page.tsx` (Next.js convention) | `app/dashboard/patients/page.tsx` |
| Layout file | `layout.tsx` | `app/dashboard/layout.tsx` |
| Component file | `PascalCase.tsx` | `PatientList.tsx`, `DashboardStats.tsx` |
| Hook file | `use-kebab-case.ts(x)` | `use-auth.ts`, `use-language.tsx` |
| Utility file | `kebab-case.ts` or `camelCase.ts` | `api.ts`, `utils.ts` |
| Type file | `kebab-case.ts` | `api.ts` (in `types/`) |
| Component directory | `PascalCase` or `kebab-case` | `Patients/`, `ui/` |

> **Note:** Current codebase has inconsistent directory casing (`Patients/` vs `doctors/`). New directories MUST use **lowercase** (e.g., `patients/`).

### 3.4 TypeScript & Type Safety

| Rule | Detail |
|------|--------|
| **`any` is FORBIDDEN in new code** | Replace with concrete types, generics, or `unknown`. |
| **Existing `any`** | Replace incrementally, file by file. |
| **API response types** | All API calls MUST use typed interfaces from `types/api.ts`. |
| **Hook return types** | All custom hooks MUST have explicitly typed state interfaces. |
| **Component props** | Use `interface Props { ... }` or inline types. Never `any`. |
| **Event handlers** | Use proper React event types: `React.ChangeEvent<HTMLInputElement>`, etc. |
| **`as` casts** | Minimize. Only use when type narrowing is truly needed. |

### 3.5 API Integration

- All API calls go through the centralized `lib/api.ts` module.
- The Axios instance includes:
  - Base URL from `NEXT_PUBLIC_API_URL` env var.
  - Request interceptor that attaches Bearer token from `localStorage`.
  - Response interceptor that redirects to login on 401.
- **Pattern**: API client objects (`patientsAPI`, `doctorsAPI`, etc.) group related calls.
- **Public endpoints** (booking) use a separate `axios` instance without auth interceptors.

```typescript
// ✅ Correct: use typed API client
const patients = await patientsAPI.getAll({ search: query })

// ❌ Forbidden: raw fetch/axios outside api.ts
const res = await fetch('/api/patients')
```

### 3.6 Hooks

- CRUD hooks (`usePatients`, `useDoctors`) follow a consistent pattern:
  - Internal state: `{ items[], isLoading, error, totalCount }`
  - Return: `{ ...state, fetch, create, update, delete, getById, clearError }`
  - Auto-fetch on mount via `useEffect`.
- **Auth hook** (`useAuth`): Manages token storage, login/logout, auth state checking.
- All hooks use `useCallback` for stability to prevent infinite re-render loops.

### 3.7 State Management

- **Local state**: `useState` for component-local state.
- **Data fetching**: Custom hooks wrapping Axios calls (current pattern). Consider migrating to React Query (`@tanstack/react-query`) which is already a dependency.
- **Global state**: Zustand is a dependency but usage is minimal. Prefer React Query for server state and Zustand only for truly global client state.
- **Auth state**: Managed via `useAuth` hook + `localStorage`.

### 3.8 Styling

- **TailwindCSS** is the primary styling system (v3.4).
- **Design tokens** are defined as CSS custom properties in `globals.css`.
- Use `cn()` utility (from `lib/utils.ts`) for conditional class merging.
- Component libraries: Radix UI primitives for Dialog, DropdownMenu, Tabs, Tooltip, Label.
- Animations: Framer Motion for page transitions; `tailwindcss-animate` for utility animations.
- **Never use inline styles** unless dynamically computed (e.g., chart dimensions).

### 3.9 Form Handling

- Use `react-hook-form` + `zod` for form validation.
- Form state lives inside the component using the form.
- Validation schemas should be colocated with the form component or in a shared schema file.

### 3.10 Error Handling

- API errors: Catch in hooks, set `error` state, display via toast (`react-hot-toast`) or inline.
- Loading states: Every data-fetching component MUST show a loading indicator.
- Empty states: Every list component MUST handle the empty data case.
- **Never show raw error objects to users** — extract `message` or provide a fallback.

### 3.11 Environment Variables

- Client-accessible env vars MUST be prefixed with `NEXT_PUBLIC_`.
- Currently used: `NEXT_PUBLIC_API_URL`.
- **Never expose secret keys on the client**.
- Access via `process.env.NEXT_PUBLIC_*` — no wrapper needed.

### 3.12 Performance

- Use `React.memo` for expensive list item components.
- Use `useCallback` / `useMemo` when passing callbacks or computed values as props.
- Avoid importing entire icon libraries — import individual icons from `lucide-react`.
- Lazy-load heavy pages/components with `next/dynamic` when appropriate.

### 3.13 Accessibility

- All interactive elements MUST have `aria-label` or visible label text.
- Use semantic HTML elements (`<button>`, `<nav>`, `<main>`, `<aside>`).
- Radix UI components provide built-in accessibility — do NOT override with custom implementations.
- Color contrast MUST meet WCAG 2.1 AA standards.

### 3.14 Security (Frontend)

| Practice | Rule |
|----------|------|
| Token storage | `localStorage` (current). Never expose in URL. |
| No `dangerouslySetInnerHTML` | ✅ Not used. Keep it that way. |
| API secrets | Never in client bundle. Only `NEXT_PUBLIC_*` vars. |
| Auth redirect | 401 interceptor clears tokens and redirects to login. |
| CSRF | Not applicable (Bearer token auth, no cookies for auth). |
| Input sanitization | Backend validates; frontend shows validated data. |

---

## 4. Shared Rules

### 4.1 Commit Standards

```
<type>(<scope>): <short description>

<optional body>

<optional footer>
```

**Types:** `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `style`, `perf`, `security`  
**Scopes:** `backend`, `frontend`, `auth`, `patients`, `doctors`, `appointments`, `billing`, `booking`, `queue`, `infra`

```
feat(booking): add patient phone lookup endpoint
fix(auth): prevent lockout check on dev credentials
refactor(frontend): replace any types in api.ts
security(backend): move password from query param to request body
```

### 4.2 TODO Policy

- `TODO` comments are acceptable for known incomplete work.
- Format: `# TODO: <description> — <owner or ticket if available>`
- TODOs MUST NOT remain for > 2 sprints without resolution.
- TODOs about security issues are FORBIDDEN — those must be immediate tasks.

### 4.3 Comments Policy

- **Do NOT comment obvious code** (e.g., `# increment counter` above `counter += 1`).
- **DO comment**: business logic rationale, non-obvious algorithm decisions, workaround reasons.
- Docstrings: Required on all public functions and classes. Use the format already in the codebase:
  ```python
  def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
      """Create a JWT access token using python-jose."""
  ```
- JSDoc/TSDoc: Optional but encouraged for exported hooks and API functions.

### 4.4 Documentation Policy

- API documentation is auto-generated via FastAPI's OpenAPI `/docs` endpoint.
- Architecture documentation lives in `/docs/`.
- Update `/docs/` whenever structural changes occur (new routers, new modules).

### 4.5 Refactor Policy

1. **No big-bang refactors.** Split into small, reviewable PRs.
2. **No changing API response shapes** without versioning or migration plan.
3. **No renaming public routes** without frontend coordination.
4. **Test before and after** — if tests exist, they must pass both before and after.
5. **Dead code removal** is always safe and encouraged.
6. **_original.py files** are deprecated snapshots — NEVER import from them, safe to delete.

### 4.6 AI Agent Execution Guidelines

When an AI agent is executing tasks from the refactor plan:

1. **Read the task completely** before writing any code.
2. **Check the Safety Constraints** — these are non-negotiable.
3. **Follow existing patterns** — look at how similar code is structured in the same file/module.
4. **Run validation steps** listed in "Suggested Validation" before marking complete.
5. **Do NOT introduce new patterns** unless the task explicitly says to.
6. **Do NOT refactor adjacent code** that is not part of the task scope.
7. **Mark task as DONE only after** all acceptance criteria are verified.

### 4.7 Deterministic Coding Rules

To ensure any AI agent produces ~90% similar output:

1. **Follow the naming conventions exactly** — no creative alternatives.
2. **Follow the import order** defined in §2.4.
3. **Follow the router pattern** defined in §2.5.
4. **Follow the hook pattern** defined in §3.6.
5. **Use the exact error message format** already in the codebase (lowercase, specific).
6. **When adding a new schema**, mirror the Base/Create/Update/Read pattern.
7. **When adding a new router**, mirror the closest existing router.
8. **When adding a new server-state hook**, build it on top of [hooks/use-resource.ts](../frontend/src/hooks/use-resource.ts) (`createResourceHooks(api, qk.<resource>)`) — never write `useEffect + fetch` loops. See [hooks/use-patients.ts](../frontend/src/hooks/use-patients.ts) as the canonical example. Register the query key in [lib/query-keys.ts](../frontend/src/lib/query-keys.ts).

---

> **This document reflects the existing codebase as of 2026-05-22.**  
> It is NOT aspirational — it describes the actual conventions in use, with practical improvements where noted.
