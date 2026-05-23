# Docker Review — 2026-05-22

> Scope: DEV environment hardening. Production compose is intentionally **deferred** until DEV is rock-solid.

## Current state

- **DEV**: [docker-compose.dev.yml](../docker-compose.dev.yml) — PostgreSQL 16 + Redis 7 + backend (FastAPI) + frontend (Next.js) with hot reload. ✅ Working.
- **PROD**: [docker-compose.prod.yml.deferred](../docker-compose.prod.yml.deferred) — renamed to `.deferred` so it cannot be invoked accidentally. **DO NOT USE.** Will be rebuilt from scratch once DEV is stable (see TODO at the bottom).
- **Legacy `docker-compose.yml`** at repo root was deleted — it defaulted to SQLite + dev secrets and confused new contributors.

## Policy

- **PostgreSQL only.** SQLite has been removed as a fallback. [backend/core/config.py](../backend/core/config.py) raises at startup if `DATABASE_URL` does not start with `postgresql://` (or `postgresql+...`).
- **Schema is bootstrapped + tracked by Alembic.** Backend startup (`lifespan`) no longer calls `Base.metadata.create_all()`. A small entrypoint script handles both fresh and existing DBs — see below.

## Container startup flow (dev)

The backend container runs [scripts/dev-entrypoint.sh](../scripts/dev-entrypoint.sh) instead of calling `uvicorn` directly. The script:

1. **`Base.metadata.create_all(bind=engine)`** — idempotent. Creates any model-defined tables that don't exist (no-op if they already do).
2. **Check `alembic current`**:
   - **Empty** (fresh DB, no `alembic_version` table yet) → run `alembic stamp head` to mark the DB as already at the latest revision. We do NOT replay historical migrations on fresh DBs because step 1 already brought the schema to the latest model state.
   - **Non-empty** (existing DB at some revision) → run `alembic upgrade head` to apply any new deltas.
3. **`exec uvicorn backend.main:app --reload`**.

This handles the transitional state where existing migrations (`4760d498899b`, `1a4cc2df98eb`) don't create most tables — historically `create_all()` did. Until a proper baseline migration is generated (see TASK-AS-028 in [api-schema-review.md](api-schema-review.md)), this script keeps both fresh and existing DBs consistent.

### Migration files must be idempotent

Because `create_all()` may have already applied some changes from current models, any migration that ships **after** the models change must be safe to run on a DB where the change already exists. Use:

- `op.execute("CREATE INDEX IF NOT EXISTS ...")` instead of `op.create_index(...)`.
- `op.execute("ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...")` instead of `op.add_column(...)`.
- `op.execute("DROP INDEX IF EXISTS ...")` / `DROP COLUMN IF EXISTS` for downgrades.
- For PostgreSQL type changes (e.g. `TIMESTAMP` → `TIMESTAMP WITH TIME ZONE`), use raw `ALTER TABLE ... TYPE ... USING <col> AT TIME ZONE 'UTC'`. SQLAlchemy/Alembic `alter_column` will not generate the `USING` clause.

See [alembic/versions/c3a7d2e4f1b9_schema_hygiene_is_active_indexes_tz.py](../alembic/versions/c3a7d2e4f1b9_schema_hygiene_is_active_indexes_tz.py) for an example.

## Issues fixed in this pass

| # | Issue | Resolution |
|---|---|---|
| AS-D-01 | Backend defaulted to SQLite | `DATABASE_URL` default = PostgreSQL; validator rejects SQLite URLs |
| AS-D-02 | Startup ran `create_all()` → bypassed Alembic | Moved to entrypoint script that also handles `alembic stamp/upgrade` |
| AS-D-03 | Dev compose didn't mount `alembic/` or `alembic.ini` | Both mounted as bind volumes; `scripts/` also mounted |
| AS-D-04 | Frontend dev had no healthcheck | Added `wget` probe against `http://localhost:3000` |
| AS-D-05 | Dev secrets hardcoded (`dev_secret_key`) | Now `${TOKEN_SECRET_KEY:-dev_secret_key}` — overridable via `.env` |
| AS-D-06 | Legacy `docker-compose.yml` defaulted to SQLite | File deleted |
| AS-D-07 | `docker-compose.prod.yml` was broken (no FE service, `create_all()` migration, `WORKERS` env ignored, missing `pg_init/`/`backup.sh`) | Renamed to `.deferred`; tracked below as TODO |
| AS-D-08 | Migration `c3a7d2e4f1b9` failed on DBs that previously ran `create_all()` (duplicate index, etc.) | Rewritten with `IF NOT EXISTS` for all `CREATE INDEX` / `ADD COLUMN` ops; timezone alters use raw `ALTER ... USING` |
| AS-D-09 | Fresh DBs failed on `1a4cc2df98eb` because `appointments` table was never created by a migration | `scripts/dev-entrypoint.sh` stamps to head after `create_all()` on fresh DBs |

## Running DEV

```bash
# First time / after pulling code:
docker compose -f docker-compose.dev.yml up --build

# Subsequent starts:
docker compose -f docker-compose.dev.yml up

# Reset DB (loses all data):
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up

# Force a migration manually (entrypoint already does this on existing DBs):
docker compose -f docker-compose.dev.yml exec backend alembic upgrade head

# Drop to PG shell:
docker compose -f docker-compose.dev.yml exec db psql -U kimthanh_dev

# Generate a new migration after editing models:
docker compose -f docker-compose.dev.yml exec backend \
  alembic revision --autogenerate -m "your description"
```

### URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |
| Health | http://localhost:8000/health |
| Postgres | `localhost:5432` (bound to `127.0.0.1`) |
| Redis | `localhost:6379` (bound to `127.0.0.1`) |

DB defaults: user/pass/db = `kimthanh_dev` / `kimthanh_dev` / `kimthanh_dev` (overridable via `.env`).

## TODO for the eventual PROD rebuild

When rebuilding production compose:

1. **Add a real frontend service** that builds from [frontend/Dockerfile.prod](../frontend/Dockerfile.prod) (Next.js `output: standalone`). Do NOT mount `.next/` from host into nginx.
2. **nginx** should `proxy_pass` non-API routes to the frontend container (`http://frontend:3000`), not try to serve them as static files.
3. **Use gunicorn** for backend in prod: `gunicorn -k uvicorn.workers.UvicornWorker -w ${WORKERS:-4} backend.main:app`. Plain uvicorn ignores `WORKERS`.
4. **Run `alembic upgrade head` in an init container or entrypoint** — never `create_all()` in prod. Generate a proper baseline migration first (TASK-AS-028).
5. **CORS**: read `ALLOWED_ORIGINS` from settings instead of the hardcoded list in [backend/main.py](../backend/main.py); the current list includes `localhost`.
6. **Create the missing infra files**: `scripts/backup.sh`, `pg_init/` (or remove the `./pg_init` mount).
7. **Pick one Dockerfile**: today both [Dockerfile](../Dockerfile) (root, multi-stage) and [backend/Dockerfile.prod](../backend/Dockerfile.prod) exist and will drift.
