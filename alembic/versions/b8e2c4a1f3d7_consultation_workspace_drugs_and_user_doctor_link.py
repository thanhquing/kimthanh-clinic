"""Consultation workspace: add drugs catalog + users.doctor_id link

Revision ID: b8e2c4a1f3d7
Revises: a1b2c3d4e5f6
Create Date: 2026-05-29 14:00:00.000000

Supports TASK-UI-08 (Consultation / Phòng khám). Two changes:

1. ``drugs`` table — backing store for the prescription autocomplete used by
   the new consultation EHR form. Seeded separately by
   ``backend/seeds/seed_drugs.py``.
2. ``users.doctor_id`` — nullable FK from User → Doctor so the consultation
   page can derive ``doctorId`` from the logged-in user instead of the
   previous hardcoded ``"1"``. NULL for non-doctor roles.

Both changes are idempotent (``IF NOT EXISTS``) so that fresh dev DBs
bootstrapped from ``Base.metadata.create_all`` survive ``alembic upgrade``.
"""
from alembic import op
import sqlalchemy as sa


revision = "b8e2c4a1f3d7"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    # ── drugs catalog ────────────────────────────────────────────────────────
    if "drugs" not in inspector.get_table_names():
        op.create_table(
            "drugs",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("generic_name", sa.String(length=150), nullable=True),
            sa.Column("form", sa.String(length=50), nullable=True),
            sa.Column("strength", sa.String(length=50), nullable=True),
            sa.Column("unit", sa.String(length=20), nullable=True, server_default="viên"),
            sa.Column("default_dosage", sa.String(length=100), nullable=True),
            sa.Column("default_frequency", sa.String(length=100), nullable=True),
            sa.Column("default_duration", sa.String(length=100), nullable=True),
            sa.Column(
                "is_active",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("1"),
            ),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("idx_drug_name", "drugs", ["name"])
        op.create_index("idx_drug_generic_name", "drugs", ["generic_name"])

    # ── users.doctor_id ──────────────────────────────────────────────────────
    user_cols = {c["name"] for c in inspector.get_columns("users")}
    if "doctor_id" not in user_cols:
        with op.batch_alter_table("users") as batch_op:
            batch_op.add_column(
                sa.Column("doctor_id", sa.Integer(), nullable=True),
            )
            batch_op.create_foreign_key(
                "fk_users_doctor_id",
                "doctors",
                ["doctor_id"],
                ["id"],
                ondelete="SET NULL",
            )
        op.create_index("idx_users_doctor_id", "users", ["doctor_id"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if "users" in inspector.get_table_names():
        user_cols = {c["name"] for c in inspector.get_columns("users")}
        if "doctor_id" in user_cols:
            try:
                op.drop_index("idx_users_doctor_id", table_name="users")
            except Exception:
                pass
            with op.batch_alter_table("users") as batch_op:
                try:
                    batch_op.drop_constraint("fk_users_doctor_id", type_="foreignkey")
                except Exception:
                    pass
                batch_op.drop_column("doctor_id")

    if "drugs" in inspector.get_table_names():
        op.drop_index("idx_drug_generic_name", table_name="drugs")
        op.drop_index("idx_drug_name", table_name="drugs")
        op.drop_table("drugs")
