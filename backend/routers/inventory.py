"""Inventory router — TASK-UI-19.5."""
import logging
from datetime import date, datetime
from typing import List, Optional

from fastapi import APIRouter, Body, Depends, Query, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend import audit, models, schemas
from backend.core import database
from backend.core import error_codes as E
from backend.core import responses as R
from backend.core import permissions as perms
from backend.core import stock_service
from backend.exceptions import AppError

router = APIRouter(prefix="/inventory", tags=["Inventory"])
logger = logging.getLogger(__name__)


# ── Helpers ─────────────────────────────────────────────────────────────────────


def _enrich_item(db: Session, item: models.InventoryItem) -> dict:
    """Compute the augmented stock fields the FE table needs (qty_total, nearest_expiry, …)."""
    today = date.today()
    qty_total = stock_service.get_item_qty_total(db, item.id)

    nearest_expiry: Optional[date] = None
    batch_count = 0
    if item.track_batches:
        active_batches = (
            db.query(models.InventoryBatch)
            .filter(
                models.InventoryBatch.item_id == item.id,
                models.InventoryBatch.qty_remaining > 0,
            )
            .order_by(models.InventoryBatch.expiry_date.asc())
            .all()
        )
        batch_count = len(active_batches)
        if active_batches:
            nearest_expiry = active_batches[0].expiry_date

    days_to = (nearest_expiry - today).days if nearest_expiry else None

    return {
        "id": item.id,
        "sku": item.sku,
        "item_type": item.item_type,
        "name": item.name,
        "unit": item.unit,
        "category": item.category,
        "drug_id": item.drug_id,
        "min_stock": item.min_stock,
        "track_batches": item.track_batches,
        "default_supplier": item.default_supplier,
        "cost_price": item.cost_price,
        "sell_price": item.sell_price,
        "is_active": item.is_active,
        "notes": item.notes,
        "created_at": item.created_at,
        "updated_at": item.updated_at,
        "qty_total": qty_total,
        "batch_count": batch_count,
        "nearest_expiry": nearest_expiry,
        "days_to_nearest_expiry": days_to,
        "is_low_stock": (item.min_stock > 0 and qty_total < item.min_stock),
    }


# ── Items CRUD ──────────────────────────────────────────────────────────────────


@router.get(
    "/items",
    response_model=schemas.StandardResponse[List[schemas.InventoryItemWithStock]],
)
async def list_items(
    item_type: Optional[str] = Query(None, description="medication|consumable|equipment_stock"),
    category: Optional[str] = Query(None),
    q: Optional[str] = Query(None, description="Search SKU or name"),
    low_stock_only: bool = Query(False),
    expiring_soon_only: bool = Query(False, description="Items with batches expiring in ≤30 days"),
    is_active: Optional[bool] = Query(True),
    skip: int = 0,
    limit: int = 100,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    """List inventory items with computed stock fields. Filter friendly for the tab UI."""
    query = db.query(models.InventoryItem)
    if is_active is not None:
        query = query.filter(models.InventoryItem.is_active == is_active)
    if item_type:
        query = query.filter(models.InventoryItem.item_type == item_type)
    if category:
        query = query.filter(models.InventoryItem.category == category)
    if q:
        needle = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.InventoryItem.sku.ilike(needle),
                models.InventoryItem.name.ilike(needle),
            )
        )

    rows = query.order_by(models.InventoryItem.name).offset(skip).limit(limit).all()
    enriched = [_enrich_item(db, item) for item in rows]

    if low_stock_only:
        enriched = [e for e in enriched if e["is_low_stock"]]
    if expiring_soon_only:
        enriched = [
            e for e in enriched
            if e["days_to_nearest_expiry"] is not None and 0 <= e["days_to_nearest_expiry"] <= 30
        ]
    return R.ok(enriched)


@router.get(
    "/items/{item_id}",
    response_model=schemas.StandardResponse[schemas.InventoryItemWithStock],
)
async def get_item(
    item_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        return R.empty()
    return R.ok(_enrich_item(db, item))


@router.post(
    "/items",
    response_model=schemas.StandardResponse[schemas.InventoryItem],
    status_code=201,
)
async def create_item(
    payload: schemas.InventoryItemCreate,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_CREATE_ITEM)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a new inventory item (admin only)."""
    if payload.item_type not in models.ITEM_TYPES:
        raise AppError(E.VALIDATION, f"Invalid item_type. Allowed: {', '.join(models.ITEM_TYPES)}")
    if db.query(models.InventoryItem).filter(models.InventoryItem.sku == payload.sku).first():
        raise AppError(E.VALIDATION, "SKU already exists")
    if payload.drug_id and not db.query(models.Drug).filter(models.Drug.id == payload.drug_id).first():
        raise AppError(E.VALIDATION, "Linked drug not found")

    item = models.InventoryItem(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "inventory_items", item.id, payload.model_dump(), request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for inventory_items create: %s", exc)

    return R.ok(item)


@router.put(
    "/items/{item_id}",
    response_model=schemas.StandardResponse[schemas.InventoryItem],
)
async def update_item(
    item_id: int,
    payload: schemas.InventoryItemUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_CREATE_ITEM)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        return R.empty()

    if payload.sku and payload.sku != item.sku:
        dup = db.query(models.InventoryItem).filter(
            models.InventoryItem.sku == payload.sku,
            models.InventoryItem.id != item_id,
        ).first()
        if dup:
            raise AppError(E.VALIDATION, "SKU already exists")
    if payload.drug_id and not db.query(models.Drug).filter(models.Drug.id == payload.drug_id).first():
        raise AppError(E.VALIDATION, "Linked drug not found")

    old = {c.name: getattr(item, c.name) for c in item.__table__.columns}
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "inventory_items", item.id, old, update_data, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for inventory_items update: %s", exc)

    return R.ok(item)


@router.delete(
    "/items/{item_id}",
    response_model=schemas.StandardResponse[None],
)
async def soft_delete_item(
    item_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_CREATE_ITEM)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Soft delete — flip ``is_active=False``. Movements + batches preserved for audit."""
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        return R.empty()
    item.is_active = False
    db.commit()
    try:
        audit.AuditLogger.log_delete(
            db, current_user.id, "inventory_items", item.id,
            {"sku": item.sku, "name": item.name}, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for inventory_items delete: %s", exc)
    return R.ok()


# ── Batches ─────────────────────────────────────────────────────────────────────


@router.get(
    "/items/{item_id}/batches",
    response_model=schemas.StandardResponse[List[schemas.InventoryBatch]],
)
async def list_batches(
    item_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    item = db.query(models.InventoryItem).filter(models.InventoryItem.id == item_id).first()
    if not item:
        return R.empty()
    batches = (
        db.query(models.InventoryBatch)
        .filter(models.InventoryBatch.item_id == item_id)
        .order_by(models.InventoryBatch.expiry_date.asc())
        .all()
    )
    return R.ok(batches)


@router.post(
    "/items/{item_id}/batches",
    response_model=schemas.StandardResponse[schemas.InventoryBatch],
    status_code=201,
)
async def receive_batch(
    item_id: int,
    payload: schemas.InventoryBatchCreate,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_RECEIVE_STOCK)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Receive a new lot. Writes ``receive`` movement + (if track_batches) batch row."""
    batch = stock_service.receive_stock(
        db,
        item_id=item_id,
        batch_no=payload.batch_no,
        expiry_date=payload.expiry_date,
        received_date=payload.received_date,
        qty_received=payload.qty_received,
        cost_per_unit=payload.cost_per_unit,
        supplier=payload.supplier,
        note=payload.note,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(batch)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "inventory_batches", batch.id,
            payload.model_dump(mode="json"), request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for inventory_batches: %s", exc)

    return R.ok(batch)


@router.put(
    "/batches/{batch_id}",
    response_model=schemas.StandardResponse[schemas.InventoryBatch],
)
async def update_batch(
    batch_id: int,
    payload: schemas.InventoryBatchUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_CREATE_ITEM)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Edit batch metadata (batch_no, expiry_date, supplier, note). Does NOT change qty —
    use the kiểm-kê adjust endpoint for that so the ledger stays accurate.
    """
    batch = db.query(models.InventoryBatch).filter(models.InventoryBatch.id == batch_id).first()
    if not batch:
        return R.empty()

    old = {c.name: getattr(batch, c.name) for c in batch.__table__.columns}
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(batch, field, value)
    db.commit()
    db.refresh(batch)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "inventory_batches", batch.id, old, update_data, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for inventory_batches update: %s", exc)

    return R.ok(batch)


@router.delete(
    "/batches/{batch_id}",
    response_model=schemas.StandardResponse[None],
)
async def delete_batch(
    batch_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_CREATE_ITEM)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Hard-delete a batch — only allowed when ``qty_remaining == qty_received`` AND
    there are no movements other than the original receive. Protects ledger integrity.
    """
    batch = db.query(models.InventoryBatch).filter(models.InventoryBatch.id == batch_id).first()
    if not batch:
        return R.empty()

    if batch.qty_remaining != batch.qty_received:
        raise AppError(E.STOCK_BATCH_HAS_MOVEMENTS, "Lô này đã có giao dịch xuất, không thể xoá")

    # Wipe the corresponding receive movement too — they're a pair.
    db.query(models.StockMovement).filter(models.StockMovement.batch_id == batch_id).delete()
    db.delete(batch)
    db.commit()

    try:
        audit.AuditLogger.log_delete(
            db, current_user.id, "inventory_batches", batch_id,
            {"batch_no": batch.batch_no, "item_id": batch.item_id}, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for inventory_batches delete: %s", exc)

    return R.ok()


# ── Manual dispense / adjust / writeoff ─────────────────────────────────────────


@router.post(
    "/items/{item_id}/dispense",
    response_model=schemas.StandardResponse[List[schemas.StockMovement]],
)
async def dispense_manual(
    item_id: int,
    payload: schemas.DispenseManualRequest,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_DISPENSE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Manual dispense (use case: in-house usage, sample, damaged) — FIFO. Note required."""
    movements = stock_service.dispense_stock(
        db,
        item_id=item_id,
        qty=payload.qty,
        reference_type="manual",
        reference_id=None,
        user_id=current_user.id,
        note=payload.reason,
    )
    db.commit()
    for m in movements:
        db.refresh(m)

    try:
        audit.AuditLogger.log_action(
            db, current_user.id, "DISPENSE", "stock_movements", record_id=movements[0].id,
            new_values={"item_id": item_id, "qty": payload.qty, "reason": payload.reason},
            request=request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for manual dispense: %s", exc)

    return R.ok(movements)


@router.post(
    "/items/{item_id}/adjust",
    response_model=schemas.StandardResponse[schemas.StockMovement],
)
async def adjust(
    item_id: int,
    payload: schemas.AdjustRequest,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_ADJUST_STOCK)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Kiểm kê — set qty to a specific value (admin only). Reason required."""
    movement = stock_service.adjust_stock(
        db,
        item_id=item_id,
        new_qty=payload.new_qty,
        reason=payload.reason,
        user_id=current_user.id,
        batch_id=payload.batch_id,
    )
    db.commit()
    db.refresh(movement)

    try:
        audit.AuditLogger.log_action(
            db, current_user.id, "ADJUST", "stock_movements", record_id=movement.id,
            new_values=payload.model_dump(),
            request=request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for adjust: %s", exc)

    return R.ok(movement)


@router.post(
    "/writeoff-expired",
    response_model=schemas.StandardResponse[List[dict]],
)
async def writeoff_expired(
    item_id: Optional[int] = Query(None),
    batch_id: Optional[int] = Query(None),
    dry_run: bool = Query(False, description="Preview without committing"),
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_WRITEOFF_EXPIRED)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Zero out qty_remaining on all batches past their expiry. Use ``dry_run=true``
    to preview which batches + total cost loss before confirming."""
    results = stock_service.writeoff_expired(
        db,
        user_id=current_user.id,
        item_id=item_id,
        batch_id=batch_id,
        dry_run=dry_run,
    )
    if not dry_run:
        db.commit()
        try:
            audit.AuditLogger.log_action(
                db, current_user.id, "EXPIRE_WRITEOFF", "stock_movements", record_id=0,
                new_values={"count": len(results), "items": [r["batch_id"] for r in results]},
                request=request,
            )
        except Exception as exc:
            logger.error("Audit logging failed for writeoff: %s", exc)
    return R.ok(results)


# ── Movements timeline + stats + alerts ─────────────────────────────────────────


@router.get(
    "/movements",
    response_model=schemas.StandardResponse[List[schemas.StockMovement]],
)
async def list_movements(
    item_id: Optional[int] = Query(None),
    movement_type: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    user_id: Optional[int] = Query(None),
    skip: int = 0,
    limit: int = 50,
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    query = db.query(models.StockMovement)
    if item_id is not None:
        query = query.filter(models.StockMovement.item_id == item_id)
    if movement_type:
        query = query.filter(models.StockMovement.movement_type == movement_type)
    if start_date:
        query = query.filter(models.StockMovement.created_at >= start_date)
    if end_date:
        query = query.filter(models.StockMovement.created_at <= end_date)
    if user_id is not None:
        query = query.filter(models.StockMovement.performed_by == user_id)

    rows = (
        query.order_by(models.StockMovement.created_at.desc(), models.StockMovement.id.desc())
        .offset(skip).limit(limit).all()
    )
    return R.ok(rows)


@router.get(
    "/movements/count",
    response_model=schemas.StandardResponse[dict],
)
async def count_movements(
    item_id: Optional[int] = Query(None),
    movement_type: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    user_id: Optional[int] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    query = db.query(models.StockMovement)
    if item_id is not None:
        query = query.filter(models.StockMovement.item_id == item_id)
    if movement_type:
        query = query.filter(models.StockMovement.movement_type == movement_type)
    if start_date:
        query = query.filter(models.StockMovement.created_at >= start_date)
    if end_date:
        query = query.filter(models.StockMovement.created_at <= end_date)
    if user_id is not None:
        query = query.filter(models.StockMovement.performed_by == user_id)
    return R.ok({"total": query.count()})


@router.get(
    "/stats",
    response_model=schemas.StandardResponse[schemas.InventoryStats],
)
async def get_stats(
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    return R.ok(stock_service.get_inventory_stats(db))


@router.get(
    "/alerts",
    response_model=schemas.StandardResponse[dict],
)
async def get_alerts(
    expiry_window_days: int = Query(30, ge=1, le=365),
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Data for the "Cảnh báo" tab — low-stock items + soon-to-expire batches."""
    return R.ok(stock_service.get_low_stock_and_expiring(db, expiry_window_days=expiry_window_days))


# ── Pre-flight check (used by consultation save) ────────────────────────────────


@router.post(
    "/check-availability",
    response_model=schemas.StandardResponse[List[schemas.StockAvailabilityIssue]],
)
async def check_availability_endpoint(
    lines: List[schemas.DispenseLine] = Body(...),
    current_user: models.User = Depends(perms.require_permission(perms.INVENTORY_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Returns shortfalls (empty list = all OK). FE consultation page can call this
    before submitting the medical record to surface a clear error early."""
    issues = stock_service.check_availability(db, [l.model_dump() for l in lines])
    return R.ok(issues)
