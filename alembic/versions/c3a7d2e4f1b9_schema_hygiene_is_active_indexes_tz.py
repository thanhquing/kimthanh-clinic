"""Schema hygiene: Patient.is_active, FK indexes, timezone-aware datetimes

Revision ID: c3a7d2e4f1b9
Revises: 1a4cc2df98eb
Create Date: 2026-05-22 12:00:00.000000

Covers tasks AS-020, AS-023, AS-025 from docs/api-schema-review.md.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c3a7d2e4f1b9"
down_revision: Union[str, None] = "1a4cc2df98eb"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Idempotent variant: some installations previously ran SQLAlchemy's
    # `Base.metadata.create_all()` at startup, which may have already created
    # `is_active` and several of these indexes from the model declarations.
    # We use `IF NOT EXISTS` so the migration succeeds whether the DB is fresh
    # or already partially set up by `create_all`.

    # AS-020 — Patient soft-delete / lifecycle flag.
    op.execute(
        "ALTER TABLE patients "
        "ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE"
    )

    # AS-025 — missing indexes on foreign-key / search columns.
    op.execute("CREATE INDEX IF NOT EXISTS idx_bill_appointment ON bills (appointment_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_bill_item_bill ON bill_items (bill_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_medical_record_patient ON medical_records (patient_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_medical_record_doctor ON medical_records (doctor_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_medical_record_visit_date ON medical_records (visit_date)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_appointment_created_by ON appointments (created_by)")

    # AS-023 — promote naive DateTime columns to timezone-aware.
    # PostgreSQL needs an explicit USING clause to cast TIMESTAMP → TIMESTAMPTZ.
    # Assume stored timestamps are UTC (consistent with FastAPI conventions).
    op.execute(
        "ALTER TABLE appointments "
        "ALTER COLUMN scheduled_datetime TYPE TIMESTAMP WITH TIME ZONE "
        "USING scheduled_datetime AT TIME ZONE 'UTC'"
    )
    op.execute(
        "ALTER TABLE bills "
        "ALTER COLUMN bill_date TYPE TIMESTAMP WITH TIME ZONE "
        "USING bill_date AT TIME ZONE 'UTC'"
    )
    op.execute(
        "ALTER TABLE bills "
        "ALTER COLUMN due_date TYPE TIMESTAMP WITH TIME ZONE "
        "USING due_date AT TIME ZONE 'UTC'"
    )
    op.execute(
        "ALTER TABLE payments "
        "ALTER COLUMN payment_date TYPE TIMESTAMP WITH TIME ZONE "
        "USING payment_date AT TIME ZONE 'UTC'"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE payments ALTER COLUMN payment_date TYPE TIMESTAMP WITHOUT TIME ZONE")
    op.execute("ALTER TABLE bills ALTER COLUMN due_date TYPE TIMESTAMP WITHOUT TIME ZONE")
    op.execute("ALTER TABLE bills ALTER COLUMN bill_date TYPE TIMESTAMP WITHOUT TIME ZONE")
    op.execute("ALTER TABLE appointments ALTER COLUMN scheduled_datetime TYPE TIMESTAMP WITHOUT TIME ZONE")

    op.execute("DROP INDEX IF EXISTS idx_appointment_created_by")
    op.execute("DROP INDEX IF EXISTS idx_medical_record_visit_date")
    op.execute("DROP INDEX IF EXISTS idx_medical_record_doctor")
    op.execute("DROP INDEX IF EXISTS idx_medical_record_patient")
    op.execute("DROP INDEX IF EXISTS idx_bill_item_bill")
    op.execute("DROP INDEX IF EXISTS idx_bill_appointment")

    op.execute("ALTER TABLE patients DROP COLUMN IF EXISTS is_active")
