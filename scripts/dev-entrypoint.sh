#!/bin/sh
# Dev container entrypoint. Bootstraps the schema, then starts uvicorn with reload.
#
# Why this exists:
#   Existing Alembic migrations (4760d498899b, 1a4cc2df98eb) do not create most
#   tables — historically `Base.metadata.create_all()` did. Until a proper
#   baseline migration is generated (see TASK-AS-028), we bootstrap fresh DBs
#   from the models, then stamp Alembic to head. Existing DBs run upgrade head
#   normally.

set -e

echo "[entrypoint] Ensuring base schema via Base.metadata.create_all()..."
python -c "from backend.models import Base; from backend.core.database import engine; Base.metadata.create_all(bind=engine)"

# `alembic current` exits 0 either way; it just prints the revision (or nothing).
# Filter to a hex-id line so banner output doesn't confuse the check.
current=$(alembic current 2>/dev/null | grep -E '^[a-f0-9]{12}' || true)

if [ -z "$current" ]; then
    echo "[entrypoint] Fresh DB detected — stamping Alembic to head."
    alembic stamp head
else
    echo "[entrypoint] Current Alembic revision: $current — running upgrade head."
    alembic upgrade head
fi

echo "[entrypoint] Starting uvicorn..."
exec uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
