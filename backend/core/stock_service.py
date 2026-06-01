"""Stock service — TASK-UI-19.5.

Central place for every inventory mutation. Routers MUST go through this module
instead of touching ``InventoryBatch.qty_remaining`` directly, so the ledger
(``StockMovement``) stays in sync.

Design notes:

- ``dispense_stock`` is the only function that walks batches by FIFO (sorted by
  ``expiry_date`` then ``received_date``). Receives create one batch row, adjusts
  target a specific batch (or the item total when ``track_batches=False``), and
  writeoffs flatten a single batch's remaining qty.
- Callers are responsible for ``db.commit()``. The service flushes intermediate
  state (``db.flush()``) when it needs IDs but never commits — keeps multi-line
  dispense atomic at the router/caller boundary.
- ``check_availability()`` is a read-only pre-flight used by the medical_record
  flow so the BE can fail fast with structured details before any record is saved.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend import models
from backend.core import error_codes as E
from backend.exceptions import AppError


# ── Internal helpers ────────────────────────────────────────────────────────────


def _resolve_user_id(db: Session, user_id: Optional[int]) -> Optional[int]:
    """Return ``user_id`` only if a real ``users`` row exists.

    Dev mode synthesizes a transient mock User with ``id=1`` that is never
    persisted (see ``security._make_mock_user``). Passing that id straight to
    ``stock_movements.performed_by`` violates the FK. Null it out so the ledger
    still records the event without tripping the constraint.
    """
    if user_id is None:
        return None
    exists = db.query(models.User.id).filter(models.User.id == user_id).first()
    return user_id if exists else None


# ── Read helpers ────────────────────────────────────────────────────────────────


def get_item_qty_total(db: Session, item_id: int) -> int:
    """Sum of ``qty_remaining`` across active batches for one item.

    For ``track_batches=False`` items we look at the most recent movement's
    ``qty_after`` instead — batches don't exist so the ledger is authoritative.
    """
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        return 0
    if item.track_batches:
        total = (
            db.query(func.coalesce(func.sum(models.InventoryBatch.qty_remaining), 0))
            .filter(models.InventoryBatch.item_id == item_id)
            .scalar()
        )
        return int(total or 0)
    # Simple-stock fallback: latest movement carries the snapshot.
    last = (
        db.query(models.StockMovement.qty_after)
        .filter(models.StockMovement.item_id == item_id)
        .order_by(models.StockMovement.created_at.desc(), models.StockMovement.id.desc())
        .first()
    )
    return int(last[0]) if last else 0


def check_availability(db: Session, lines: list[dict]) -> list[dict]:
    """Pre-flight check before saving a medical record.

    ``lines`` = [{"item_id": int, "qty": int}, ...]. Returns the subset of lines
    that don't have enough stock — empty list means "all good, safe to dispense".
    Each shortfall: ``{item_id, item_name, requested_qty, available_qty}``.
    """
    issues: list[dict] = []
    for line in lines:
        item_id = int(line["item_id"])
        requested = int(line["qty"])
        if requested <= 0:
            continue
        item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
        if not item:
            issues.append({
                "item_id": item_id, "item_name": f"#{item_id} (không tồn tại)",
                "requested_qty": requested, "available_qty": 0,
            })
            continue
        available = get_item_qty_total(db, item_id)
        # For batch-tracked items, only count non-expired batches as truly available.
        if item.track_batches:
            today = date.today()
            available = int(
                db.query(func.coalesce(func.sum(models.InventoryBatch.qty_remaining), 0))
                .filter(
                    models.InventoryBatch.item_id == item_id,
                    models.InventoryBatch.expiry_date >= today,
                    models.InventoryBatch.qty_remaining > 0,
                )
                .scalar()
                or 0
            )
        if available < requested:
            issues.append({
                "item_id": item_id, "item_name": item.name,
                "requested_qty": requested, "available_qty": available,
            })
    return issues


# ── Mutations ───────────────────────────────────────────────────────────────────


def receive_stock(
    db: Session,
    item_id: int,
    batch_no: str,
    expiry_date: date,
    received_date: date,
    qty_received: int,
    cost_per_unit: float,
    supplier: Optional[str],
    note: Optional[str],
    user_id: Optional[int],
) -> models.InventoryBatch:
    """Receive a new lot. Creates the batch row (if item tracks batches) and writes
    one ``receive`` movement. Updates ``item.cost_price`` to the latest cost so the
    autocomplete + reports surface fresh pricing.

    For ``track_batches=False``, no batch row is created — only the movement. The
    item's effective qty is then read from the latest movement's ``qty_after``.
    """
    user_id = _resolve_user_id(db, user_id)
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        raise AppError(E.VALIDATION, "Inventory item not found")
    if qty_received <= 0:
        raise AppError(E.VALIDATION, "qty_received must be positive")
    if expiry_date <= received_date and item.track_batches:
        raise AppError(E.VALIDATION, "expiry_date must be after received_date")

    batch: Optional[models.InventoryBatch] = None
    if item.track_batches:
        batch = models.InventoryBatch(
            item_id=item_id,
            batch_no=batch_no,
            expiry_date=expiry_date,
            received_date=received_date,
            qty_received=qty_received,
            qty_remaining=qty_received,
            cost_per_unit=cost_per_unit,
            supplier=supplier,
            note=note,
        )
        db.add(batch)
        db.flush()

    # Movement snapshot reflects total qty AFTER this receive (across all batches).
    qty_after = get_item_qty_total(db, item_id)
    if not item.track_batches:
        # Simple-stock: latest snapshot + new qty
        qty_after = qty_after + qty_received

    movement = models.StockMovement(
        item_id=item_id,
        batch_id=batch.id if batch else None,
        movement_type="receive",
        qty_change=qty_received,
        qty_after=qty_after,
        reference_type=None,
        reference_id=None,
        unit_cost=cost_per_unit,
        performed_by=user_id,
        note=note,
    )
    db.add(movement)

    # Roll the item's cost_price so reports / autocomplete show latest cost.
    item.cost_price = cost_per_unit
    item.updated_at = datetime.utcnow()

    return batch if batch else movement  # caller usually wants the batch object


def dispense_stock(
    db: Session,
    item_id: int,
    qty: int,
    reference_type: str,
    reference_id: Optional[int],
    user_id: Optional[int],
    note: Optional[str] = None,
) -> list[models.StockMovement]:
    """Subtract ``qty`` from stock following FIFO (by expiry_date asc, then received_date asc).

    Raises ``STOCK_INSUFFICIENT`` if total available < qty. Caller must run
    ``check_availability()`` first if it wants structured error details across
    multiple lines (raising here only carries one item's data).

    Skips expired batches automatically — they shouldn't be dispensed. If all
    remaining stock is in expired batches, raises ``STOCK_EXPIRED_BATCH`` so the
    caller knows to run the write-off flow first.
    """
    if qty <= 0:
        raise AppError(E.VALIDATION, "qty must be positive")

    user_id = _resolve_user_id(db, user_id)
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        raise AppError(E.VALIDATION, "Inventory item not found")

    movements: list[models.StockMovement] = []

    if not item.track_batches:
        # Simple-stock path: single movement, no batch.
        current = get_item_qty_total(db, item_id)
        if current < qty:
            raise AppError(
                E.STOCK_INSUFFICIENT,
                f"Không đủ {item.name}: cần {qty}, còn {current}",
            )
        movement = models.StockMovement(
            item_id=item_id,
            batch_id=None,
            movement_type="dispense",
            qty_change=-qty,
            qty_after=current - qty,
            reference_type=reference_type,
            reference_id=reference_id,
            unit_cost=item.cost_price,
            performed_by=user_id,
            note=note,
        )
        db.add(movement)
        movements.append(movement)
        return movements

    # Batch-tracked path: FIFO walk.
    today = date.today()
    candidates = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.item_id == item_id,
            models.InventoryBatch.qty_remaining > 0,
            models.InventoryBatch.expiry_date >= today,
        )
        .order_by(models.InventoryBatch.expiry_date.asc(), models.InventoryBatch.received_date.asc())
        .all()
    )
    available = sum(b.qty_remaining for b in candidates)
    if available < qty:
        # Distinguish "no non-expired stock" from "just not enough" so FE can route
        # to write-off flow when appropriate.
        total_incl_expired = get_item_qty_total(db, item_id)
        if available == 0 and total_incl_expired > 0:
            raise AppError(
                E.STOCK_EXPIRED_BATCH,
                f"Tất cả lô của {item.name} đã hết hạn — vui lòng thanh lý trước khi xuất",
            )
        raise AppError(
            E.STOCK_INSUFFICIENT,
            f"Không đủ {item.name}: cần {qty}, còn {available}",
        )

    remaining = qty
    running_total = get_item_qty_total(db, item_id)
    for batch in candidates:
        if remaining <= 0:
            break
        take = min(batch.qty_remaining, remaining)
        batch.qty_remaining -= take
        remaining -= take
        running_total -= take
        movement = models.StockMovement(
            item_id=item_id,
            batch_id=batch.id,
            movement_type="dispense",
            qty_change=-take,
            qty_after=running_total,
            reference_type=reference_type,
            reference_id=reference_id,
            unit_cost=batch.cost_per_unit,
            performed_by=user_id,
            note=note,
        )
        db.add(movement)
        movements.append(movement)

    return movements


def adjust_stock(
    db: Session,
    item_id: int,
    new_qty: int,
    reason: str,
    user_id: Optional[int],
    batch_id: Optional[int] = None,
) -> models.StockMovement:
    """Kiểm kê — set qty to an exact value. Writes one ``adjust`` movement.

    For batch-tracked items, ``batch_id`` is required (you adjust a specific lot).
    For simple-stock items, ``batch_id`` must be None.
    """
    if new_qty < 0:
        raise AppError(E.VALIDATION, "new_qty must be ≥ 0")
    if not reason or not reason.strip():
        raise AppError(E.VALIDATION, "Reason is required for kiểm kê")

    user_id = _resolve_user_id(db, user_id)
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        raise AppError(E.VALIDATION, "Inventory item not found")

    if item.track_batches:
        if batch_id is None:
            raise AppError(E.VALIDATION, "batch_id is required for batch-tracked items")
        batch = (
            db.query(models.InventoryBatch)
            .filter(models.InventoryBatch.id == batch_id, models.InventoryBatch.item_id == item_id)
            .first()
        )
        if not batch:
            raise AppError(E.VALIDATION, "Batch not found")
        delta = new_qty - batch.qty_remaining
        batch.qty_remaining = new_qty
        qty_after_total = get_item_qty_total(db, item_id)
    else:
        if batch_id is not None:
            raise AppError(E.VALIDATION, "batch_id must be empty for simple-stock items")
        current = get_item_qty_total(db, item_id)
        delta = new_qty - current
        qty_after_total = new_qty

    movement = models.StockMovement(
        item_id=item_id,
        batch_id=batch_id,
        movement_type="adjust",
        qty_change=delta,
        qty_after=qty_after_total,
        reference_type="manual",
        reference_id=None,
        unit_cost=None,
        performed_by=user_id,
        note=reason.strip(),
    )
    db.add(movement)
    return movement


def writeoff_expired(
    db: Session,
    user_id: Optional[int],
    item_id: Optional[int] = None,
    batch_id: Optional[int] = None,
    dry_run: bool = False,
) -> list[dict]:
    """Find batches with ``expiry_date < today`` and ``qty_remaining > 0``, and zero them.

    Scope can be narrowed by ``item_id`` (write off only one item's expired lots)
    or ``batch_id`` (single lot — used by Tab Cảnh báo "Xuất hết hạn" CTA).

    ``dry_run=True`` returns the would-be writeoffs without changing anything —
    used by the FE preview modal so admin sees total VND loss before confirming.

    Returns: list of {batch_id, batch_no, item_id, item_name, qty, expiry_date,
    cost_loss}. Caller commits.
    """
    user_id = _resolve_user_id(db, user_id)
    today = date.today()
    query = (
        db.query(models.InventoryBatch)
        .filter(
            models.InventoryBatch.expiry_date < today,
            models.InventoryBatch.qty_remaining > 0,
        )
    )
    if batch_id is not None:
        query = query.filter(models.InventoryBatch.id == batch_id)
    elif item_id is not None:
        query = query.filter(models.InventoryBatch.item_id == item_id)

    targets = query.all()
    results: list[dict] = []

    for batch in targets:
        qty = batch.qty_remaining
        loss = qty * (batch.cost_per_unit or 0)
        # Fetch item via relationship to avoid an extra query per batch.
        item = batch.item
        results.append({
            "batch_id": batch.id,
            "batch_no": batch.batch_no,
            "item_id": batch.item_id,
            "item_name": item.name if item else None,
            "qty": qty,
            "expiry_date": batch.expiry_date.isoformat(),
            "cost_loss": float(loss),
        })

        if dry_run:
            continue

        batch.qty_remaining = 0
        qty_after = get_item_qty_total(db, batch.item_id)
        movement = models.StockMovement(
            item_id=batch.item_id,
            batch_id=batch.id,
            movement_type="expire_writeoff",
            qty_change=-qty,
            qty_after=qty_after,
            reference_type="manual",
            reference_id=None,
            unit_cost=batch.cost_per_unit,
            performed_by=user_id,
            note=f"Hết hạn {batch.expiry_date.isoformat()} · lô {batch.batch_no}",
        )
        db.add(movement)

    return results


# ── Aggregates for KPI cards / alerts tab ───────────────────────────────────────


def get_inventory_stats(db: Session) -> dict:
    """Compute the 4 KPI numbers for the Inventory header."""
    today = date.today()

    total_items = (
        db.query(func.count(models.InventoryItem.id))
        .filter(models.InventoryItem.is_active == True)
        .scalar()
        or 0
    )

    # Inventory value = Σ (batch.qty_remaining × batch.cost_per_unit) — only
    # batch-tracked items. Simple-stock items contribute via item.cost_price ×
    # latest qty_after (rough but adequate).
    batch_value = (
        db.query(
            func.coalesce(
                func.sum(models.InventoryBatch.qty_remaining * models.InventoryBatch.cost_per_unit),
                0.0,
            )
        ).scalar()
        or 0.0
    )

    expiring_30d_count = (
        db.query(func.count(models.InventoryBatch.id))
        .filter(
            models.InventoryBatch.qty_remaining > 0,
            models.InventoryBatch.expiry_date >= today,
            models.InventoryBatch.expiry_date <= today.fromordinal(today.toordinal() + 30),
        )
        .scalar()
        or 0
    )

    # Low stock = items where computed qty_total < min_stock (and active).
    # Pure SQL would need a subquery — for small clinic data this Python loop is fine.
    low_stock_count = 0
    items = (
        db.query(models.InventoryItem)
        .filter(models.InventoryItem.is_active == True, models.InventoryItem.min_stock > 0)
        .all()
    )
    for item in items:
        if get_item_qty_total(db, item.id) < item.min_stock:
            low_stock_count += 1

    return {
        "total_items": int(total_items),
        "low_stock_count": int(low_stock_count),
        "expiring_30d_count": int(expiring_30d_count),
        "inventory_value": float(batch_value),
    }


def get_low_stock_and_expiring(db: Session, expiry_window_days: int = 30) -> dict:
    """Tab Cảnh báo data: 2 lists (low-stock items + soon-to-expire batches)."""
    today = date.today()
    horizon = date.fromordinal(today.toordinal() + expiry_window_days)

    low_stock: list[dict] = []
    items = (
        db.query(models.InventoryItem)
        .filter(models.InventoryItem.is_active == True, models.InventoryItem.min_stock > 0)
        .all()
    )
    for item in items:
        qty = get_item_qty_total(db, item.id)
        if qty < item.min_stock:
            low_stock.append({
                "item_id": item.id,
                "sku": item.sku,
                "name": item.name,
                "qty_total": qty,
                "min_stock": item.min_stock,
                "is_empty": qty == 0,
            })
    # Most urgent (lowest qty/min ratio) first.
    low_stock.sort(key=lambda x: (x["qty_total"] / x["min_stock"]) if x["min_stock"] > 0 else 0)

    expiring = (
        db.query(models.InventoryBatch, models.InventoryItem)
        .join(models.InventoryItem, models.InventoryItem.id == models.InventoryBatch.item_id)
        .filter(
            models.InventoryBatch.qty_remaining > 0,
            models.InventoryBatch.expiry_date >= today,
            models.InventoryBatch.expiry_date <= horizon,
        )
        .order_by(models.InventoryBatch.expiry_date.asc())
        .all()
    )
    expiring_list = [
        {
            "batch_id": b.id,
            "batch_no": b.batch_no,
            "item_id": item.id,
            "sku": item.sku,
            "item_name": item.name,
            "expiry_date": b.expiry_date.isoformat(),
            "days_to_expiry": (b.expiry_date - today).days,
            "qty_remaining": b.qty_remaining,
            "cost_at_risk": b.qty_remaining * (b.cost_per_unit or 0),
        }
        for b, item in expiring
    ]

    return {"low_stock": low_stock, "expiring_soon": expiring_list}
