"""Add doctor_shifts table (TASK-UI-12 doctor weekly schedule)

Revision ID: c1d3e5f7a9b2
Revises: b8e2c4a1f3d7
Create Date: 2026-05-30 16:00:00.000000

Supports TASK-UI-12. Each row is a recurring weekly availability slot for a doctor:
``weekday`` 0..6 + ``start_time``/``end_time`` strings (HH:MM). Used by the
doctor-detail page's schedule grid (7 columns × N rows).
"""
from alembic import op
import sqlalchemy as sa


revision = "c1d3e5f7a9b2"
down_revision = "b8e2c4a1f3d7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if "doctor_shifts" not in inspector.get_table_names():
        op.create_table(
            "doctor_shifts",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("doctor_id", sa.Integer(), sa.ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False),
            sa.Column("weekday", sa.Integer(), nullable=False),
            sa.Column("start_time", sa.String(length=5), nullable=False),
            sa.Column("end_time", sa.String(length=5), nullable=False),
            sa.Column("note", sa.String(length=200), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint("doctor_id", "weekday", "start_time", name="uq_doctor_shift_slot"),
        )
        op.create_index("idx_doctor_shift_doctor_weekday", "doctor_shifts", ["doctor_id", "weekday"])
        op.create_index("ix_doctor_shifts_doctor_id", "doctor_shifts", ["doctor_id"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "doctor_shifts" in inspector.get_table_names():
        op.drop_index("ix_doctor_shifts_doctor_id", table_name="doctor_shifts")
        op.drop_index("idx_doctor_shift_doctor_weekday", table_name="doctor_shifts")
        op.drop_table("doctor_shifts")
