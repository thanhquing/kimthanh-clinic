"""Add payment_intents table

Revision ID: a1b2c3d4e5f6
Revises: f2a1b3c4d5e6
Create Date: 2026-05-29 10:00:00.000000

Supports TASK-UI-03 (VietQR pre-pay flow). Tracks pending bank-transfer
payment intents created when a patient selects "Thanh toán trước" during
online booking. Status moves PENDING → PAID once transfer is confirmed.
"""
from alembic import op
import sqlalchemy as sa

revision = 'a1b2c3d4e5f6'
down_revision = 'f2a1b3c4d5e6'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'payment_intents',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('intent_id', sa.String(length=30), nullable=False),
        sa.Column('appointment_id', sa.String(length=20), nullable=False),
        sa.Column('amount', sa.Float(), nullable=False),
        sa.Column('currency', sa.String(length=3), nullable=False, server_default='VND'),
        sa.Column('bank_id', sa.String(length=20), nullable=False, server_default='MB'),
        sa.Column('account_number', sa.String(length=30), nullable=False),
        sa.Column('account_name', sa.String(length=100), nullable=False),
        sa.Column('memo', sa.String(length=100), nullable=False),
        sa.Column('status', sa.Enum('pending', 'paid', 'expired', 'cancelled', name='paymentintentstatusenum'), nullable=False, server_default='pending'),
        sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()')),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_payment_intents_id', 'payment_intents', ['id'], unique=False)
    op.create_index('ix_payment_intents_intent_id', 'payment_intents', ['intent_id'], unique=True)
    op.create_index('idx_pi_appointment', 'payment_intents', ['appointment_id'], unique=False)
    op.create_index('idx_pi_status', 'payment_intents', ['status'], unique=False)


def downgrade() -> None:
    op.drop_index('idx_pi_status', table_name='payment_intents')
    op.drop_index('idx_pi_appointment', table_name='payment_intents')
    op.drop_index('ix_payment_intents_intent_id', table_name='payment_intents')
    op.drop_index('ix_payment_intents_id', table_name='payment_intents')
    op.drop_table('payment_intents')
    op.execute("DROP TYPE IF EXISTS paymentintentstatusenum")
