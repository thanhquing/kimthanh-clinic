"""Add leads table (marketing landing contact form)

Revision ID: e7b1f4a2c9d8
Revises: c3a7d2e4f1b9
Create Date: 2026-05-27 16:00:00.000000

Supports TASK-UI-01 (landing page contact form). The `leads` table stores
inbound contact requests from the public marketing site.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "e7b1f4a2c9d8"
down_revision: Union[str, None] = "c3a7d2e4f1b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "leads",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=False),
        sa.Column("email", sa.String(length=100), nullable=True),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("source", sa.String(length=50), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
    )
    op.create_index("ix_leads_id", "leads", ["id"])
    op.create_index("ix_leads_phone", "leads", ["phone"])
    op.create_index("ix_leads_source", "leads", ["source"])


def downgrade() -> None:
    op.drop_index("ix_leads_source", table_name="leads")
    op.drop_index("ix_leads_phone", table_name="leads")
    op.drop_index("ix_leads_id", table_name="leads")
    op.drop_table("leads")
