# Kimthanh Clinic — AI Agent Guide

> **For:** Claude Code, Cursor, Copilot, Cline, and any other AI coding assistant working on this repository.
> **Stack:** FastAPI (Python) backend + Next.js frontend.

---

## ⚠️ Read These FIRST — In This Exact Order

Before doing **any** task in this repo (reading, writing, refactoring, reviewing, answering questions), you **must** read these two files first. They are the source of truth and override anything else you might infer from the codebase:

1. **[docs/code-convention.md](docs/code-convention.md)** — coding rules, naming, structure, and style for both backend and frontend. All code you write or review must comply with this.
2. **[docs/refactor-plan.md](docs/refactor-plan.md)** — the active refactor roadmap with prioritized groups (security → stability → type safety → …). Check this **before** suggesting any improvement: the work may already be planned, in progress, or intentionally deferred. Update status entries here when you complete a task.

If a request conflicts with these two files, follow the files and flag the conflict to the user.

---

## Then Consult These as Needed (Secondary)

Only read these when the task actually requires the context — don't load them eagerly.

- [docs/architecture.md](docs/architecture.md) — overall system architecture
- [docs/frontend-architecture.md](docs/frontend-architecture.md) — Next.js app structure
- [docs/database-schema.md](docs/database-schema.md) — DB tables and relationships
- [docs/api-overview.md](docs/api-overview.md) — API endpoints
- [docs/modules.md](docs/modules.md) — module breakdown
- [docs/patterns.md](docs/patterns.md) — reusable patterns
- [docs/patient-booking-system.md](docs/patient-booking-system.md), [docs/booking-page-plan.md](docs/booking-page-plan.md) — booking domain
- [docs/security-audit.md](docs/security-audit.md) — known security findings
- [docs/knowledge.md](docs/knowledge.md) — domain knowledge
- [README.md](README.md) — project overview

---

## Working Rules

- **Convention compliance is non-negotiable.** If you're about to write code that violates `docs/code-convention.md`, stop and re-read the relevant section.
- **Check `docs/refactor-plan.md` before proposing changes.** Don't suggest work that's already tracked there; instead, reference the existing entry.
- **Keep `docs/refactor-plan.md` in sync.** When you finish a task listed there, update its status. When you discover new tech debt worth tracking, add it under the right group.
- **Backward compatibility matters.** Don't silently break existing API consumers or DB shapes — see the convention doc for the policy.
- **Small, reversible changes.** Prefer minimal-invasive edits over sweeping rewrites unless the user explicitly asks otherwise.

---

## Quick Repo Map

- `backend/` — FastAPI app
- `frontend/` — Next.js app
- `alembic/` — DB migrations
- `docs/` — **start here** (see above)
- `scripts/` — operational scripts
- `docker-compose*.yml` — local + prod orchestration
