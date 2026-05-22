# Kimthanh Clinic — Refactor Plan

> **Version:** 1.0  
> **Created:** 2026-05-22  
> **Last updated:** 2026-05-22  
> **Goal:** Incremental, safe improvements to code quality, type safety, security, and maintainability.

---

## Table of Contents

- [Status Legend](#status-legend)
- [Group 1 — Critical Security](#group-1--critical-security)
- [Group 2 — Critical Stability](#group-2--critical-stability)
- [Group 3 — Type Safety](#group-3--type-safety)
- [Group 4 — Code Duplication](#group-4--code-duplication)
- [Group 5 — Architecture Consistency](#group-5--architecture-consistency)
- [Group 6 — Performance](#group-6--performance)
- [Group 7 — DX Improvements](#group-7--dx-improvements)
- [Group 8 — Testing](#group-8--testing)
- [Group 9 — Documentation](#group-9--documentation)
- [Group 10 — Low Priority Cleanup](#group-10--low-priority-cleanup)

---

## Status Legend

| Status | Meaning |
|--------|---------|
| `TODO` | Not started |
| `PROGRESS` | Work in progress |
| `DONE` | Completed and verified |
| `BLOCKED` | Waiting on dependency or decision |

---

## Group 1 — Critical Security

---

### TASK-001 — Hardcode Dev Credentials Security Risk

**STATUS: DONE**

#### Problem

- In `backend/routers/auth.py` (lines 24-28), hardcoded dev credentials exist:
  ```python
  _dev_credentials = {
      "admin": "admin123",
      "doctor": "doctor123",
      "staff": "staff123",
  }
  ```
- These are gated behind `settings.DEV_MODE`, but `DEV_MODE` defaults to `True` in `config.py` (line 13).
- If deployed without explicitly setting `DEV_MODE=false`, anyone can authenticate with `admin/admin123`.
- The dev login path (lines 108-130) bypasses all security: no lockout checking, no audit logging, no real user verification.

#### Objective

- Dev credentials MUST be completely disabled unless **both** `DEV_MODE=True` **and** `DEBUG=True` are set.
- Add a startup warning log when dev credentials are active.
- Ensure production deployments cannot accidentally enable dev credentials.

#### Required Changes

**File: `backend/routers/auth.py`**
- Change the gate from `if settings.DEV_MODE:` to `if settings.DEV_MODE and settings.DEBUG:`.
- Add `logger.warning("⚠️ DEV CREDENTIALS ARE ACTIVE — DO NOT USE IN PRODUCTION")` at module level when active.
- Add a comment block explaining the security implications.

**File: `backend/core/config.py`**
- Change `DEV_MODE: bool = True` default to `DEV_MODE: bool = False`.
- Change `DEBUG: bool = True` default to `DEBUG: bool = False`.
- Ensure `.env` file explicitly sets them for development.

**File: `.env`**
- Already has `DEV_MODE=true` and `DEBUG=true` — no change needed.

#### Acceptance Criteria

- With no `.env` file and no env vars set, dev credentials do NOT work.
- With `DEV_MODE=true` and `DEBUG=true` in `.env`, dev credentials still work for local development.
- A warning is logged at startup when dev credentials are active.
- Existing login flow for real users is unaffected.

#### Safety Constraints

- Do NOT change the dev credential values or remove the feature entirely — it is needed for development.
- Do NOT change the login API response shape.
- Do NOT change any other auth endpoints.

#### Suggested Validation

- Start backend without `.env` → attempt login with `admin/admin123` → expect 401.
- Start backend with `.env` → attempt login with `admin/admin123` → expect success.
- Check startup logs for warning message.
- Run `backend/tests/test_auth.py`.

#### Dependencies

None.

---

### TASK-002 — Secret Keys Have Unsafe Defaults

**STATUS: DONE**

#### Problem

- In `backend/core/config.py` (lines 32-33):
  ```python
  TOKEN_SECRET_KEY: str = secrets.token_urlsafe(32)
  REFRESH_TOKEN_SECRET_KEY: str = secrets.token_urlsafe(32)
  ```
- These generate **random** keys at each startup, meaning tokens from previous sessions become invalid after restart.
- However, in `.env` (lines 27-28), weak static dev keys are set:
  ```
  TOKEN_SECRET_KEY=dev-token-secret-key-change-in-production
  REFRESH_TOKEN_SECRET_KEY=dev-refresh-secret-key-change-in-production
  ```
- The `.env` validator (line 103-106) checks `len(v) >= 32` but these dev keys are exactly 47 and 51 chars, passing validation.
- In production, if `.env` is missing, random keys work but cause token invalidation on restart.

#### Objective

- Add a startup check that **warns** when using dev-default keys.
- Add validation that production deployments MUST use non-default keys.
- The random-on-missing behavior is acceptable as a safe fallback.

#### Required Changes

**File: `backend/core/config.py`**
- Add a `@validator` for `TOKEN_SECRET_KEY` and `REFRESH_TOKEN_SECRET_KEY` that:
  - Warns (via logger) if the key contains "dev-" or "change-in-production".
  - In non-debug mode, raises ValueError if the key looks like a dev default.

**File: `backend/main.py`**
- In the lifespan startup, add a check: if `settings.DEBUG is False` and keys look like dev defaults, log a `CRITICAL` warning.

#### Acceptance Criteria

- Dev environment: startup succeeds with dev keys, warning logged.
- Production environment: startup fails or logs CRITICAL if dev keys are detected.

#### Safety Constraints

- Do NOT change the key format or JWT algorithm.
- Do NOT change the Settings class API surface.

#### Suggested Validation

- Start with dev keys + `DEBUG=true` → startup succeeds with warning.
- Start with dev keys + `DEBUG=false` → expect error or critical log.
- All existing auth tests pass.

#### Dependencies

None.

---

### TASK-003 — Unauthenticated Dashboard Dev Endpoint

**STATUS: DONE**

#### Problem

- `backend/routers/dashboard.py` has a `/dashboard/stats/dev` endpoint (line 52) with NO authentication.
- This returns mock data currently, but the pattern is dangerous — it sets a precedent for unprotected endpoints.
- Additionally, `main.py` has multiple unauthenticated endpoints: `/test`, `/test/patients`, `/dev/patients`, `/dev/doctors`, `/patients/simple`, `/doctors/simple` (lines 130-342) that return mock/test data.

#### Objective

- Gate all `/dev/*`, `/test/*`, and `*/simple` endpoints behind `DEV_MODE and DEBUG` check.
- Return 404 when these endpoints are not available (not 403, to avoid revealing endpoint existence).

#### Required Changes

**File: `backend/routers/dashboard.py`**
- Add a dependency or startup check that disables `/dashboard/stats/dev` unless `DEV_MODE and DEBUG`.
- Option A: Add `include_in_schema=False` and check settings in the handler body.
- Option B: Conditionally include the route only in dev mode.

**File: `backend/main.py`**
- Wrap all test/dev endpoints (lines 130-342) in an `if settings.DEV_MODE and settings.DEBUG:` block.
- Move the endpoints to a separate section clearly labeled as dev-only.

#### Acceptance Criteria

- All dev/test endpoints return 404 or are not registered when `DEV_MODE=false` or `DEBUG=false`.
- In dev mode, all endpoints work exactly as before.
- The main app's legitimate endpoints (auth, patients, doctors, etc.) are unaffected.

#### Safety Constraints

- Do NOT remove the endpoints entirely — they are useful for development.
- Do NOT change the response shape of any endpoint.

#### Suggested Validation

- Start with `DEV_MODE=false` → `GET /test` → expect 404.
- Start with `DEV_MODE=true, DEBUG=true` → `GET /test` → expect 200.
- Verify all routers are still mounted correctly.

#### Dependencies

- TASK-001 (config defaults change).

---

### TASK-004 — CORS Allow All Headers Exposure

**STATUS: DONE**

#### Problem

- In `backend/main.py` (lines 90-91):
  ```python
  allow_headers=["*"],
  expose_headers=["*"],
  ```
- `allow_headers=["*"]` is overly permissive for production.
- `expose_headers=["*"]` exposes all response headers to JavaScript, including potentially sensitive ones.

#### Objective

- Restrict `allow_headers` to the specific headers the frontend actually sends.
- Restrict `expose_headers` to headers the frontend actually reads.

#### Required Changes

**File: `backend/main.py`**
- Change `allow_headers` to:
  ```python
  allow_headers=[
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
  ],
  ```
- Change `expose_headers` to:
  ```python
  expose_headers=[
      "X-RateLimit-Remaining",
      "Retry-After",
  ],
  ```

#### Acceptance Criteria

- Frontend login, CRUD operations, and API calls work without CORS errors.
- Only necessary headers are allowed/exposed.

#### Safety Constraints

- Do NOT change `allow_origins` or `allow_credentials`.
- Do NOT change `allow_methods`.
- Test frontend thoroughly after change.

#### Suggested Validation

- Login via frontend → verify no CORS errors in browser console.
- Perform CRUD operations on patients, doctors → no errors.
- Check browser DevTools Network tab for correct CORS headers.

#### Dependencies

None.

---

### TASK-005 — Database Config Bypasses Settings Singleton

**STATUS: DONE**

#### Problem

- `backend/core/database.py` (lines 12-14) reads configuration directly from `os.getenv()`:
  ```python
  DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./hospital.db")
  DEV_MODE = os.getenv("DEV_MODE", "true").lower() == "true"
  TESTING = os.getenv("TESTING", "false").lower() == "true"
  ```
- This bypasses the `settings` singleton from `config.py`, creating two sources of truth for `DATABASE_URL` and `DEV_MODE`.
- Pool configuration (lines 24-26) also reads from `os.getenv()` instead of settings.

#### Objective

- Make `database.py` use the `settings` singleton exclusively for all configuration values.

#### Required Changes

**File: `backend/core/database.py`**
- Remove all `os.getenv()` calls.
- Import `settings` from `backend.core.config`.
- Replace:
  - `DATABASE_URL` → `settings.DATABASE_URL`
  - `DEV_MODE` → `settings.DEV_MODE`
  - `TESTING` → `settings.test_mode`
  - Pool config → use `settings.DB_POOL_SIZE`, `settings.DB_MAX_OVERFLOW`, `settings.DB_POOL_TIMEOUT`.
- Remove `import os` if no longer needed.

#### Acceptance Criteria

- No `os.getenv()` calls remain in `database.py`.
- Database engine uses the same URL as `settings.DATABASE_URL`.
- Pool configuration uses settings values.
- Application starts and connects to database correctly.

#### Safety Constraints

- Do NOT change the database schema.
- Do NOT change the `get_db` function signature.
- Do NOT change the engine creation logic (SQLite vs PostgreSQL branching).
- Ensure `Base` is still importable from `backend.core.database`.

#### Suggested Validation

- Start the application → verify database connection.
- Run all backend tests.
- Verify SQLite pragmas are still applied in dev mode.

#### Dependencies

None.

---

## Group 2 — Critical Stability

---

### TASK-006 — Duplicate `init_db()` Call in Database Module

**STATUS: DONE**

#### Problem

- `backend/core/database.py` calls `init_db()` at module import time (line 82).
- `backend/main.py` also calls `Base.metadata.create_all(bind=engine)` in the lifespan handler (line 26).
- This means tables are created twice on every startup.
- The `init_db()` call at import time is problematic because it runs during test imports too.

#### Objective

- Remove the auto-call of `init_db()` from `database.py`.
- Keep table creation only in `main.py`'s lifespan handler.

#### Required Changes

**File: `backend/core/database.py`**
- Remove lines 81-82: `# Call initialization` and `init_db()`.
- Keep the `init_db()` function definition for explicit use in scripts/tests.

#### Acceptance Criteria

- `init_db()` is NOT called at import time.
- Tables are created once via `main.py` lifespan.
- Tests can call `init_db()` explicitly when needed.

#### Safety Constraints

- Do NOT change the `init_db()` function signature.
- Do NOT change the lifespan handler in `main.py`.

#### Suggested Validation

- Start application → verify tables are created (check logs).
- Run all backend tests.

#### Dependencies

None.

---

### TASK-007 — Router Import Shadows Stdlib `status`

**STATUS: DONE**

#### Problem

- In `backend/routers/appointments.py` (line 127), a query parameter is named `status`:
  ```python
  status: Optional[str] = Query(None, description="Filter by appointment status"),
  ```
- This shadows the `status` import from `fastapi` (`from fastapi import ... status`).
- Same issue in `update_appointment_status` (line 315) where `status` parameter shadows `fastapi.status`.
- Same pattern exists in `backend/routers/billing.py` (line 102) and `backend/routers/doctors.py` (line 259).

#### Objective

- Rename the query parameter from `status` to `status_filter` in all affected endpoints to avoid shadowing.

#### Required Changes

**File: `backend/routers/appointments.py`**
- Line 127: `status: Optional[str]` → `status_filter: Optional[str]`
- Line 144-145: Update filter usage to `status_filter`.
- Line 315: `status: AppointmentStatusEnum` → rename parameter in `update_appointment_status`.

**File: `backend/routers/billing.py`**
- Line 102: `status: Optional[str]` → `status_filter: Optional[str]`
- Line 117: Update filter usage.

**File: `backend/routers/doctors.py`**
- Line 259: `status: Optional[str]` → `status_filter: Optional[str]`
- Line 283: Update filter usage.

#### Acceptance Criteria

- No query parameter shadows `fastapi.status` import.
- API query parameter names change from `status` to `status_filter` — this is a **minor breaking change** for API consumers.
- All filter functionality works the same.

#### Safety Constraints

- This changes the query parameter name in the API. Frontend callers MUST be updated if they pass `status` as a query param.
- Check frontend `api.ts` for any calls passing `status` param.
- Update frontend simultaneously if needed.

#### Suggested Validation

- Run all backend tests.
- Test filtering endpoints via `/docs` Swagger UI.
- Grep frontend for `status` query params on these endpoints.

#### Dependencies

None.

---

### TASK-008 — Duplicate Rate Limiter Implementation

**STATUS: DONE**

#### Problem

- `backend/core/rate_limiter.py` contains the active `RateLimitMiddleware` used in `main.py`.
- `backend/middleware.py` contains a separate, unused `RateLimitMiddleware` (line 108) with a different implementation.
- `backend/middleware.py` also has `LoggingMiddleware`, `SecurityMiddleware`, and `CORSMiddleware` — none of which are imported or used by `main.py`.
- `backend/middleware.py` imports from `logger` and `config` using old relative import paths that don't work with the current package structure.

#### Objective

- Delete `backend/middleware.py` — it is entirely dead code with broken imports.

#### Required Changes

**File: `backend/middleware.py`**
- Delete the entire file.

**Verify no imports reference it:**
- Grep codebase for `from backend.middleware` or `from middleware` or `import middleware`.

#### Acceptance Criteria

- `backend/middleware.py` no longer exists.
- No import errors anywhere in the codebase.
- Rate limiting continues to work via `backend/core/rate_limiter.py`.

#### Safety Constraints

- Do NOT remove `backend/core/rate_limiter.py`.
- Do NOT change the middleware configuration in `main.py`.

#### Suggested Validation

- Delete file → start application → verify no import errors.
- Run all backend tests.
- Verify rate limiting still works (send rapid requests).

#### Dependencies

None.

---

## Group 3 — Type Safety

---

### TASK-009 — Replace `any` in Frontend API Client

**STATUS: DONE**

#### Problem

- `frontend/src/lib/api.ts` uses `any` extensively for function parameters:
  - `getAll: (params?: any)` — 8+ occurrences across patientsAPI, doctorsAPI, appointmentsAPI, billingAPI, inventoryAPI.
  - `create: (data: any)` — 7+ occurrences.
  - `update: (id: ..., data: any)` — 6+ occurrences.
  - `createBooking: (data: any)`.
- This undermines TypeScript's type safety and allows passing incorrect data structures silently.

#### Objective

- Replace all `any` parameters with proper TypeScript interfaces from `types/api.ts`.
- Add missing types to `types/api.ts` if needed.

#### Required Changes

**File: `frontend/src/lib/api.ts`**
- Import necessary types from `@/types/api`.
- Replace each `any` with the corresponding type:

| API Object | Method | Current | Replace With |
|-----------|--------|---------|-------------|
| `patientsAPI` | `getAll` | `params?: any` | `params?: PatientSearchParams` |
| `patientsAPI` | `create` | `data: any` | `data: PatientCreate` |
| `patientsAPI` | `update` | `data: any` | `data: PatientUpdate` |
| `doctorsAPI` | `getAll` | `params?: any` | `params?: { search?: string; skip?: number; limit?: number }` |
| `doctorsAPI` | `create` | `data: any` | `data: DoctorCreate` |
| `doctorsAPI` | `update` | `data: any` | `data: DoctorUpdate` |
| `appointmentsAPI` | `getAll` | `params?: any` | `params?: { patient_id?: number; doctor_id?: number; status?: string; start_date?: string; end_date?: string; skip?: number; limit?: number }` |
| `appointmentsAPI` | `create` | `data: any` | `data: AppointmentCreate` |
| `appointmentsAPI` | `update` | `data: any` | `data: AppointmentUpdate` |
| `billingAPI` | `getAll` | `params?: any` | `params?: { patient_id?: number; status?: string; start_date?: string; end_date?: string; skip?: number; limit?: number }` |
| `billingAPI` | `create` | `data: any` | `data: BillCreate` |
| `billingAPI` | `update` | `data: any` | `data: BillUpdate` |
| `bookingAPI` | `createBooking` | `data: any` | `data: PublicBookingCreate` |
| `inventoryAPI` | all | `any` | Proper inventory types |

**File: `frontend/src/types/api.ts`**
- Add missing types if needed (e.g., `PublicBookingCreate`).
- Add search/filter param interfaces for each endpoint.

#### Acceptance Criteria

- Zero `any` types remain in `lib/api.ts` (except error handling `catch(error: any)` which is acceptable).
- All API calls compile without TypeScript errors.
- No runtime behavioral changes.

#### Safety Constraints

- Do NOT change the API call URLs or HTTP methods.
- Do NOT change the response handling (`.then(res => res.data)`).
- The types must match what the backend actually expects.

#### Suggested Validation

- `npx tsc --noEmit` → no new type errors.
- Test all CRUD operations via the frontend UI.

#### Dependencies

None.

---

### TASK-010 — Replace `any` in Frontend Hooks

**STATUS: DONE**

#### Problem

- `use-doctors.ts` line 20: `fetchDoctors(params?: any)`.
- `use-doctors.ts` line 30: `catch (error: any)`.
- `use-patients.ts` line 30: `catch (error: any)`.
- Multiple hooks use `any` in error catch clauses and callback params.
- `use-booking.ts` likely has similar issues.

#### Objective

- Replace `any` params with proper types.
- For error catches, use `unknown` with type narrowing or `AxiosError`.

#### Required Changes

**File: `frontend/src/hooks/use-doctors.ts`**
- Line 20: `params?: any` → `params?: { search?: string; skip?: number; limit?: number }`
- All `catch (error: any)` → `catch (error: unknown)` with proper narrowing:
  ```typescript
  catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch doctors'
    setState(prev => ({ ...prev, isLoading: false, error: message }))
  }
  ```

**File: `frontend/src/hooks/use-patients.ts`**
- Same pattern as above.

**File: `frontend/src/hooks/use-booking.ts`**
- Review and fix similarly.

**File: `frontend/src/hooks/use-auth.ts`**
- Line 106: `catch (error: any)` → use `unknown` with `AxiosError` narrowing.

#### Acceptance Criteria

- No `any` types in hook files (except where truly unavoidable).
- Error handling still works correctly.
- TypeScript compiles without errors.

#### Safety Constraints

- Do NOT change hook return types or function signatures beyond the `any` replacement.
- Do NOT change the data fetching logic.

#### Suggested Validation

- `npx tsc --noEmit`.
- Test login, patient CRUD, doctor CRUD via frontend.

#### Dependencies

- TASK-009 (API client types should be done first).

---

### TASK-011 — Frontend Type Interfaces Have Dual Naming

**STATUS: DONE**

#### Problem

- `frontend/src/types/api.ts` interfaces have both camelCase and snake_case fields for the same concepts:
  - `Patient` has `name`, `email`, `phone` (camelCase) AND `first_name`, `last_name`, `date_of_birth` (snake_case).
  - `Doctor` has `id`, `email`, `phone` AND `first_name`, `last_name`, `license_number`.
  - `Appointment` has `patientId`, `doctorId` AND `patient_id`, `doctor_id`.
  - `Bill` similarly duplicated.
- This creates confusion about which field name to use and allows both to be set.

#### Objective

- Consolidate each interface to use **only snake_case** fields matching the backend API response format.
- Create separate UI-facing types only if the component needs a different shape.

#### Required Changes

**File: `frontend/src/types/api.ts`**
- For each interface, determine which fields come from the actual backend API.
- Remove the camelCase duplicates that are not used.
- If components use camelCase fields, create a transformation layer or update components.

This is a larger task — do it interface by interface:
1. First, audit which fields are actually used in components.
2. Then consolidate `Patient` to match backend schema.
3. Then `Doctor`.
4. Then `Appointment`.
5. Then `Bill`.

#### Acceptance Criteria

- Each interface has one canonical field per concept (no `patientId` AND `patient_id`).
- Frontend compiles and all features work.
- No runtime errors from missing fields.

#### Safety Constraints

- Do NOT change the backend API response shape.
- Update frontend components that reference removed field names.
- This is a multi-file change — do it incrementally.

#### Suggested Validation

- `npx tsc --noEmit` after each interface change.
- Test the corresponding page in the browser after each change.

#### Dependencies

- TASK-009 (types are used by API client).

---

## Group 4 — Code Duplication

---

### TASK-012 — Duplicated Password Hashing Functions

**STATUS: DONE**

#### Problem

- `backend/core/security.py` defines `verify_password()` and `get_password_hash()` (lines 71-78).
- `backend/routers/auth.py` ALSO defines `get_password_hash()` and `verify_password()` (lines 35-41), duplicating the exact same logic.
- `auth.py` also creates its own `pwd_context = CryptContext(...)` (line 31) separate from security.py's (line 42).
- `auth.py`'s `create_access_token` (line 43) just delegates to `security.create_access_token`.

#### Objective

- Remove duplicated password/token functions from `auth.py`.
- Use `security.verify_password`, `security.get_password_hash`, `security.create_access_token` directly.

#### Required Changes

**File: `backend/routers/auth.py`**
- Remove lines 31-45 (local `pwd_context`, `get_password_hash`, `verify_password`, `create_access_token`).
- Add import: `from backend.core.security import get_password_hash, verify_password, create_access_token`.
- Update all references in the file to use the imported functions (they have the same signatures, so no logic change needed).

#### Acceptance Criteria

- Only one `pwd_context` in the entire codebase (in `security.py`).
- Only one `get_password_hash`, `verify_password` in the codebase.
- All auth operations (register, login, change password, reset password) work correctly.

#### Safety Constraints

- Do NOT change the hashing algorithm or any function signatures.
- Do NOT change the auth API endpoints or response shapes.

#### Suggested Validation

- Login with valid credentials → success.
- Register new user → verify password is hashed correctly.
- Change password → verify new password works.
- Run `test_auth.py`.

#### Dependencies

None.

---

### TASK-013 — Duplicated ID Generator Functions

**STATUS: DONE**

#### Problem

- `backend/core/security.py` (lines 190-223) defines 8 ID generators:
  ```python
  generate_patient_id()
  generate_doctor_id()
  generate_appointment_id()
  generate_bill_id()
  generate_prescription_id()
  generate_inventory_id()
  generate_payment_id()
  generate_transaction_id()
  generate_record_id()
  ```
- All follow the exact same pattern: `f"PREFIX{datetime.now().strftime('%Y%m%d')}{secrets.token_hex(3).upper()}"`.
- This is duplicated logic that should be a single parameterized function.
- These are in `security.py` which is the wrong module — they have nothing to do with security.

#### Objective

- Create a single `generate_entity_id(prefix: str) -> str` utility function.
- Keep the specific named functions as thin wrappers for backward compatibility.
- Move to a new `backend/core/id_generator.py` or keep in `security.py` with a clear section comment.

#### Required Changes

**File: `backend/core/security.py`**
- Add a generic function:
  ```python
  def generate_entity_id(prefix: str) -> str:
      """Generate a unique entity ID: PREFIX + YYYYMMDD + 6 random hex chars."""
      return f"{prefix}{datetime.now().strftime('%Y%m%d')}{secrets.token_hex(3).upper()}"
  ```
- Refactor all specific generators to call it:
  ```python
  def generate_patient_id() -> str:
      return generate_entity_id("P")
  ```

#### Acceptance Criteria

- All ID generators produce the same format as before.
- No changes to calling code.
- Reduced code from ~30 lines to ~15 lines.

#### Safety Constraints

- Do NOT change the ID format or prefix strings.
- Keep the specific named functions for backward compatibility.

#### Suggested Validation

- Generate IDs of each type → verify format matches `PREFIX + 8 digits + 6 hex chars`.
- Run all backend tests.

#### Dependencies

None.

---

### TASK-014 — Duplicated CRUD Hook Pattern

**STATUS: TODO**

#### Problem

- `use-patients.ts` and `use-doctors.ts` are nearly identical (147 lines each, ~90% structural duplication).
- Both follow the exact same pattern: state management, fetch/create/update/delete/getById/clearError.
- Only the API client and type differ.

#### Objective

- Create a generic `useCrudResource<T>` hook factory that both hooks can use.
- Keep the specific hooks as thin wrappers for named exports.

#### Required Changes

**File: `frontend/src/hooks/use-crud-resource.ts` [NEW]**
- Create a generic hook factory:
  ```typescript
  interface CrudAPI<T> {
    getAll: (params?: any) => Promise<T[]>
    getById: (id: number | string) => Promise<T>
    create: (data: Omit<T, 'id'>) => Promise<T>
    update: (id: number | string, data: Partial<T>) => Promise<T>
    delete: (id: number | string) => Promise<void>
  }

  export function useCrudResource<T extends { id: string | number }>(
    apiClient: CrudAPI<T>,
    resourceName: string
  ) { ... }
  ```

**File: `frontend/src/hooks/use-patients.ts`**
- Refactor to use `useCrudResource<Patient>(patientsAPI, 'patients')`.

**File: `frontend/src/hooks/use-doctors.ts`**
- Refactor to use `useCrudResource<Doctor>(doctorsAPI, 'doctors')`.

#### Acceptance Criteria

- Both hooks return the same API surface as before.
- Patient and Doctor pages work identically.
- ~100 lines of duplicated code removed.

#### Safety Constraints

- Do NOT change the hook return type or function names.
- Do NOT change any component that consumes these hooks.

#### Suggested Validation

- Test patient CRUD via frontend.
- Test doctor CRUD via frontend.
- `npx tsc --noEmit`.

#### Dependencies

- TASK-009 (types should be clean first).

---

## Group 5 — Architecture Consistency

---

### TASK-015 — Inconsistent Audit Logging Pattern

**STATUS: TODO**

#### Problem

- In `backend/routers/patients.py` (line 44-52), audit logging is wrapped in `try/except` with a `print()` fallback:
  ```python
  try:
      if current_user:
          audit.AuditLogger.log_create(...)
  except Exception as e:
      print(f"Audit logging failed: {e}")
  ```
- In `backend/routers/auth.py`, audit logging calls are NOT wrapped in try/except.
- In `backend/routers/doctors.py`, audit logging calls are NOT wrapped in try/except.
- In `backend/routers/billing.py`, audit logging calls are NOT wrapped in try/except.
- Inconsistent: some endpoints will fail the entire request if audit logging fails; others won't.

#### Objective

- Standardize audit logging across all routers: always wrap in try/except, use logger (not print), never fail the main operation.

#### Required Changes

**All router files that call `audit.AuditLogger.*`:**
- Wrap every audit call in:
  ```python
  try:
      audit.AuditLogger.log_create(db, user_id, ...)
  except Exception as e:
      logger.error(f"Audit logging failed for {table_name}: {e}")
  ```
- Add `import logging` and `logger = logging.getLogger(__name__)` to each router if not present.
- Replace any `print(f"Audit...")` with `logger.error(...)`.

**Affected files:**
- `backend/routers/auth.py`
- `backend/routers/patients.py`
- `backend/routers/doctors.py`
- `backend/routers/appointments.py`
- `backend/routers/billing.py`

#### Acceptance Criteria

- All audit calls are wrapped in try/except.
- No `print()` statements for audit errors.
- Audit logging failures never cause HTTP 500.

#### Safety Constraints

- Do NOT change the AuditLogger class itself.
- Do NOT change what data is logged.

#### Suggested Validation

- Temporarily break audit logging (e.g., drop `audit_logs` table) → verify CRUD operations still succeed with error logged.
- Run all backend tests.

#### Dependencies

None.

---

### TASK-016 — Replace `print()` Statements with Logger

**STATUS: TODO**

#### Problem

- `backend/main.py` uses `print()` throughout:
  - Lines 21-23: Startup messages.
  - Lines 31: Shutdown message.
  - Lines 105-108: Exception handler uses `print()` for error logging.
- `backend/routers/auth.py` line 213: `print(f"Audit logging skipped...")`.
- `backend/routers/dashboard.py` lines 35, 39, 69, 73: `print()` for status/error.
- `backend/routers/patients.py` line 52: `print(f"Audit logging failed:")`.

#### Objective

- Replace all `print()` statements in application code with proper `logging` calls.
- Keep `print()` only in scripts (`seed_queue.py`).

#### Required Changes

**File: `backend/main.py`**
- Add `import logging` and `logger = logging.getLogger(__name__)`.
- Lines 21-23: `print(...)` → `logger.info(...)`.
- Line 31: `print(...)` → `logger.info(...)`.
- Lines 105-108: `print(...)` → `logger.error(...)`. Remove `import traceback` inline import.

**File: `backend/routers/auth.py`**
- Line 213: `print(...)` → `logger.warning(...)`.

**File: `backend/routers/dashboard.py`**
- Lines 35, 69: `print(...)` → `logger.info(...)`.
- Lines 39, 73: `print(...)` → `logger.error(...)`.

**File: `backend/routers/patients.py`**
- Line 52: `print(...)` → `logger.error(...)`.

#### Acceptance Criteria

- No `print()` calls in `main.py`, any router, or any core module.
- `print()` is only in `seed_queue.py` and test files.
- Application logging works via Python's `logging` module.

#### Safety Constraints

- Do NOT change the log messages (just the channel from print to logger).
- Do NOT change the logging configuration.

#### Suggested Validation

- Start application → verify startup messages appear in logs (not just stdout).
- Trigger a 500 error → verify error is logged properly.

#### Dependencies

None.

---

### TASK-017 — Queue Router Structure Inconsistency

**STATUS: TODO**

#### Problem

- `backend/routers/queue.py` has multiple structural issues:
  - Line 85: Second `from fastapi import APIRouter, ...` import (duplicate, at wrong location).
  - Line 87-89: `CallNextRequest` and `NoShowRequest` Pydantic models defined inline in the router instead of in `schemas/queue.py`.
  - No authentication on any queue endpoint — critical operations like `call-next` and `no-show` can be called by anyone.
  - Inconsistent with other routers: no `Request` parameter, no audit logging.

#### Objective

- Move request models to `schemas/queue.py`.
- Remove duplicate imports.
- Add authentication to queue management endpoints.
- Add audit logging for status changes.

#### Required Changes

**File: `backend/schemas/queue.py`**
- Add:
  ```python
  class CallNextRequest(BaseModel):
      doctor_id: int

  class NoShowRequest(BaseModel):
      appointment_id: str
  ```

**File: `backend/routers/queue.py`**
- Remove duplicate imports (line 85).
- Import `CallNextRequest`, `NoShowRequest` from `backend.schemas.queue`.
- Add `from backend.core import security as auth` and authentication dependencies to `call-next` and `no-show` endpoints.
- The `room-display` GET endpoint can stay unauthenticated (it's for TV displays).
- Add audit logging for `call-next` and `no-show` operations.

#### Acceptance Criteria

- No duplicate imports in `queue.py`.
- Request models live in `schemas/queue.py`.
- `call-next` and `no-show` require authentication.
- `room-display` remains unauthenticated (for TV displays).

#### Safety Constraints

- Do NOT change the WebSocket endpoint in `main.py`.
- Do NOT change the queue sorting logic.
- Do NOT change the response shape.

#### Suggested Validation

- Test queue display page → still works without auth.
- Test call-next from consultation page → works with auth token.
- Test call-next without auth → returns 401.
- Run backend tests.

#### Dependencies

None.

---

### TASK-018 — Wildcard Schema Exports

**STATUS: TODO**

#### Problem

- `backend/schemas/__init__.py` uses wildcard imports:
  ```python
  from .patient import *
  from .doctor import *
  from .appointment import *
  from .billing import *
  from .auth import *
  from .common import *
  ```
- This makes it impossible to know what's exported without reading each file.
- It can cause name collisions (e.g., `GenderEnum` exists in both `patient.py` and `appointment.py`-adjacent files).
- Missing: `public_booking`, `queue`, `dashboard` are NOT included.

#### Objective

- Replace wildcard imports with explicit imports.
- Add missing schema modules to the exports.

#### Required Changes

**File: `backend/schemas/__init__.py`**
- Replace all `from .module import *` with explicit named imports:
  ```python
  from .patient import (
      PatientBase, PatientCreate, PatientUpdate, Patient,
      PatientDocumentBase, PatientDocumentCreate, PatientDocument,
      EmergencyContactUpdate, GenderEnum,
  )
  from .doctor import DoctorBase, DoctorCreate, DoctorUpdate, Doctor
  from .appointment import (
      AppointmentBase, AppointmentCreate, AppointmentUpdate, Appointment,
      AppointmentStatusEnum, SmartAppointmentRequest,
  )
  from .billing import (
      BillItemBase, BillItemCreate, BillItem,
      BillBase, BillCreate, BillUpdate, Bill,
      PaymentBase, PaymentCreate, Payment,
      PaymentStatusEnum, InsuranceClaimRequest,
      PaymentIntentRequest, PaymentProcessRequest,
      AutomatedBillRequest, BillCalculationRequest,
  )
  from .auth import (
      UserBase, UserCreate, UserUpdate, User,
      Token, TokenData, LoginRequest, LoginResponse,
      ChangePasswordRequest, AdminResetPasswordRequest,
      UserSession, UserSecurityInfo,
  )
  from .common import PaginatedResponse, SuccessResponse, ErrorResponse
  from .dashboard import DashboardStats
  from .queue import QueuePatientBase, RoomDisplayResponse
  ```

#### Acceptance Criteria

- All schemas that were previously accessible via `from backend import schemas` remain accessible.
- No new `ImportError` anywhere.
- `dashboard`, `queue`, and `public_booking` schemas are importable.

#### Safety Constraints

- Do NOT rename any schema classes.
- Do NOT change any schema class definitions.

#### Suggested Validation

- Start application → verify no import errors.
- Run all backend tests.
- Verify OpenAPI docs (`/docs`) show all endpoints with correct schemas.

#### Dependencies

None.

---

## Group 6 — Performance

---

### TASK-019 — Rate Limiter Memory Leak Potential

**STATUS: TODO**

#### Problem

- `backend/core/rate_limiter.py` uses an in-memory `defaultdict(list)` to store request timestamps per IP.
- The `_clean_window` method only runs when `is_allowed()` is called for a specific key.
- IPs that make one request and never return will have their entry persist forever.
- Under sustained traffic, the dictionary can grow unbounded.

#### Objective

- Add a periodic cleanup mechanism or max-size limit to the rate limiter.

#### Required Changes

**File: `backend/core/rate_limiter.py`**
- In `is_allowed()`, after cleaning the specific key's window, add a check:
  ```python
  # Periodic global cleanup (every 100 requests)
  if len(self._window) > 1000:
      self._global_cleanup(now)
  ```
- Add `_global_cleanup` method:
  ```python
  def _global_cleanup(self, now: float) -> None:
      cutoff = now - 60
      keys_to_remove = [
          key for key, timestamps in self._window.items()
          if not timestamps or timestamps[-1] < cutoff
      ]
      for key in keys_to_remove:
          del self._window[key]
  ```

#### Acceptance Criteria

- Rate limiter memory usage stays bounded under sustained traffic.
- Rate limiting behavior is unchanged for normal usage.
- No performance degradation for typical request volumes.

#### Safety Constraints

- Do NOT change the rate limiting logic or thresholds.
- Do NOT change the middleware API.

#### Suggested Validation

- Simulate 10,000 requests from different IPs → verify memory stays reasonable.
- Verify rate limiting still works correctly.

#### Dependencies

None.

---

## Group 7 — DX Improvements

---

### TASK-020 — Legacy Files: backup.py and logger.py

**STATUS: TODO**

#### Problem

- `backend/backup.py` imports from `config` and `logger` using old relative imports that don't work with the `backend.*` package structure.
- `backend/logger.py` imports from `config` using old relative imports.
- Neither module is imported or used by any active code.
- Both have broken import paths and would crash if actually imported.

#### Objective

- Mark these files as deprecated or delete them.
- If keeping, fix the import paths.

#### Required Changes

**Option A (Recommended): Delete**
- Delete `backend/backup.py`.
- Delete `backend/logger.py`.

**Option B: Fix imports**
- Change `from config import settings` → `from backend.core.config import settings`.
- Change `from logger import logger` → use `import logging; logger = logging.getLogger(__name__)`.

#### Acceptance Criteria

- No broken import paths in any file.
- Application starts without errors.

#### Safety Constraints

- These files are NOT imported by any active code — deletion is safe.
- Verify with grep that no file imports from them.

#### Suggested Validation

- Grep for `from backup`, `from logger`, `import backup`, `import logger` in `backend/`.
- Delete files → start application → verify no errors.

#### Dependencies

None.

---

### TASK-021 — Delete `_original.py` Snapshot Files

**STATUS: TODO**

#### Problem

- `backend/models/_original.py` (492 lines) is an old monolithic models file — all its models have been split into separate files.
- `backend/schemas/_original.py` (630 lines) is an old monolithic schemas file — all its schemas have been split into separate files.
- Both files are dead code: not imported by any active module.
- They add confusion for developers and AI agents who might reference the wrong version.

#### Objective

- Delete both `_original.py` files.

#### Required Changes

- Delete `backend/models/_original.py`.
- Delete `backend/schemas/_original.py`.

#### Acceptance Criteria

- Files are deleted.
- No import errors.
- No functionality change.

#### Safety Constraints

- Verify no file imports from `_original`.
- These files are explicitly NOT referenced by `models/__init__.py` or `schemas/__init__.py`.

#### Suggested Validation

- Grep for `_original` in the codebase.
- Delete → start application → run tests.

#### Dependencies

None.

---

### TASK-022 — Inconsistent Component Directory Casing

**STATUS: TODO**

#### Problem

- `frontend/src/components/Patients/` — PascalCase.
- `frontend/src/components/doctors/` — lowercase.
- `frontend/src/components/appointments/` — lowercase.
- `frontend/src/components/bills/` — lowercase.
- `frontend/src/components/ui/` — lowercase.
- Inconsistent casing can cause issues on case-sensitive filesystems (Linux, CI/CD).

#### Objective

- Rename `Patients/` to `patients/` for consistency.
- Update all imports referencing `@/components/Patients/`.

#### Required Changes

**Directory rename:**
- `frontend/src/components/Patients/` → `frontend/src/components/patients/`

**Update imports in all files that reference the old path:**
- Grep for `@/components/Patients` and update to `@/components/patients`.

#### Acceptance Criteria

- All component directories use lowercase.
- All imports updated.
- Application builds without errors.

#### Safety Constraints

- Do NOT rename component FILES (e.g., `PatientList.tsx` stays PascalCase).
- Only rename the DIRECTORY.

#### Suggested Validation

- `npm run build` in frontend → no errors.
- `npx tsc --noEmit` → no errors.
- Verify patient pages load correctly.

#### Dependencies

None.

---

### TASK-023 — Centralize Backend `os.getenv` Calls

**STATUS: TODO**

#### Problem

- Beyond `database.py` (addressed in TASK-005), there may be other files that use `os.getenv()` instead of the settings singleton.
- `backend/core/exceptions.py` imports from `exceptions` (relative), not `backend.exceptions`.

#### Objective

- Audit all backend files for `os.getenv()` usage outside of `config.py`.
- Fix any broken relative imports.

#### Required Changes

- Grep for `os.getenv` in all backend files (excluding `config.py`).
- Replace with `settings.SETTING_NAME`.
- Fix `backend/core/exceptions.py` imports.

**File: `backend/core/exceptions.py`**
- This file imports from `exceptions` which is the top-level `backend/exceptions.py`.
- Change to: `from backend.exceptions import ...`.
- Or better: evaluate if this wrapper file is needed at all.

#### Acceptance Criteria

- `os.getenv()` is only used in `config.py`.
- All imports use absolute `backend.*` paths.
- No broken imports.

#### Safety Constraints

- Do NOT change the Settings class.
- Do NOT change any business logic.

#### Suggested Validation

- `grep -r "os.getenv" backend/ --include="*.py"` → only hits in `config.py`.
- Start application → no import errors.

#### Dependencies

- TASK-005 (database.py changes).

---

## Group 8 — Testing

---

### TASK-024 — Expand Test Coverage for Auth Flows

**STATUS: TODO**

#### Problem

- Auth tests exist in `test_auth.py` and `test_auth_integration.py` but may not cover:
  - Dev credential bypass.
  - Account lockout after N failures.
  - Locked account login attempt.
  - Token expiration.
  - Role-based access denial.
  - Password change flow.
  - Admin password reset flow.

#### Objective

- Audit existing auth tests and add coverage for the above scenarios.

#### Required Changes

**File: `backend/tests/test_auth.py`**
- Add test cases for each uncovered scenario.

#### Acceptance Criteria

- Tests cover: normal login, dev login, lockout, locked account, token verification, role guards, password change, admin reset.
- All tests pass.

#### Safety Constraints

- Do NOT modify the auth module itself.
- Tests must be independent and not rely on shared state.

#### Suggested Validation

- `pytest backend/tests/test_auth.py -v` → all pass.
- `pytest --cov=backend/routers/auth` → coverage report.

#### Dependencies

- TASK-001 (dev credentials gating changes).

---

## Group 9 — Documentation

---

### TASK-025 — Update Architecture Documentation

**STATUS: TODO**

#### Problem

- `/docs/architecture.md` may not reflect recent additions: queue system, public booking, WebSocket support, and the multi-file model/schema structure.

#### Objective

- Update `architecture.md` to reflect the current codebase structure, including:
  - Queue management system.
  - Public booking flow.
  - WebSocket for TV display.
  - Split model/schema architecture.

#### Required Changes

**File: `docs/architecture.md`**
- Add sections for queue system, public booking, WebSocket.
- Update folder structure diagram.
- Update data flow diagrams if present.

#### Acceptance Criteria

- Document accurately describes the current architecture.
- All major features are covered.

#### Safety Constraints

- Do NOT change any code.

#### Suggested Validation

- Review document against actual codebase structure.

#### Dependencies

None.

---

## Group 10 — Low Priority Cleanup

---

### TASK-026 — Dashboard Returns Hardcoded Mock Data

**STATUS: TODO**

#### Problem

- `backend/routers/dashboard.py` returns hardcoded mock data (lines 25-33):
  ```python
  stats = DashboardStats(
      totalPatients=120,
      totalDoctors=15,
      ...
  )
  ```
- The frontend dashboard displays this static data as if it's real.
- Comments say "TODO: Replace with real database queries."

#### Objective

- Replace mock data with actual database queries.

#### Required Changes

**File: `backend/routers/dashboard.py`**
- Query `db.query(models.Patient).count()` for totalPatients.
- Query `db.query(models.Doctor).filter(models.Doctor.is_active == True).count()` for totalDoctors.
- Query appointments for today for todayAppointments.
- Query total appointments for totalAppointments.
- Calculate monthly revenue from payments.
- Remove the dev endpoint.

#### Acceptance Criteria

- Dashboard shows real data from the database.
- Fallback values (0) used when queries fail.
- Performance: queries complete in < 500ms.

#### Safety Constraints

- Do NOT change the `DashboardStats` schema shape.
- Do NOT change the endpoint URL.

#### Suggested Validation

- Verify dashboard page shows data matching actual database records.
- Create a patient → verify totalPatients increments.

#### Dependencies

- TASK-003 (dev endpoint cleanup).

---

### TASK-027 — Analytics API Returns Fake Computed Data

**STATUS: TODO**

#### Problem

- `frontend/src/lib/api.ts` `analyticsAPI` (lines 139-181) returns hardcoded/computed fake data:
  ```typescript
  return months.map((label, i) => ({
    label,
    value: Math.round(100 + Math.sin(i / 2) * 30 + i * 2),
  }))
  ```
- It calls `/dashboard/stats` but ignores the response.
- The analytics page shows sine-wave data that never changes.

#### Objective

- Create real analytics backend endpoints or clearly mark the analytics page as "demo mode."

#### Required Changes

**Option A (Recommended for now): Mark as demo**
- Add a "Demo Data" badge/banner to the analytics page.
- Keep the fake data but make it obvious to users.

**Option B (Future): Real analytics**
- Create backend endpoints for each chart type.
- Query actual data.

#### Acceptance Criteria

- Users understand that analytics data is not real (if Option A).
- No misleading display of fake data as real.

#### Safety Constraints

- Do NOT remove the analytics page.
- Do NOT change backend endpoints for this task.

#### Suggested Validation

- View analytics page → see demo indicator.

#### Dependencies

None.

---

### TASK-028 — Clean Up Test/Dev Endpoints in main.py

**STATUS: TODO**

#### Problem

- `backend/main.py` lines 130-342 contain ~210 lines of test/dev endpoints with hardcoded mock data.
- These endpoints (`/test`, `/test/patients`, `/dev/patients`, `/dev/doctors`, `/patients/simple`, `/doctors/simple`) duplicate each other.
- `/patients/simple` and `/doctors/simple` could conflict with the actual patient/doctor routers.

#### Objective

- Move all dev/test endpoints to a dedicated `backend/routers/dev.py` module.
- Only include this router when `DEV_MODE and DEBUG` are enabled.

#### Required Changes

**File: `backend/routers/dev.py` [NEW]**
- Move all test/dev endpoints from `main.py` here.
- Create a single router: `router = APIRouter(prefix="/dev", tags=["Development"])`.

**File: `backend/main.py`**
- Remove all test/dev endpoints (lines 130-342).
- Conditionally include the dev router:
  ```python
  if settings.DEV_MODE and settings.DEBUG:
      from backend.routers import dev
      app.include_router(dev.router)
  ```

#### Acceptance Criteria

- `main.py` is reduced by ~210 lines.
- Dev endpoints are only available in dev mode.
- No conflicts with production router paths.

#### Safety Constraints

- Do NOT remove the endpoints — just move them.
- Do NOT change the WebSocket endpoint (line 348).
- Keep the health check endpoint in `main.py`.

#### Suggested Validation

- Start in dev mode → all dev endpoints work.
- Start in prod mode → dev endpoints return 404.
- Health check always works.

#### Dependencies

- TASK-001, TASK-003.

---

### TASK-029 — Unused Imports and Dead Variables

**STATUS: TODO**

#### Problem

- `backend/routers/auth.py` line 1: `import os` — not used.
- `backend/routers/auth.py` line 5: `HTTPBearer` imported from `fastapi.security` but also from `security` module.
- `backend/routers/auth.py` line 8: `CryptContext` imported but should be removed after TASK-012.
- `backend/core/security.py` has module-level variables that duplicate settings:
  ```python
  SECRET_KEY = settings.TOKEN_SECRET_KEY
  ALGORITHM = settings.TOKEN_ALGORITHM
  ACCESS_TOKEN_EXPIRE_MINUTES = settings.ACCESS_TOKEN_EXPIRE_MINUTES
  ```
  These create extra indirection without benefit.
- `backend/routers/patients.py` line 5: `and_` imported but never used.

#### Objective

- Remove unused imports and unnecessary variable aliases.

#### Required Changes

**File: `backend/routers/auth.py`**
- Remove `import os`.
- Remove `from fastapi.security import ... HTTPBearer` (line 5).
- After TASK-012: remove `from passlib.context import CryptContext`.

**File: `backend/core/security.py`**
- Remove redundant module-level variables. Use `settings.TOKEN_SECRET_KEY` directly where needed.
- Or keep them with a comment explaining they're for convenience. (Prefer direct usage.)

**File: `backend/routers/patients.py`**
- Remove `and_` from `from sqlalchemy import or_, and_`.

#### Acceptance Criteria

- No unused imports in modified files.
- All existing functionality preserved.

#### Safety Constraints

- Verify each removed import is truly unused before deleting.
- Do NOT change function signatures or behavior.

#### Suggested Validation

- Run `python -m py_compile backend/routers/auth.py` — no errors.
- Run all backend tests.
- Optionally: `pylint` or `flake8` unused import check.

#### Dependencies

- TASK-012 (for CryptContext removal from auth.py).

---

### TASK-030 — Frontend Mock Records API

**STATUS: TODO**

#### Problem

- `frontend/src/lib/api.ts` line 217-219:
  ```typescript
  export const recordsAPI = {
    create: (data: any) => Promise.resolve({ success: true, data }),
  }
  ```
- This is a mock that does nothing — it always returns success without calling the backend.
- Any code using `recordsAPI.create()` thinks it succeeded but nothing was persisted.

#### Objective

- Either implement real records API calls or remove the mock and disable the records feature.

#### Required Changes

**Option A (Recommended for now):**
- Remove `recordsAPI` from `api.ts`.
- Find and update any components that import `recordsAPI`.
- Add a "Coming Soon" state to the records page.

**Option B (If backend supports records):**
- Implement actual API calls matching the backend endpoints.

#### Acceptance Criteria

- No silently no-op API calls.
- User sees clear feedback that records feature is not yet available (if Option A).

#### Safety Constraints

- Do NOT break navigation to the records page.
- If removing the API, add a UI indicator.

#### Suggested Validation

- Navigate to records page → see appropriate state.
- `npx tsc --noEmit` → no errors.

#### Dependencies

None.

---

### TASK-031 — `BillUpdate` Uses Deprecated `.dict()` Method

**STATUS: TODO**

#### Problem

- `backend/routers/billing.py` line 178:
  ```python
  update_data = bill_data.dict(exclude_unset=True)
  ```
- Pydantic v2 deprecates `.dict()` in favor of `.model_dump()`.
- All other routers use `.model_dump(exclude_unset=True)` correctly.

#### Objective

- Replace `.dict()` with `.model_dump()`.

#### Required Changes

**File: `backend/routers/billing.py`**
- Line 178: `bill_data.dict(exclude_unset=True)` → `bill_data.model_dump(exclude_unset=True)`.

#### Acceptance Criteria

- No `.dict()` calls remain in any router.
- Bill update works correctly.

#### Safety Constraints

- No behavioral change — `.model_dump()` is the Pydantic v2 equivalent.

#### Suggested Validation

- Update a bill via API → verify it works.
- Run `test_billing.py`.

#### Dependencies

None.

---

> **End of Refactor Plan**
>
> **Total tasks:** 31  
> **Critical Security:** 5 tasks  
> **Critical Stability:** 3 tasks  
> **Type Safety:** 3 tasks  
> **Code Duplication:** 3 tasks  
> **Architecture Consistency:** 4 tasks  
> **Performance:** 1 task  
> **DX Improvements:** 4 tasks  
> **Testing:** 1 task  
> **Documentation:** 1 task  
> **Low Priority Cleanup:** 6 tasks  
>
> **Recommended execution order:** Group 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10
