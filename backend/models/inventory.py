"""Inventory models — TASK-UI-19.5.

Three tables share the inventory domain:

- ``InventoryItem`` master catalog (medications, consumables) — links to ``Drug`` row
  for the medication case so the consultation autocomplete can surface live stock.
- ``InventoryBatch`` per-lot tracking for items with ``track_batches=True``.
  Sort by ``expiry_date asc`` for FIFO dispense.
- ``StockMovement`` append-only ledger — every qty change writes one row, including
  receives, dispenses (linked to medical_records), kiểm-kê adjustments, and expiry
  write-offs. Polymorphic ``reference_type`` + ``reference_id`` for forward links.
"""
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from backend.core.database import Base


# ── Constants (Python-level enums; stored as plain strings for migration safety) ──

ITEM_TYPES = ("medication", "consumable", "equipment_stock")
MOVEMENT_TYPES = ("receive", "dispense", "adjust", "expire_writeoff", "return")


class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String(50), nullable=False, unique=True)
    item_type = Column(String(20), nullable=False)   # one of ITEM_TYPES
    name = Column(String(150), nullable=False)
    unit = Column(String(20), nullable=False)        # "viên", "gói", "cái", "ml"
    category = Column(String(50), nullable=True)
    drug_id = Column(Integer, ForeignKey("drugs.id", ondelete="SET NULL"), nullable=True)
    min_stock = Column(Integer, nullable=False, default=0)
    track_batches = Column(Boolean, nullable=False, default=True)
    default_supplier = Column(String(150), nullable=True)
    cost_price = Column(Float, nullable=True)         # rolling latest cost — updated on receive
    sell_price = Column(Float, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    drug = relationship("Drug", lazy="joined")
    batches = relationship("InventoryBatch", back_populates="item", cascade="all, delete-orphan")
    movements = relationship("StockMovement", back_populates="item", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_inventory_items_type", "item_type"),
        Index("idx_inventory_items_category", "category"),
        Index("idx_inventory_items_drug", "drug_id"),
        Index("idx_inventory_items_active", "is_active"),
    )


class InventoryBatch(Base):
    """Per-lot tracking. Only created when ``InventoryItem.track_batches=True``.

    FIFO is implemented in ``stock_service`` by sorting active batches
    (``qty_remaining > 0``) by ``expiry_date asc``, then by ``received_date asc``
    as a tiebreaker. Expired batches are skipped — they must be written off via the
    dedicated flow.
    """
    __tablename__ = "inventory_batches"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    batch_no = Column(String(50), nullable=False)
    expiry_date = Column(Date, nullable=False)
    received_date = Column(Date, nullable=False)
    qty_received = Column(Integer, nullable=False)
    qty_remaining = Column(Integer, nullable=False)
    cost_per_unit = Column(Float, nullable=False)
    supplier = Column(String(150), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    item = relationship("InventoryItem", back_populates="batches")

    __table_args__ = (
        Index("idx_inventory_batches_item_expiry", "item_id", "expiry_date"),
        Index("idx_inventory_batches_expiry", "expiry_date"),
    )


class StockMovement(Base):
    """Append-only ledger — never updated after insert.

    ``qty_change`` is signed (+receive/+return, −dispense/−expire_writeoff, ± adjust).
    ``qty_after`` is the item's total qty_remaining (across all batches) AFTER this
    movement applied — useful for replay/audit without re-walking the whole ledger.

    ``reference_type`` is polymorphic so a single dispense can be traced back to
    its medical_record, a receive to a purchase order, etc. We don't use a proper
    polymorphic FK (would need 3 nullable FKs) — stick with type+id pair.
    """
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    batch_id = Column(Integer, ForeignKey("inventory_batches.id", ondelete="SET NULL"), nullable=True)
    movement_type = Column(String(20), nullable=False)   # one of MOVEMENT_TYPES
    qty_change = Column(Integer, nullable=False)
    qty_after = Column(Integer, nullable=False)
    reference_type = Column(String(30), nullable=True)
    reference_id = Column(Integer, nullable=True)
    unit_cost = Column(Float, nullable=True)
    performed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    item = relationship("InventoryItem", back_populates="movements")
    batch = relationship("InventoryBatch")
    performed_by_user = relationship("User", foreign_keys=[performed_by])

    __table_args__ = (
        Index("idx_stock_movements_item_created", "item_id", "created_at"),
        Index("idx_stock_movements_type", "movement_type"),
        Index("idx_stock_movements_ref", "reference_type", "reference_id"),
    )
