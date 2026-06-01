"""Inventory schemas — TASK-UI-19.5."""
from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator


ItemType = Literal["medication", "consumable", "equipment_stock"]
MovementType = Literal["receive", "dispense", "adjust", "expire_writeoff", "return"]


# ── InventoryItem ───────────────────────────────────────────────────────────────


class InventoryItemBase(BaseModel):
    sku: str = Field(..., min_length=1, max_length=50)
    item_type: ItemType
    name: str = Field(..., min_length=1, max_length=150)
    unit: str = Field(..., min_length=1, max_length=20)
    category: Optional[str] = Field(None, max_length=50)
    drug_id: Optional[int] = None
    min_stock: int = Field(0, ge=0)
    track_batches: bool = True
    default_supplier: Optional[str] = Field(None, max_length=150)
    cost_price: Optional[float] = Field(None, ge=0)
    sell_price: Optional[float] = Field(None, ge=0)
    is_active: bool = True
    notes: Optional[str] = Field(None, max_length=2000)


class InventoryItemCreate(InventoryItemBase):
    pass


class InventoryItemUpdate(BaseModel):
    sku: Optional[str] = Field(None, min_length=1, max_length=50)
    item_type: Optional[ItemType] = None
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    unit: Optional[str] = Field(None, min_length=1, max_length=20)
    category: Optional[str] = Field(None, max_length=50)
    drug_id: Optional[int] = None
    min_stock: Optional[int] = Field(None, ge=0)
    track_batches: Optional[bool] = None
    default_supplier: Optional[str] = Field(None, max_length=150)
    cost_price: Optional[float] = Field(None, ge=0)
    sell_price: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None
    notes: Optional[str] = Field(None, max_length=2000)


class InventoryItem(InventoryItemBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class InventoryItemWithStock(InventoryItem):
    """Read schema augmented with computed stock fields — used by list endpoints."""
    qty_total: int = 0
    batch_count: int = 0
    nearest_expiry: Optional[date] = None   # earliest expiry across active batches
    days_to_nearest_expiry: Optional[int] = None  # negative if already expired
    is_low_stock: bool = False


# ── InventoryBatch ──────────────────────────────────────────────────────────────


class InventoryBatchBase(BaseModel):
    batch_no: str = Field(..., min_length=1, max_length=50)
    expiry_date: date
    received_date: date
    qty_received: int = Field(..., gt=0)
    cost_per_unit: float = Field(..., ge=0)
    supplier: Optional[str] = Field(None, max_length=150)
    note: Optional[str] = Field(None, max_length=2000)

    @field_validator("expiry_date")
    @classmethod
    def expiry_after_received(cls, v: date, info) -> date:
        received = info.data.get("received_date")
        if received and v <= received:
            raise ValueError("expiry_date must be after received_date")
        return v


class InventoryBatchCreate(InventoryBatchBase):
    pass


class InventoryBatchUpdate(BaseModel):
    """Only allow editing fields that don't break ledger integrity.

    Notably, ``qty_received`` is NOT editable post-creation — use ``adjust`` flow
    instead so the change shows up in stock_movements.
    """
    batch_no: Optional[str] = Field(None, min_length=1, max_length=50)
    expiry_date: Optional[date] = None
    supplier: Optional[str] = Field(None, max_length=150)
    note: Optional[str] = Field(None, max_length=2000)


class InventoryBatch(InventoryBatchBase):
    id: int
    item_id: int
    qty_remaining: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ── StockMovement ───────────────────────────────────────────────────────────────


class StockMovement(BaseModel):
    id: int
    item_id: int
    batch_id: Optional[int] = None
    movement_type: MovementType
    qty_change: int
    qty_after: int
    reference_type: Optional[str] = None
    reference_id: Optional[int] = None
    unit_cost: Optional[float] = None
    performed_by: Optional[int] = None
    note: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Action payloads ─────────────────────────────────────────────────────────────


class DispenseLine(BaseModel):
    """One line in a dispense request (used both for manual dispense and auto-deduct from medical record)."""
    item_id: int
    qty: int = Field(..., gt=0)


class DispenseManualRequest(BaseModel):
    qty: int = Field(..., gt=0)
    reason: str = Field(..., min_length=1, max_length=500)


class AdjustRequest(BaseModel):
    """Kiểm kê. If ``batch_id`` provided, adjust that specific batch; otherwise
    adjust the item's total (only valid when ``track_batches=False``)."""
    batch_id: Optional[int] = None
    new_qty: int = Field(..., ge=0)
    reason: str = Field(..., min_length=1, max_length=500)


class StockAvailabilityIssue(BaseModel):
    """Returned in 4045 error detail — one entry per item that's short."""
    item_id: int
    item_name: str
    requested_qty: int
    available_qty: int


class InventoryStats(BaseModel):
    total_items: int
    low_stock_count: int
    expiring_30d_count: int
    inventory_value: float
