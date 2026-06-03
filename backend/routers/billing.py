import logging
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from backend import models, schemas
from backend.core import database
from backend.core import permissions as perms
from backend.core import error_codes as E
from backend.core import responses as R
from backend.exceptions import AppError
from backend import audit
from backend.core.security import generate_bill_id, generate_payment_id
from backend.core.vietqr import build_vietqr_url, get_bank_config
from backend.models.billing import PaymentStatusEnum

router = APIRouter(prefix="/billing", tags=["Billing"])
logger = logging.getLogger(__name__)


@router.post("/bills", response_model=schemas.StandardResponse[schemas.Bill], status_code=201)
async def create_bill(
    bill_data: schemas.BillCreate,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_CREATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a new bill with items."""
    if not db.query(models.Patient).filter(models.Patient.id == bill_data.patient_id).first():
        raise AppError(E.VALIDATION, "Patient not found")

    if bill_data.appointment_id:
        if not db.query(models.Appointment).filter(models.Appointment.id == bill_data.appointment_id).first():
            raise AppError(E.VALIDATION, "Appointment not found")

    db_bill = models.Bill(
        bill_id=generate_bill_id(),
        patient_id=bill_data.patient_id,
        appointment_id=bill_data.appointment_id,
        bill_date=bill_data.bill_date,
        due_date=bill_data.due_date,
        subtotal=bill_data.subtotal,
        tax_amount=bill_data.tax_amount,
        discount_amount=bill_data.discount_amount,
        total_amount=bill_data.total_amount,
        paid_amount=0.0,
        payment_status=PaymentStatusEnum.PENDING,
        notes=bill_data.notes,
    )

    db.add(db_bill)
    db.commit()
    db.refresh(db_bill)

    for item_data in bill_data.bill_items:
        db.add(models.BillItem(
            bill_id=db_bill.id,
            item_name=item_data.item_name,
            description=item_data.description,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
            total_price=item_data.total_price,
        ))

    db.commit()
    db.refresh(db_bill)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "bills", db_bill.id,
            {"bill_id": db_bill.bill_id, "patient_id": bill_data.patient_id,
             "total_amount": bill_data.total_amount, "items_count": len(bill_data.bill_items)},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for bills: %s", exc)

    return R.ok(db_bill)


@router.get("/bills", response_model=schemas.StandardResponse[List[schemas.Bill]])
async def get_bills(
    skip: int = 0,
    limit: int = 100,
    patient_id: Optional[int] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status_filter"),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get bills with optional filtering."""
    query = db.query(models.Bill)

    if patient_id:
        query = query.filter(models.Bill.patient_id == patient_id)
    if status_filter:
        query = query.filter(models.Bill.payment_status == status_filter)
    if start_date:
        query = query.filter(models.Bill.bill_date >= start_date)
    if end_date:
        query = query.filter(models.Bill.bill_date <= end_date)

    return R.ok(query.order_by(models.Bill.bill_date.desc()).offset(skip).limit(limit).all())


@router.get("/bills/{bill_id}", response_model=schemas.StandardResponse[schemas.Bill])
async def get_bill(
    bill_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get a specific bill by ID."""
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()
    return R.ok(bill)


@router.put("/bills/{bill_id}", response_model=schemas.StandardResponse[schemas.Bill])
async def update_bill(
    bill_id: int,
    bill_data: schemas.BillUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update a bill."""
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()

    old_values = {
        "patient_id": bill.patient_id, "appointment_id": bill.appointment_id,
        "bill_date": bill.bill_date, "due_date": bill.due_date,
        "subtotal": bill.subtotal, "tax_amount": bill.tax_amount,
        "discount_amount": bill.discount_amount, "total_amount": bill.total_amount,
        "notes": bill.notes,
    }

    update_data = bill_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(bill, field, value)

    if bill.paid_amount >= bill.total_amount:
        bill.payment_status = PaymentStatusEnum.PAID
    elif bill.paid_amount > 0:
        bill.payment_status = PaymentStatusEnum.PARTIAL
    else:
        bill.payment_status = PaymentStatusEnum.PENDING

    db.commit()
    db.refresh(bill)

    try:
        audit.AuditLogger.log_update(db, current_user.id, "bills", bill.id, old_values, update_data, request)
    except Exception as exc:
        logger.error("Audit logging failed for bills: %s", exc)

    return R.ok(bill)


@router.delete("/bills/{bill_id}", response_model=schemas.StandardResponse[None])
async def delete_bill(
    bill_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_DELETE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Delete a bill (admin only)."""
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()

    if db.query(models.Payment).filter(models.Payment.bill_id == bill_id).first():
        raise AppError(E.INVALID_BILL_OP, "Cannot delete bill with existing payments")

    old_values = {
        "bill_id": bill.bill_id, "patient_id": bill.patient_id,
        "total_amount": bill.total_amount, "payment_status": bill.payment_status.value,
    }

    db.query(models.BillItem).filter(models.BillItem.bill_id == bill_id).delete()
    db.delete(bill)
    db.commit()

    try:
        audit.AuditLogger.log_delete(db, current_user.id, "bills", bill_id, old_values, request)
    except Exception as exc:
        logger.error("Audit logging failed for bills: %s", exc)

    return R.ok()


@router.post("/bills/{bill_id}/payments", response_model=schemas.StandardResponse[schemas.Payment], status_code=201)
async def create_payment(
    bill_id: int,
    payment_data: schemas.PaymentCreate,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_COLLECT_PAYMENT)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a payment for a bill."""
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise AppError(E.VALIDATION, "Bill not found")

    remaining_balance = bill.total_amount - bill.paid_amount
    if payment_data.amount > remaining_balance:
        raise AppError(E.INVALID_BILL_OP, f"Payment amount exceeds remaining balance of {remaining_balance:.2f}")

    db_payment = models.Payment(
        payment_id=generate_payment_id(),
        bill_id=bill_id,
        amount=payment_data.amount,
        payment_method=payment_data.payment_method,
        payment_date=payment_data.payment_date,
        reference_number=payment_data.reference_number,
        notes=payment_data.notes,
    )

    db.add(db_payment)
    bill.paid_amount += payment_data.amount
    bill.payment_status = PaymentStatusEnum.PAID if bill.paid_amount >= bill.total_amount else PaymentStatusEnum.PARTIAL

    db.commit()
    db.refresh(db_payment)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "payments", db_payment.id,
            {"payment_id": db_payment.payment_id, "bill_id": bill_id,
             "amount": payment_data.amount, "payment_method": payment_data.payment_method},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for payments: %s", exc)

    return R.ok(db_payment)


@router.get("/bills/{bill_id}/payments", response_model=schemas.StandardResponse[List[schemas.Payment]])
async def get_bill_payments(
    bill_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get all payments for a specific bill."""
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()

    payments = (
        db.query(models.Payment)
        .filter(models.Payment.bill_id == bill_id)
        .order_by(models.Payment.payment_date.desc())
        .all()
    )
    return R.ok(payments)


@router.get("/payments", response_model=schemas.StandardResponse[List[schemas.Payment]])
async def get_payments(
    skip: int = 0,
    limit: int = 100,
    payment_method: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get payments with optional filtering."""
    query = db.query(models.Payment)

    if payment_method:
        query = query.filter(models.Payment.payment_method == payment_method)
    if start_date:
        query = query.filter(models.Payment.payment_date >= start_date)
    if end_date:
        query = query.filter(models.Payment.payment_date <= end_date)

    return R.ok(query.order_by(models.Payment.payment_date.desc()).offset(skip).limit(limit).all())


@router.get("/reports/revenue", response_model=schemas.StandardResponse[dict])
async def get_revenue_report(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_REPORTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get revenue report for the specified period (financial — admin only)."""
    query = db.query(models.Payment)

    if start_date:
        query = query.filter(models.Payment.payment_date >= start_date)
    if end_date:
        query = query.filter(models.Payment.payment_date <= end_date)

    total_revenue = query.with_entities(func.sum(models.Payment.amount)).scalar() or 0

    revenue_by_method = (
        db.query(models.Payment.payment_method, func.sum(models.Payment.amount).label("total"))
        .filter(query.whereclause)
        .group_by(models.Payment.payment_method)
        .all()
    )

    daily_revenue = (
        db.query(func.date(models.Payment.payment_date).label("date"), func.sum(models.Payment.amount).label("total"))
        .filter(query.whereclause)
        .group_by(func.date(models.Payment.payment_date))
        .order_by(func.date(models.Payment.payment_date))
        .all()
    )

    return R.ok({
        "period": {"start_date": start_date, "end_date": end_date},
        "total_revenue": float(total_revenue),
        "revenue_by_method": [{"method": item.payment_method, "total": float(item.total)} for item in revenue_by_method],
        "daily_revenue": [{"date": item.date.isoformat(), "total": float(item.total)} for item in daily_revenue],
    })


@router.get("/reports/outstanding-bills", response_model=schemas.StandardResponse[dict])
async def get_outstanding_bills_report(
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get report of outstanding bills."""
    outstanding_bills = db.query(models.Bill).filter(
        models.Bill.payment_status.in_([PaymentStatusEnum.PENDING, PaymentStatusEnum.PARTIAL])
    ).all()

    total_outstanding = sum(bill.total_amount - bill.paid_amount for bill in outstanding_bills)
    pending_bills = [b for b in outstanding_bills if b.payment_status == PaymentStatusEnum.PENDING]
    partial_bills = [b for b in outstanding_bills if b.payment_status == PaymentStatusEnum.PARTIAL]

    return R.ok({
        "total_outstanding_amount": float(total_outstanding),
        "total_outstanding_bills": len(outstanding_bills),
        "pending_bills_count": len(pending_bills),
        "partial_bills_count": len(partial_bills),
        "outstanding_bills": outstanding_bills,
    })


@router.get("/reports/patient-billing/{patient_id}", response_model=schemas.StandardResponse[dict])
async def get_patient_billing_report(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get billing report for a specific patient."""
    patient = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
    if not patient:
        return R.empty()

    bills = (
        db.query(models.Bill)
        .filter(models.Bill.patient_id == patient_id)
        .order_by(models.Bill.bill_date.desc())
        .all()
    )

    total_billed = sum(bill.total_amount for bill in bills)
    total_paid = sum(bill.paid_amount for bill in bills)

    payments = (
        db.query(models.Payment)
        .join(models.Bill)
        .filter(models.Bill.patient_id == patient_id)
        .order_by(models.Payment.payment_date.desc())
        .all()
    )

    return R.ok({
        "patient": patient,
        "billing_summary": {
            "total_bills": len(bills),
            "total_billed": float(total_billed),
            "total_paid": float(total_paid),
            "total_outstanding": float(total_billed - total_paid),
        },
        "bills": bills,
        "payments": payments,
    })


# ───────────────────────────────────────────────────────────────────────────────
# TASK-UI-14 — Billing list KPI aggregate
# ───────────────────────────────────────────────────────────────────────────────


@router.get("/stats", response_model=schemas.StandardResponse[dict])
async def get_billing_stats(
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Aggregate KPIs for the billing dashboard (4 cards): month revenue, outstanding total,
    today paid, and bill count this month.
    """
    now = datetime.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    month_revenue = (
        db.query(func.coalesce(func.sum(models.Payment.amount), 0.0))
        .filter(models.Payment.payment_date >= month_start)
        .scalar()
    ) or 0.0

    today_paid = (
        db.query(func.coalesce(func.sum(models.Payment.amount), 0.0))
        .filter(models.Payment.payment_date >= today_start)
        .scalar()
    ) or 0.0

    outstanding_total = (
        db.query(func.coalesce(func.sum(models.Bill.total_amount - models.Bill.paid_amount), 0.0))
        .filter(models.Bill.payment_status.in_([PaymentStatusEnum.PENDING, PaymentStatusEnum.PARTIAL]))
        .scalar()
    ) or 0.0

    month_count = (
        db.query(func.count(models.Bill.id))
        .filter(models.Bill.bill_date >= month_start)
        .scalar()
    ) or 0

    return R.ok({
        "month_revenue": float(month_revenue),
        "outstanding": float(outstanding_total),
        "today_paid": float(today_paid),
        "month_count": int(month_count),
    })


# ───────────────────────────────────────────────────────────────────────────────
# TASK-UI-15 — Bill detail VietQR + payment status polling
# ───────────────────────────────────────────────────────────────────────────────


@router.get("/bills/{bill_id}/vietqr", response_model=schemas.StandardResponse[dict])
async def get_bill_vietqr(
    bill_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Build a VietQR URL for the outstanding amount of a bill.

    The QR is composed live from ``clinic_settings``-style bank config + bill memo
    (``bill_id`` is used as the transfer description so the bank statement
    reconciles by bill code). No DB row is persisted — the bill itself is the
    source of truth for ``paid_amount`` / ``payment_status``.
    """
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()

    outstanding = float(bill.total_amount or 0.0) - float(bill.paid_amount or 0.0)
    if outstanding <= 0:
        # Nothing to collect — return nulls so the FE can render the "fully paid" state.
        return R.ok({
            "amount": 0.0,
            "outstanding": 0.0,
            "bank_id": None,
            "account_number": None,
            "account_name": None,
            "memo": bill.bill_id,
            "vietqr_url": None,
        })

    bank_id, account_number, account_name = get_bank_config(db)
    memo = bill.bill_id
    return R.ok({
        "amount": outstanding,
        "outstanding": outstanding,
        "bank_id": bank_id,
        "account_number": account_number,
        "account_name": account_name,
        "memo": memo,
        "vietqr_url": build_vietqr_url(bank_id, account_number, outstanding, memo, account_name),
    })


@router.get("/bills/{bill_id}/payment-status", response_model=schemas.StandardResponse[dict])
async def get_bill_payment_status(
    bill_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Lightweight polling endpoint — returns just the status / paid amount / outstanding.

    Frontend uses this on a 5-second interval while the VietQR card is open. Once a
    receptionist records the bank transfer via the existing ``POST /billing/bills/{id}/payments``
    flow (or an admin updates the bill), the next poll picks up the new state and the
    UI swaps to the "paid" view automatically.
    """
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()

    total = float(bill.total_amount or 0.0)
    paid = float(bill.paid_amount or 0.0)
    return R.ok({
        "bill_id": bill.bill_id,
        "payment_status": bill.payment_status.value,
        "total_amount": total,
        "paid_amount": paid,
        "outstanding": max(total - paid, 0.0),
        "updated_at": bill.updated_at.isoformat() if bill.updated_at else None,
    })


@router.post("/bills/{bill_id}/email", response_model=schemas.StandardResponse[dict])
async def email_bill_to_patient(
    bill_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.BILLING_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Send the bill PDF link by email.

    Currently a stub: logs the intent and returns ``sent=False`` with an explanatory
    message. Real SMTP/SendGrid dispatch lands with TASK-UI-19 (Settings → Notifications).
    """
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        return R.empty()

    target_email = getattr(bill.patient, "email", None) if bill.patient else None
    logger.info(
        "Bill email requested by user %s for bill %s (target=%s) — provider not configured",
        current_user.id, bill.bill_id, target_email or "<none>",
    )
    return R.ok({
        "sent": False,
        "target_email": target_email,
        "reason": "Email provider chưa được cấu hình (chờ TASK-UI-19).",
    })
