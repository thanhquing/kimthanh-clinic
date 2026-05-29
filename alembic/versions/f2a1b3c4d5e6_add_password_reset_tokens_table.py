"""Add password_reset_tokens table

Revision ID: f2a1b3c4d5e6
Revises: e7b1f4a2c9d8
Create Date: 2026-05-28 10:00:00.000000

Supports TASK-UI-02 (forgot-password flow). Stores short-lived, single-use
tokens that are emailed to users so they can reset their password without
admin intervention.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f2a1b3c4d5e6"
down_revision: Union[str, None] = "e7b1f4a2c9d8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "password_reset_tokens",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("token", sa.String(length=255), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
    )
    op.create_index("ix_prt_id", "password_reset_tokens", ["id"])
    op.create_index("ix_prt_token", "password_reset_tokens", ["token"], unique=True)
    op.create_index("ix_prt_user_id", "password_reset_tokens", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_prt_user_id", table_name="password_reset_tokens")
    op.drop_index("ix_prt_token", table_name="password_reset_tokens")
    op.drop_index("ix_prt_id", table_name="password_reset_tokens")
    op.drop_table("password_reset_tokens")
