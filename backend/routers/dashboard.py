import logging
from datetime import date, datetime, time
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core.security import get_current_active_user
from ..models.user import User
from ..schemas.dashboard import DashboardStats
from ..models.patient import Patient
from ..models.doctor import Doctor
from ..models.appointment import Appointment, AppointmentStatusEnum
from ..models.billing import Payment

router = APIRouter(prefix="/dashboard", tags=["dashboard"])
logger = logging.getLogger(__name__)

@router.get("/stats", response_model=DashboardStats)
async def get_stats(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
) -> DashboardStats:
    """
    Get dashboard statistics from the database.
    """
    try:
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
            Appointment.scheduled_datetime <= end_of_today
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
            pendingAppointments=pending_appointments
        )
        
        logger.info(f"Dashboard stats requested by user {current_user.username}")
        return stats
        
    except Exception as e:
        logger.error(f"Error in dashboard stats: {e}")
        # Return fallback data if there's an error
        return DashboardStats(
            totalPatients=0,
            totalDoctors=0,
            totalAppointments=0,
            todayAppointments=0,
            monthlyRevenue=0.0,
            activePatients=0,
            pendingAppointments=0
        )