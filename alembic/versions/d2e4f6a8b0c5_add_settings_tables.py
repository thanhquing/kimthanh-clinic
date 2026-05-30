"""Add clinic_settings, services, notification_config tables (TASK-UI-19)

Revision ID: d2e4f6a8b0c5
Revises: c1d3e5f7a9b2
Create Date: 2026-05-31 09:00:00.000000

Supports TASK-UI-19 (Settings page with 5 tabs):
- ``clinic_settings`` (single-row): clinic name/hotline/address/working_hours JSONB
  /slot_duration/queue_prefix/marquee_text/VietQR bank account. Unblocks
  TASK-UI-03 (VietQR bank from DB) and TASK-UI-05 (marquee text from DB).
- ``services``: catalog dùng cho billing line items dropdown.
- ``notification_config`` (single-row): SMS/Zalo/Email adapter config + templates.

All idempotent: re-run safe via ``inspector.get_table_names()`` guard.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "d2e4f6a8b0c5"
down_revision = "c1d3e5f7a9b2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "clinic_settings" not in tables:
        op.create_table(
            "clinic_settings",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(200), nullable=False, server_default="Phòng khám KimThanh"),
            sa.Column("hotline", sa.String(30), nullable=False, server_default="1900 1234"),
            sa.Column("address", sa.Text(), nullable=False, server_default=""),
            sa.Column("working_hours", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
            sa.Column("slot_duration_minutes", sa.Integer(), nullable=False, server_default="30"),
            sa.Column("queue_prefix", sa.String(10), nullable=False, server_default="KT"),
            sa.Column("marquee_text", sa.Text(), nullable=False, server_default=""),
            sa.Column("vietqr_bank_id", sa.String(20), nullable=False, server_default="MB"),
            sa.Column("vietqr_account_number", sa.String(30), nullable=False, server_default=""),
            sa.Column("vietqr_account_name", sa.String(100), nullable=False, server_default=""),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("updated_by_user_id", sa.Integer(), nullable=True),
        )

    if "services" not in tables:
        op.create_table(
            "services",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(200), nullable=False),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("price", sa.Float(), nullable=False, server_default="0"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("idx_service_active", "services", ["is_active"])
        op.create_index("idx_service_name", "services", ["name"])

    if "notification_config" not in tables:
        op.create_table(
            "notification_config",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("sms_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("sms_provider", sa.String(50), nullable=True),
            sa.Column("sms_api_key", sa.Text(), nullable=True),
            sa.Column("sms_sender_name", sa.String(50), nullable=True),
            sa.Column("sms_template_appointment", sa.Text(), nullable=False, server_default=""),
            sa.Column("zalo_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("zalo_oa_id", sa.String(50), nullable=True),
            sa.Column("zalo_access_token", sa.Text(), nullable=True),
            sa.Column("zalo_template_appointment", sa.Text(), nullable=False, server_default=""),
            sa.Column("email_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("email_template_appointment_subject", sa.String(200), nullable=False, server_default=""),
            sa.Column("email_template_appointment_body", sa.Text(), nullable=False, server_default=""),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("updated_by_user_id", sa.Integer(), nullable=True),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "notification_config" in tables:
        op.drop_table("notification_config")

    if "services" in tables:
        op.drop_index("idx_service_name", table_name="services")
        op.drop_index("idx_service_active", table_name="services")
        op.drop_table("services")

    if "clinic_settings" in tables:
        op.drop_table("clinic_settings")
