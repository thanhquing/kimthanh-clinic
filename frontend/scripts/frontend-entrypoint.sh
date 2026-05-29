#!/bin/sh
# Wait for backend to be healthy, generate TypeScript types from OpenAPI, then start dev server.

set -e

# Use internal URL for container-to-container calls; fall back to public URL or default
API_URL="${INTERNAL_API_URL:-${NEXT_PUBLIC_API_URL:-http://backend:8000}}"
SCHEMA_OUT="src/types/schema.d.ts"

echo "[frontend-entrypoint] Waiting for backend at $API_URL/health ..."
until wget -q -O- "$API_URL/health" > /dev/null 2>&1; do
  sleep 2
done
echo "[frontend-entrypoint] Backend is ready."

echo "[frontend-entrypoint] Generating TypeScript types from $API_URL/openapi.json ..."
wget -q -O /tmp/openapi.json "$API_URL/openapi.json"
npx openapi-typescript /tmp/openapi.json -o "$SCHEMA_OUT"
echo "[frontend-entrypoint] Types written to $SCHEMA_OUT"

echo "[frontend-entrypoint] Starting Next.js dev server..."
exec npm run dev
