import logging
import secrets
import smtplib
from datetime import datetime, timedelta
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import List, Optional
from fastapi import APIRouter, Depends, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from backend import models, schemas
from backend.core import database, security
from backend.core import permissions as perms
from backend.core.config import settings
from backend.core import error_codes as E
from backend.core.rate_limiter import check_login_rate_limit
from backend.core.turnstile import check_turnstile
from backend.core import responses as R
from backend.exceptions import AppError
from backend import audit

router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)


def _user_with_permissions(user: models.User) -> schemas.User:
    """Serialize a User and attach the permission keys granted by their role (RBAC-04)."""
    data = schemas.User.model_validate(user)
    data.permissions = perms.permissions_for_role(user.role)
    return data

FAILED_LOGIN_LIMIT = 5
LOCKOUT_DURATION_MINUTES = 15

_dev_credentials = {
    "admin": "admin123",
    "doctor": "doctor123",
    "staff": "staff123",
}

if settings.DEV_MODE and settings.DEBUG:
    logger.warning("⚠️ DEV CREDENTIALS ARE ACTIVE — DO NOT USE IN PRODUCTION")

from backend.core.security import get_password_hash, verify_password, create_access_token


@router.post("/register", response_model=schemas.StandardResponse[schemas.User], status_code=201)
async def register_user(
    user_data: schemas.UserCreate,
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Register a new user."""
    if db.query(models.User).filter(models.User.username == user_data.username).first():
        raise AppError(E.USER_EXISTS, "Username already registered")

    if db.query(models.User).filter(models.User.email == user_data.email).first():
        raise AppError(E.EMAIL_EXISTS, "Email already registered")

    db_user = models.User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        role=user_data.role,
        is_active=True,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    try:
        audit.AuditLogger.log_action(
            db, db_user.id, "USER_REGISTERED", "users",
            record_id=db_user.id,
            new_values={"username": user_data.username, "email": user_data.email},
            request=request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for users: %s", exc)

    return R.ok(db_user)


@router.post("/login", response_model=schemas.StandardResponse[schemas.Token])
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(database.get_db),
    request: Request = None,
    _rl: None = Depends(check_login_rate_limit),
    _ts: None = Depends(check_turnstile),
):
    """Authenticate user and return access token."""
    if settings.DEV_MODE and settings.DEBUG:
        if form_data.username in _dev_credentials and _dev_credentials[form_data.username] == form_data.password:
            token_data = {"sub": form_data.username, "user_id": 1, "role": form_data.username}
            access_token = create_access_token(
                token_data, timedelta(minutes=settings.access_token_expire_minutes)
            )
            # For the dev "doctor" account, auto-link to the first Doctor row so TASK-UI-08
            # consultation page works without manual /auth/users/{id}/link-doctor admin calls.
            dev_doctor_id: Optional[int] = None
            if form_data.username == "doctor":
                first_doctor = db.query(models.Doctor).filter(models.Doctor.is_active == True).order_by(models.Doctor.id).first()
                if first_doctor:
                    dev_doctor_id = first_doctor.id
            return R.ok({
                "access_token": access_token,
                "token_type": "bearer",
                "expires_in": settings.access_token_expire_minutes * 60,
                "user": {
                    "id": 1,
                    "username": form_data.username,
                    "email": f"{form_data.username}@kimthanh-clinic.vn",
                    "role": form_data.username,
                    "is_active": True,
                    "doctor_id": dev_doctor_id,
                    "created_at": datetime.utcnow().isoformat(),
                    "updated_at": None,
                    "permissions": perms.permissions_for_role(form_data.username),
                },
            })

    user = security.authenticate_user(db, form_data.username, form_data.password)

    if not user:
        db_user = db.query(models.User).filter(models.User.username == form_data.username).first()
        if db_user:
            db_user.failed_login_attempts = (db_user.failed_login_attempts or 0) + 1
            if db_user.failed_login_attempts >= FAILED_LOGIN_LIMIT:
                db_user.locked_until = datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
            db.commit()
        try:
            audit.AuditLogger.log_login(db, 0, False, request)
        except Exception as exc:
            logger.error("Audit logging failed for auth: %s", exc)
        raise AppError(E.AUTH_INVALID, "Incorrect username or password", http_status=401)

    if user.locked_until and user.locked_until > datetime.utcnow():
        try:
            audit.AuditLogger.log_login(db, user.id, False, request)
        except Exception as exc:
            logger.error("Audit logging failed for auth: %s", exc)
        raise AppError(E.AUTH_LOCKED, "Account temporarily locked", http_status=423)

    if not user.is_active:
        try:
            audit.AuditLogger.log_login(db, user.id, False, request)
        except Exception as exc:
            logger.error("Audit logging failed for auth: %s", exc)
        raise AppError(E.AUTH_INACTIVE, "Inactive user", http_status=400)

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = datetime.utcnow()
    db.commit()

    access_token = create_access_token(
        data={"sub": user.username, "user_id": user.id, "role": user.role},
        expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
    )

    try:
        audit.AuditLogger.log_login(db, user.id, True, request)
    except Exception as exc:
        logger.error("Audit logging failed for auth: %s", exc)

    return R.ok({
        "access_token": access_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": _user_with_permissions(user),
    })


@router.post("/token", response_model=schemas.StandardResponse[schemas.Token])
async def get_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Get access token (OAuth2 compatibility endpoint)."""
    return await login(form_data, db, request)


@router.post("/logout", response_model=schemas.StandardResponse[None])
async def logout(
    current_user: models.User = Depends(security.get_current_active_user),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Logout user."""
    try:
        if current_user and hasattr(current_user, "id") and current_user.id:
            audit.AuditLogger.log_logout(db, current_user.id, request)
    except Exception as exc:
        logger.warning("Audit logging skipped for development token: %s", exc)
    return R.ok()


@router.get("/me", response_model=schemas.StandardResponse[schemas.User])
async def get_current_user_info(
    current_user: models.User = Depends(security.get_current_active_user),
):
    """Get current user information."""
    return R.ok(_user_with_permissions(current_user))


@router.put("/me", response_model=schemas.StandardResponse[schemas.User])
async def update_current_user(
    payload: schemas.UserSelfUpdate,
    current_user: models.User = Depends(security.get_current_active_user),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update fields a user is allowed to change about themselves (email only for now)."""
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return R.ok(current_user)

    old_values = {k: getattr(current_user, k) for k in update_data.keys()}
    for field, value in update_data.items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "users", current_user.id, old_values, update_data, request
        )
    except Exception as exc:
        logger.error("Audit logging failed for self-update: %s", exc)

    return R.ok(current_user)


@router.post("/users", response_model=schemas.StandardResponse[schemas.User], status_code=201)
async def create_user(
    user_data: schemas.UserCreate,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_CREATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Create a new user (admin only)."""
    if db.query(models.User).filter(models.User.username == user_data.username).first():
        raise AppError(E.USER_EXISTS, "Username already registered")

    if db.query(models.User).filter(models.User.email == user_data.email).first():
        raise AppError(E.EMAIL_EXISTS, "Email already registered")

    db_user = models.User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        role=user_data.role,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "users", db_user.id,
            {"username": user_data.username, "email": user_data.email, "role": user_data.role},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for users: %s", exc)

    return R.ok(db_user)


@router.get("/users", response_model=schemas.StandardResponse[List[schemas.User]])
async def get_users(
    skip: int = 0,
    limit: int = 100,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get all users (admin only)."""
    users = db.query(models.User).offset(skip).limit(limit).all()
    return R.ok(users)


@router.get("/users/{user_id}", response_model=schemas.StandardResponse[schemas.User])
async def get_user(
    user_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get user by ID (admin only)."""
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return R.empty()
    return R.ok(user)


@router.put("/users/{user_id}", response_model=schemas.StandardResponse[schemas.User])
async def update_user(
    user_id: int,
    user_data: schemas.UserUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Update user (admin only)."""
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return R.empty()

    old_values = {"username": user.username, "email": user.email, "role": user.role, "is_active": user.is_active}
    update_data = user_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    try:
        audit.AuditLogger.log_update(db, current_user.id, "users", user.id, old_values, update_data, request)
    except Exception as exc:
        logger.error("Audit logging failed for users: %s", exc)

    return R.ok(user)


@router.delete("/users/{user_id}", response_model=schemas.StandardResponse[None])
async def delete_user(
    user_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_DELETE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Delete user (admin only)."""
    if current_user.id == user_id:
        raise AppError(E.CANNOT_SELF_DELETE, "Cannot delete your own account")

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return R.empty()

    old_values = {"username": user.username, "email": user.email, "role": user.role, "is_active": user.is_active}
    db.delete(user)
    db.commit()

    try:
        audit.AuditLogger.log_delete(db, current_user.id, "users", user_id, old_values, request)
    except Exception as exc:
        logger.error("Audit logging failed for users: %s", exc)

    return R.ok()


@router.post("/users/{user_id}/link-doctor", response_model=schemas.StandardResponse[schemas.User])
async def link_user_to_doctor(
    user_id: int,
    payload: schemas.LinkDoctorRequest,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Link a user (role=doctor) to a Doctor row, or pass doctor_id=null to unlink.

    Used by TASK-UI-08 (Consultation) so that the logged-in doctor's appointments / queue
    can be derived from ``current_user.doctor_id`` instead of a hardcoded ID.
    """
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return R.empty()

    if payload.doctor_id is not None:
        doctor = db.query(models.Doctor).filter(models.Doctor.id == payload.doctor_id).first()
        if not doctor:
            raise AppError(E.VALIDATION, "Doctor not found")
        # Prevent the same doctor from being linked to two users — keeps the mapping 1-to-1.
        conflict = (
            db.query(models.User)
            .filter(models.User.doctor_id == payload.doctor_id, models.User.id != user_id)
            .first()
        )
        if conflict:
            raise AppError(E.VALIDATION, f"Doctor đã được gắn với user '{conflict.username}'")

    old_doctor_id = user.doctor_id
    user.doctor_id = payload.doctor_id
    db.commit()
    db.refresh(user)

    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "users", user.id,
            {"doctor_id": old_doctor_id},
            {"doctor_id": payload.doctor_id},
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for users link-doctor: %s", exc)

    return R.ok(user)


@router.post("/users/{user_id}/reset-password", response_model=schemas.StandardResponse[None])
async def reset_user_password(
    user_id: int,
    reset_data: schemas.AdminResetPasswordRequest,
    current_user: models.User = Depends(perms.require_permission(perms.USERS_UPDATE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Reset user password (admin only)."""
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return R.empty()

    user.hashed_password = get_password_hash(reset_data.new_password)
    db.commit()
    db.refresh(user)

    try:
        audit.AuditLogger.log_update(db, current_user.id, "users", user.id, {"password": "***"}, {"password": "***"}, request)
    except Exception as exc:
        logger.error("Audit logging failed for users: %s", exc)

    return R.ok()


@router.post("/change-password", response_model=schemas.StandardResponse[None])
async def change_own_password(
    change_data: schemas.ChangePasswordRequest,
    current_user: models.User = Depends(security.get_current_active_user),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Change own password."""
    if not security.verify_password(change_data.current_password, current_user.hashed_password):
        raise AppError(E.PASS_INCORRECT, "Current password is incorrect")

    current_user.hashed_password = get_password_hash(change_data.new_password)
    db.commit()
    db.refresh(current_user)

    try:
        audit.AuditLogger.log_update(db, current_user.id, "users", current_user.id, {"password": "***"}, {"password": "***"}, request)
    except Exception as exc:
        logger.error("Audit logging failed for users: %s", exc)

    return R.ok()


@router.get("/audit-logs", response_model=schemas.StandardResponse[list])
async def get_audit_logs(
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    table_name: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    limit: int = 100,
    offset: int = 0,
    current_user: models.User = Depends(perms.require_permission(perms.AUDIT_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get audit logs (admin only). Supports date range + action / table / user filters."""
    logs = audit.get_audit_logs(
        db,
        user_id=user_id, action=action, table_name=table_name,
        start_date=start_date, end_date=end_date,
        limit=limit, offset=offset,
    )
    return R.ok(logs)


@router.get("/audit-logs/count", response_model=schemas.StandardResponse[dict])
async def get_audit_logs_count(
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    table_name: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: models.User = Depends(perms.require_permission(perms.AUDIT_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Return total count for the same filter combination — used by FE pagination."""
    query = db.query(models.AuditLog)
    if user_id:
        query = query.filter(models.AuditLog.user_id == user_id)
    if action:
        query = query.filter(models.AuditLog.action == action)
    if table_name:
        query = query.filter(models.AuditLog.table_name == table_name)
    if start_date:
        query = query.filter(models.AuditLog.created_at >= start_date)
    if end_date:
        query = query.filter(models.AuditLog.created_at <= end_date)
    return R.ok({"total": query.count()})


@router.get("/user-activity/{user_id}", response_model=schemas.StandardResponse[dict])
async def get_user_activity(
    user_id: int,
    days: int = 30,
    current_user: models.User = Depends(perms.require_permission(perms.AUDIT_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Get user activity summary (admin only)."""
    activity = audit.get_user_activity_summary(db, user_id, days)
    return R.ok(activity)


@router.post("/export-audit-logs", response_model=schemas.StandardResponse[dict])
async def export_audit_logs(
    format: str = "json",
    current_user: models.User = Depends(perms.require_permission(perms.AUDIT_EXPORT)),
    db: Session = Depends(database.get_db),
):
    """Export audit logs (admin only)."""
    try:
        exported_data = audit.export_audit_logs(db, format=format)
        return R.ok({"data": exported_data, "format": format})
    except ValueError as exc:
        raise AppError(E.VALIDATION, str(exc))


def _send_reset_email(email: str, username: str, token: str) -> None:
    """Send password reset email. Logs token in DEV_MODE; sends via SMTP in production."""
    reset_url = f"{settings.APP_FRONTEND_URL}/auth/reset-password?token={token}"
    if settings.DEV_MODE:
        logger.info("[DEV] Password reset for %s — token: %s", email, token)
        logger.info("[DEV] Reset URL: %s", reset_url)
        return
    if not settings.SMTP_HOST:
        logger.warning("SMTP not configured — password reset email not sent for %s", email)
        return
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = "Đặt lại mật khẩu — Kimthanh Clinic"
        msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
        msg["To"] = email
        html = (
            f"<p>Xin chào <b>{username}</b>,</p>"
            f"<p>Nhấn vào đường dẫn dưới để đặt lại mật khẩu (có hiệu lực trong "
            f"{settings.PASSWORD_RESET_TOKEN_EXPIRE_HOURS} giờ):</p>"
            f'<p><a href="{reset_url}">{reset_url}</a></p>'
            "<p>Nếu bạn không yêu cầu đặt lại, hãy bỏ qua email này.</p>"
        )
        msg.attach(MIMEText(html, "html"))
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.starttls()
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, email, msg.as_string())
    except Exception as exc:
        logger.error("Failed to send password reset email to %s: %s", email, exc)


@router.post("/forgot-password", response_model=schemas.StandardResponse[None])
async def forgot_password(
    request_data: schemas.PasswordResetRequest,
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Request password reset link. Always returns 200 to prevent email enumeration."""
    user = db.query(models.User).filter(models.User.email == request_data.email).first()
    if user and user.is_active:
        db.query(models.PasswordResetToken).filter(
            models.PasswordResetToken.user_id == user.id,
            models.PasswordResetToken.used_at == None,  # noqa: E711
        ).update({"used_at": datetime.utcnow()})

        token = secrets.token_urlsafe(32)
        expires_at = datetime.utcnow() + timedelta(hours=settings.PASSWORD_RESET_TOKEN_EXPIRE_HOURS)
        db.add(models.PasswordResetToken(user_id=user.id, token=token, expires_at=expires_at))
        db.commit()

        try:
            _send_reset_email(user.email, user.username, token)
        except Exception as exc:
            logger.error("Error sending reset email: %s", exc)

    return R.ok()


@router.post("/reset-password", response_model=schemas.StandardResponse[None])
async def reset_password(
    reset_data: schemas.PasswordResetConfirmRequest,
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Complete password reset using token from email."""
    reset_token = (
        db.query(models.PasswordResetToken)
        .filter(
            models.PasswordResetToken.token == reset_data.token,
            models.PasswordResetToken.used_at == None,  # noqa: E711
        )
        .first()
    )
    if not reset_token or reset_token.expires_at < datetime.utcnow():
        raise AppError(E.RESET_TOKEN_BAD, "Reset token invalid or expired")

    user = db.query(models.User).filter(models.User.id == reset_token.user_id).first()
    if not user or not user.is_active:
        raise AppError(E.RESET_TOKEN_BAD, "User not found or inactive")

    user.hashed_password = get_password_hash(reset_data.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None
    reset_token.used_at = datetime.utcnow()
    db.commit()

    try:
        audit.AuditLogger.log_update(db, user.id, "users", user.id, {"password": "***"}, {"password": "***"}, request)
    except Exception as exc:
        logger.error("Audit logging failed for password reset: %s", exc)

    return R.ok()
