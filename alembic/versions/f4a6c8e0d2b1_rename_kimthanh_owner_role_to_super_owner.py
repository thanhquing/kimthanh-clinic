"""Rename platform role kimthanh_owner -> super_owner

Revision ID: f4a6c8e0d2b1
Revises: e3f5a7c9b1d4
Create Date: 2026-06-04 00:00:00.000000

Data-only migration. ``users.role`` is a plain ``String(20)`` (no DB enum), so no
schema change is needed — we just rewrite existing rows that still carry the old
platform-role value. Idempotent: the ``WHERE`` clause makes re-runs no-ops.
"""
from alembic import op


revision = "f4a6c8e0d2b1"
down_revision = "e3f5a7c9b1d4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE users SET role = 'super_owner' WHERE role = 'kimthanh_owner'")


def downgrade() -> None:
    op.execute("UPDATE users SET role = 'kimthanh_owner' WHERE role = 'super_owner'")
