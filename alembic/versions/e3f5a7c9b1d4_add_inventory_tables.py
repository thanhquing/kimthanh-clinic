"""Add inventory tables — TASK-UI-19.5

Revision ID: e3f5a7c9b1d4
Revises: d2e4f6a8b0c5
Create Date: 2026-06-XX 00:00:00.000000

Adds 4 tables:

- ``inventory_items`` — master catalog (drugs/consumables/equipment-as-tracked-stock).
- ``inventory_batches`` — per-lot tracking for items with ``track_batches=True``.
- ``stock_movements`` — append-only ledger of every qty change.
- ``equipment_assets`` — separate asset register for equipment (model semantics
  differ from stock — each row is one physical unit).

Idempotent (``IF NOT EXISTS`` checks via inspector) so fresh dev DBs bootstrapped
from ``Base.metadata.create_all`` survive ``alembic upgrade``.
"""
from alembic import op
import sqlalchemy as sa


revision = "e3f5a7c9b1d4"
down_revision = "d2e4f6a8b0c5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    # ── inventory_items ─────────────────────────────────────────────────────
    if "inventory_items" not in existing:
        op.create_table(
            "inventory_items",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("sku", sa.String(length=50), nullable=False),
            sa.Column("item_type", sa.String(length=20), nullable=False),  # medication|consumable|equipment_stock
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("unit", sa.String(length=20), nullable=False),
            sa.Column("category", sa.String(length=50), nullable=True),
            sa.Column("drug_id", sa.Integer(), sa.ForeignKey("drugs.id", ondelete="SET NULL"), nullable=True),
            sa.Column("min_stock", sa.Integer(), nullable=False, server_default="0"),
            sa.Column(
                "track_batches",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("TRUE"),
            ),
            sa.Column("default_supplier", sa.String(length=150), nullable=True),
            sa.Column("cost_price", sa.Float(), nullable=True),
            sa.Column("sell_price", sa.Float(), nullable=True),
            sa.Column(
                "is_active",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("TRUE"),
            ),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint("sku", name="uq_inventory_items_sku"),
        )
        op.create_index("idx_inventory_items_type", "inventory_items", ["item_type"])
        op.create_index("idx_inventory_items_category", "inventory_items", ["category"])
        op.create_index("idx_inventory_items_drug", "inventory_items", ["drug_id"])
        op.create_index("idx_inventory_items_active", "inventory_items", ["is_active"])

    # ── inventory_batches ────────────────────────────────────────────────────
    if "inventory_batches" not in existing:
        op.create_table(
            "inventory_batches",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "item_id",
                sa.Integer(),
                sa.ForeignKey("inventory_items.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column("batch_no", sa.String(length=50), nullable=False),
            sa.Column("expiry_date", sa.Date(), nullable=False),
            sa.Column("received_date", sa.Date(), nullable=False),
            sa.Column("qty_received", sa.Integer(), nullable=False),
            sa.Column("qty_remaining", sa.Integer(), nullable=False),
            sa.Column("cost_per_unit", sa.Float(), nullable=False),
            sa.Column("supplier", sa.String(length=150), nullable=True),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("idx_inventory_batches_item_expiry", "inventory_batches", ["item_id", "expiry_date"])
        op.create_index("idx_inventory_batches_expiry", "inventory_batches", ["expiry_date"])

    # ── stock_movements ──────────────────────────────────────────────────────
    if "stock_movements" not in existing:
        op.create_table(
            "stock_movements",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "item_id",
                sa.Integer(),
                sa.ForeignKey("inventory_items.id", ondelete="CASCADE"),
                nullable=False,
            ),
            sa.Column(
                "batch_id",
                sa.Integer(),
                sa.ForeignKey("inventory_batches.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("movement_type", sa.String(length=20), nullable=False),  # receive|dispense|adjust|expire_writeoff|return
            sa.Column("qty_change", sa.Integer(), nullable=False),
            sa.Column("qty_after", sa.Integer(), nullable=False),
            sa.Column("reference_type", sa.String(length=30), nullable=True),  # medical_record|manual|purchase_order
            sa.Column("reference_id", sa.Integer(), nullable=True),
            sa.Column("unit_cost", sa.Float(), nullable=True),
            sa.Column(
                "performed_by",
                sa.Integer(),
                sa.ForeignKey("users.id", ondelete="SET NULL"),
                nullable=True,
            ),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
        )
        op.create_index("idx_stock_movements_item_created", "stock_movements", ["item_id", "created_at"])
        op.create_index("idx_stock_movements_type", "stock_movements", ["movement_type"])
        op.create_index("idx_stock_movements_ref", "stock_movements", ["reference_type", "reference_id"])

    # ── equipment_assets ─────────────────────────────────────────────────────
    if "equipment_assets" not in existing:
        op.create_table(
            "equipment_assets",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(length=150), nullable=False),
            sa.Column("category", sa.String(length=50), nullable=True),
            sa.Column("serial_number", sa.String(length=100), nullable=True),
            sa.Column("purchase_date", sa.Date(), nullable=True),
            sa.Column("purchase_price", sa.Float(), nullable=True),
            sa.Column("warranty_until", sa.Date(), nullable=True),
            sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),  # active|maintenance|retired|lost
            sa.Column("location", sa.String(length=100), nullable=True),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.text("CURRENT_TIMESTAMP"),
                nullable=False,
            ),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
            sa.UniqueConstraint("serial_number", name="uq_equipment_serial"),
        )
        op.create_index("idx_equipment_status", "equipment_assets", ["status"])
        op.create_index("idx_equipment_category", "equipment_assets", ["category"])


def downgrade() -> None:
    for table in ("stock_movements", "inventory_batches", "inventory_items", "equipment_assets"):
        try:
            op.drop_table(table)
        except Exception:
            pass
