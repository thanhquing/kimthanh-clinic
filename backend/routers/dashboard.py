import logging
from datetime import date, datetime, time
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core.security import get_current_active_user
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
    current_user: User = Depends(get_current_active_user),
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
    current_user: User = Depends(get_current_active_user),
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
    current_user: User = Depends(get_current_active_user),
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
    current_user: User = Depends(get_current_active_user),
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
    current_user: User = Depends(get_current_active_user),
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
    current_user: User = Depends(get_current_active_user),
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
