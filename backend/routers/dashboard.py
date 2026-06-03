import logging
from datetime import date, datetime, time
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core import permissions as perms
from ..core import responses as R
from ..models.user import User
from ..schemas.dashboard import DashboardStats
from ..schemas.common import StandardResponse
from ..models.patient import Patient
from ..models.doctor import Doctor
from ..models.appointment import Appointment, AppointmentStatusEnum
from ..models.billing import Payment


def _last_12_month_buckets(today: date) -> list[tuple[date, date, str]]:
    """Return [(start_inclusive, end_exclusive, label)] for the trailing 12 months ending in `today`'s month."""
    buckets: list[tuple[date, date, str]] = []
    year = today.year
    month = today.month
    starts: list[date] = []
    for _ in range(12):
        starts.append(date(year, month, 1))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    starts.reverse()
    for i, start in enumerate(starts):
        if i + 1 < len(starts):
            end = starts[i + 1]
        else:
            ny, nm = (start.year + 1, 1) if start.month == 12 else (start.year, start.month + 1)
            end = date(ny, nm, 1)
        buckets.append((start, end, start.strftime("%b")))
    return buckets


router = APIRouter(prefix="/dashboard", tags=["dashboard"])
logger = logging.getLogger(__name__)


@router.get("/stats", response_model=StandardResponse[DashboardStats])
async def get_stats(
    current_user: User = Depends(perms.require_permission(perms.DASHBOARD_VIEW)),
    db: Session = Depends(get_db),
) -> StandardResponse[DashboardStats]:
    """Get dashboard statistics from the database."""
    today = date.today()
    first_day_of_month = today.replace(day=1)
    start_of_today = datetime.combine(today, time.min)
    end_of_today = datetime.combine(today, time.max)
    start_of_month = datetime.combine(first_day_of_month, time.min)

    total_patients = db.query(Patient).count()
    total_doctors = db.query(Doctor).filter(Doctor.is_active == True).count()
    total_appointments = db.query(Appointment).count()

    today_appointments = db.query(Appointment).filter(
        Appointment.scheduled_datetime >= start_of_today,
        Appointment.scheduled_datetime <= end_of_today,
    ).count()

    monthly_revenue = db.query(func.sum(Payment.amount)).filter(
        Payment.payment_date >= start_of_month
    ).scalar() or 0.0

    active_patients = db.query(Patient).filter(Patient.is_active == True).count()
    pending_appointments = db.query(Appointment).filter(
        Appointment.status == AppointmentStatusEnum.SCHEDULED
    ).count()

    stats = DashboardStats(
        totalPatients=total_patients,
        totalDoctors=total_doctors,
        totalAppointments=total_appointments,
        todayAppointments=today_appointments,
        monthlyRevenue=float(monthly_revenue),
        activePatients=active_patients,
        pendingAppointments=pending_appointments,
    )

    return R.ok(stats)


@router.get("/analytics/patient-growth", response_model=StandardResponse[list])
async def get_patient_growth(
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    """Monthly count of new patients for the trailing 12 months from the DB."""
    buckets = _last_12_month_buckets(date.today())
    results = []
    for start, end, label in buckets:
        count = db.query(func.count(Patient.id)).filter(
            Patient.created_at >= datetime.combine(start, time.min),
            Patient.created_at < datetime.combine(end, time.min),
        ).scalar() or 0
        results.append({"label": label, "value": int(count)})
    return R.ok(results)


@router.get("/analytics/revenue-trends", response_model=StandardResponse[list])
async def get_revenue_trends(
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    """Monthly summed revenue for the trailing 12 months from the DB."""
    buckets = _last_12_month_buckets(date.today())
    results = []
    for start, end, label in buckets:
        total = db.query(func.sum(Payment.amount)).filter(
            Payment.payment_date >= datetime.combine(start, time.min),
            Payment.payment_date < datetime.combine(end, time.min),
        ).scalar() or 0.0
        results.append({"label": label, "value": float(total)})
    return R.ok(results)


@router.get("/analytics/department-distribution", response_model=StandardResponse[list])
async def get_department_distribution(
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    result = db.query(Doctor.specialization, func.count(Doctor.id)).group_by(Doctor.specialization).all()
    colors = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7"]
    data = [
        {"label": spec, "value": count, "color": colors[i % len(colors)]}
        for i, (spec, count) in enumerate(result)
        if spec
    ]
    return R.ok(data)


@router.get("/analytics/gender-distribution", response_model=StandardResponse[list])
async def get_gender_distribution(
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    result = db.query(Patient.gender, func.count(Patient.id)).group_by(Patient.gender).all()
    colors = {"male": "#4A90D9", "female": "#FF69B4", "other": "#96CEB4"}
    data = []
    for gender, count in result:
        if gender:
            g_str = gender.value if hasattr(gender, "value") else str(gender)
            data.append({"label": g_str.capitalize(), "value": count, "color": colors.get(g_str.lower(), "#999999")})
    return R.ok(data)


@router.get("/analytics/age-distribution", response_model=StandardResponse[list])
async def get_age_distribution(
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    patients = db.query(Patient.date_of_birth).filter(Patient.date_of_birth != None).all()
    today = date.today()
    groups = {"0-18": 0, "19-35": 0, "36-50": 0, "51+": 0}
    for (dob,) in patients:
        if isinstance(dob, datetime):
            dob = dob.date()
        if not dob:
            continue
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age <= 18:
            groups["0-18"] += 1
        elif age <= 35:
            groups["19-35"] += 1
        elif age <= 50:
            groups["36-50"] += 1
        else:
            groups["51+"] += 1

    colors = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4"]
    data = [{"label": label, "value": count, "color": colors[i % len(colors)]} for i, (label, count) in enumerate(groups.items())]
    return R.ok(data)


# ───────────────────────────────────────────────────────────────────────────────
# TASK-UI-17 — Deep analytics endpoints
# ───────────────────────────────────────────────────────────────────────────────

from datetime import timedelta as _timedelta
from typing import Optional as _Optional
from fastapi import Query as _Query
from ..models.billing import Bill


def _parse_range(from_d: _Optional[date], to_d: _Optional[date]) -> tuple[datetime, datetime]:
    """Resolve a date range; defaults to the trailing 30 days when both ends are missing."""
    today = date.today()
    if not to_d:
        to_d = today
    if not from_d:
        from_d = to_d - _timedelta(days=30)
    return (
        datetime.combine(from_d, datetime.min.time()),
        datetime.combine(to_d, datetime.max.time()),
    )


@router.get("/analytics/funnel", response_model=StandardResponse[list])
async def get_appointment_funnel(
    from_date: _Optional[date] = _Query(None, alias="from"),
    to_date: _Optional[date] = _Query(None, alias="to"),
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    """Appointment lifecycle funnel: booked → confirmed → completed → completed+paid."""
    start_dt, end_dt = _parse_range(from_date, to_date)

    base = db.query(Appointment).filter(
        Appointment.scheduled_datetime >= start_dt,
        Appointment.scheduled_datetime <= end_dt,
    )
    total = base.count()
    confirmed_or_better = base.filter(
        Appointment.status.in_([
            AppointmentStatusEnum.CONFIRMED,
            AppointmentStatusEnum.IN_PROGRESS,
            AppointmentStatusEnum.COMPLETED,
        ])
    ).count()
    completed = base.filter(Appointment.status == AppointmentStatusEnum.COMPLETED).count()

    # "completed + paid" = completed appointments whose linked bill is fully paid.
    from ..models.billing import PaymentStatusEnum as _PSE
    completed_paid = (
        base.filter(Appointment.status == AppointmentStatusEnum.COMPLETED)
        .join(Bill, Bill.appointment_id == Appointment.id)
        .filter(Bill.payment_status == _PSE.PAID)
        .count()
    )

    return R.ok([
        {"label": "Đã đặt", "value": total, "color": "#2563EB"},
        {"label": "Xác nhận", "value": confirmed_or_better, "color": "#3B82F6"},
        {"label": "Đã khám", "value": completed, "color": "#60A5FA"},
        {"label": "Hoàn tất + thanh toán", "value": completed_paid, "color": "#93C5FD"},
    ])


@router.get("/analytics/revenue-by-method", response_model=StandardResponse[list])
async def get_revenue_by_method(
    from_date: _Optional[date] = _Query(None, alias="from"),
    to_date: _Optional[date] = _Query(None, alias="to"),
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    """Revenue grouped by payment method (cash, card, bank_transfer, …)."""
    start_dt, end_dt = _parse_range(from_date, to_date)

    rows = (
        db.query(Payment.payment_method, func.coalesce(func.sum(Payment.amount), 0.0).label("total"))
        .filter(Payment.payment_date >= start_dt, Payment.payment_date <= end_dt)
        .group_by(Payment.payment_method)
        .order_by(func.sum(Payment.amount).desc())
        .all()
    )

    palette = ["#16A34A", "#2563EB", "#F59E0B", "#8B5CF6", "#EF4444", "#0EA5E9"]
    label_map = {
        "cash": "Tiền mặt",
        "card": "Thẻ",
        "bank_transfer": "Chuyển khoản",
        "insurance": "Bảo hiểm",
        "check": "Séc",
    }
    data = [
        {
            "method": method,
            "label": label_map.get(method, method),
            "value": float(total),
            "color": palette[i % len(palette)],
        }
        for i, (method, total) in enumerate(rows)
    ]
    return R.ok(data)


@router.get("/analytics/top-doctors", response_model=StandardResponse[list])
async def get_top_doctors(
    from_date: _Optional[date] = _Query(None, alias="from"),
    to_date: _Optional[date] = _Query(None, alias="to"),
    limit: int = _Query(5, ge=1, le=20),
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    """Top N doctors by completed appointment count in the range."""
    start_dt, end_dt = _parse_range(from_date, to_date)

    rows = (
        db.query(
            Doctor.id,
            Doctor.first_name,
            Doctor.last_name,
            func.count(Appointment.id).label("count"),
        )
        .join(Appointment, Appointment.doctor_id == Doctor.id)
        .filter(
            Appointment.scheduled_datetime >= start_dt,
            Appointment.scheduled_datetime <= end_dt,
            Appointment.status == AppointmentStatusEnum.COMPLETED,
        )
        .group_by(Doctor.id, Doctor.first_name, Doctor.last_name)
        .order_by(func.count(Appointment.id).desc())
        .limit(limit)
        .all()
    )

    data = [
        {
            "doctor_id": doctor_id,
            "name": f"BS. {last} {first}".strip(),
            "count": int(count),
        }
        for doctor_id, first, last, count in rows
    ]
    return R.ok(data)


@router.get("/analytics/retention-cohort", response_model=StandardResponse[dict])
async def get_retention_cohort(
    cohorts: int = _Query(5, ge=1, le=12, description="Number of monthly cohorts to compute"),
    horizon: int = _Query(6, ge=1, le=12, description="Number of follow-up months per cohort"),
    current_user: User = Depends(perms.require_permission(perms.ANALYTICS_VIEW)),
    db: Session = Depends(get_db),
):
    """Monthly cohort retention: for each cohort month, what % of patients returned in each
    follow-up month? Cohort = patients whose first appointment fell in month X.

    Cells are returned as a 2D array of percentages (0..100) — top row is the most recent
    full cohort (current month is excluded since it's still in-progress).
    """
    today = date.today()
    # Start from previous month so each cohort has at least one full follow-up window.
    first_of_current = date(today.year, today.month, 1)
    cohort_starts: list[date] = []
    y, m = first_of_current.year, first_of_current.month
    for _ in range(cohorts):
        # step back one month
        m -= 1
        if m == 0:
            m = 12
            y -= 1
        cohort_starts.append(date(y, m, 1))
    cohort_starts.reverse()  # oldest first

    def _month_bounds(d: date, offset: int) -> tuple[datetime, datetime]:
        ny, nm = d.year, d.month + offset
        while nm > 12:
            nm -= 12
            ny += 1
        while nm < 1:
            nm += 12
            ny -= 1
        start = date(ny, nm, 1)
        ey, em = (start.year + 1, 1) if start.month == 12 else (start.year, start.month + 1)
        return (
            datetime.combine(start, datetime.min.time()),
            datetime.combine(date(ey, em, 1), datetime.min.time()),
        )

    cohort_labels: list[str] = []
    matrix: list[list[float]] = []

    for cohort_start in cohort_starts:
        cohort_start_dt, cohort_end_dt = _month_bounds(cohort_start, 0)
        # Cohort = patients whose first-ever appointment landed in this month.
        # Subquery: each patient's earliest scheduled_datetime.
        first_appt = (
            db.query(
                Appointment.patient_id,
                func.min(Appointment.scheduled_datetime).label("first_dt"),
            )
            .group_by(Appointment.patient_id)
            .subquery()
        )
        cohort_patients = [
            r[0]
            for r in db.query(first_appt.c.patient_id)
            .filter(first_appt.c.first_dt >= cohort_start_dt, first_appt.c.first_dt < cohort_end_dt)
            .all()
        ]
        cohort_size = len(cohort_patients)
        cohort_labels.append(cohort_start.strftime("%m/%Y"))
        if cohort_size == 0:
            matrix.append([0.0] * horizon)
            continue

        row: list[float] = []
        for offset in range(1, horizon + 1):
            fu_start_dt, fu_end_dt = _month_bounds(cohort_start, offset)
            returned = (
                db.query(func.count(func.distinct(Appointment.patient_id)))
                .filter(
                    Appointment.patient_id.in_(cohort_patients),
                    Appointment.scheduled_datetime >= fu_start_dt,
                    Appointment.scheduled_datetime < fu_end_dt,
                )
                .scalar()
                or 0
            )
            row.append(round(returned / cohort_size * 100, 1))
        matrix.append(row)

    return R.ok({
        "cohort_labels": cohort_labels,                                # ["02/2026", "03/2026", …]
        "month_offsets": [f"M+{i + 1}" for i in range(horizon)],       # ["M+1", "M+2", …]
        "matrix": matrix,                                              # cohorts × horizon, % values
    })
