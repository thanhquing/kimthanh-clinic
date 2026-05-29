import logging
import secrets
import smtplib
from datetime import datetime, timedelta
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from jose import JWTError, jwt

from backend import models, schemas
from backend.core import database, security
from backend.core.config import settings
from backend import audit

# Router
router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)

# Account lockout settings
FAILED_LOGIN_LIMIT = 5
LOCKOUT_DURATION_MINUTES = 15

# Development-only role credentials — ONLY active when BOTH DEV_MODE and DEBUG are True.
# With default config (both False), these credentials are completely disabled.
# This prevents accidental use in production deployments.
_dev_credentials = {
    "admin": "admin123",
    "doctor": "doctor123",
    "staff": "staff123",
}

if settings.DEV_MODE and settings.DEBUG:
    logger.warning("⚠️ DEV CREDENTIALS ARE ACTIVE — DO NOT USE IN PRODUCTION")

from backend.core.security import get_password_hash, verify_password, create_access_token

# Registration endpoint
@router.post("/register", response_model=schemas.User, status_code=201)
async def register_user(
    user_data: schemas.UserCreate,
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Register a new user."""
    
    # Check if username already exists
    existing_user = db.query(models.User).filter(models.User.username == user_data.username).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
    
    # Check if email already exists
    existing_email = db.query(models.User).filter(models.User.email == user_data.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    db_user = models.User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=hashed_password,
        role=user_data.role,
        is_active=True
    )
    
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    # Log user registration
    try:
        audit.AuditLogger.log_action(
            db, db_user.id, "USER_REGISTERED", "users",
            record_id=db_user.id,
            new_values={"username": user_data.username, "email": user_data.email},
            request=request
        )
    except Exception as e:
        logger.error(f"Audit logging failed for users: {e}")
    
    return db_user


# Authentication endpoint
@router.post("/login", response_model=schemas.Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Authenticate user and return access token."""

    # Development-only: check against role credentials (disabled in production)
    # Requires BOTH DEV_MODE and DEBUG to be True
    if settings.DEV_MODE and settings.DEBUG:
        if form_data.username in _dev_credentials and _dev_credentials[form_data.username] == form_data.password:
            token_data = {
                "sub": form_data.username,
                "user_id": 1,
                "role": form_data.username,
            }
            access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
            access_token = create_access_token(token_data, access_token_expires)
            return {
                "access_token": access_token,
                "token_type": "bearer",
                "expires_in": settings.access_token_expire_minutes * 60,
                "user": {
                    "id": 1,
                    "username": form_data.username,
                    "email": f"{form_data.username}@kimthanh-clinic.vn",
                    "role": form_data.username,
                    "is_active": True,
                    "created_at": datetime.utcnow().isoformat(),
                    "updated_at": None,
                },
            }

    # Authenticate user against database
    user = security.authenticate_user(db, form_data.username, form_data.password)

    if not user:
        # Increment failed login attempts on the actual user if it exists
        db_user = db.query(models.User).filter(models.User.username == form_data.username).first()
        if db_user:
            db_user.failed_login_attempts = (db_user.failed_login_attempts or 0) + 1
            if db_user.failed_login_attempts >= FAILED_LOGIN_LIMIT:
                db_user.locked_until = datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
            db.commit()
        try:
            audit.AuditLogger.log_login(db, 0, False, request)
        except Exception as e:
            logger.error(f"Audit logging failed for auth: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check account lockout
    if user.locked_until and user.locked_until > datetime.utcnow():
        try:
            audit.AuditLogger.log_login(db, user.id, False, request)
        except Exception as e:
            logger.error(f"Audit logging failed for auth: {e}")
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail="Account is temporarily locked due to too many failed login attempts",
        )

    if not user.is_active:
        try:
            audit.AuditLogger.log_login(db, user.id, False, request)
        except Exception as e:
            logger.error(f"Audit logging failed for auth: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user",
        )

    # Reset failed login attempts on successful login
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = datetime.utcnow()
    db.commit()

    # Create access token
    access_token_expires = timedelta(minutes=settings.access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": user.username, "user_id": user.id, "role": user.role},
        expires_delta=access_token_expires,
    )

    # Log successful login
    try:
        audit.AuditLogger.log_login(db, user.id, True, request)
    except Exception as e:
        logger.error(f"Audit logging failed for auth: {e}")

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": schemas.User.model_validate(user),
    }


# Token endpoint for OAuth2 compatibility
@router.post("/token", response_model=schemas.Token)
async def get_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Get access token (OAuth2 compatibility endpoint)."""
    return await login(form_data, db, request)

@router.post("/logout")
async def logout(
    current_user: models.User = Depends(security.get_current_active_user),
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Logout user and invalidate token."""
    
    try:
        # Log logout only if user exists in database
        if current_user and hasattr(current_user, 'id') and current_user.id:
            audit.AuditLogger.log_logout(db, current_user.id, request)
    except Exception as e:
        # For development tokens, skip audit logging
        logger.warning(f"Audit logging skipped for development token: {e}")
    
    return {"message": "Successfully logged out"}

@router.get("/me", response_model=schemas.User)
async def get_current_user_info(
    current_user: models.User = Depends(security.get_current_active_user)
):
    """Get current user information."""
    return current_user

@router.post("/users", response_model=schemas.User)
async def create_user(
    user_data: schemas.UserCreate,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Create a new user (admin only)."""
    
    # Check if username already exists
    existing_user = db.query(models.User).filter(
        models.User.username == user_data.username
    ).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
    
    # Check if email already exists
    existing_email = db.query(models.User).filter(
        models.User.email == user_data.email
    ).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    db_user = models.User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=hashed_password,
        role=user_data.role
    )
    
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    # Log user creation
    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "users", db_user.id,
            {"username": user_data.username, "email": user_data.email, "role": user_data.role},
            request
        )
    except Exception as e:
        logger.error(f"Audit logging failed for users: {e}")
    
    return db_user

@router.get("/users", response_model=List[schemas.User])
async def get_users(
    skip: int = 0,
    limit: int = 100,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db)
):
    """Get all users (admin only)."""
    
    users = db.query(models.User).offset(skip).limit(limit).all()
    return users

@router.get("/users/{user_id}", response_model=schemas.User)
async def get_user(
    user_id: int,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db)
):
    """Get user by ID (admin only)."""
    
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return user

@router.put("/users/{user_id}", response_model=schemas.User)
async def update_user(
    user_id: int,
    user_data: schemas.UserUpdate,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Update user (admin only)."""
    
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Store old values for audit
    old_values = {
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active
    }
    
    # Update user fields
    update_data = user_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(user, field, value)
    
    db.commit()
    db.refresh(user)
    
    # Log user update
    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "users", user.id,
            old_values, update_data, request
        )
    except Exception as e:
        logger.error(f"Audit logging failed for users: {e}")
    
    return user

@router.delete("/users/{user_id}")
async def delete_user(
    user_id: int,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db),
    request: Request = None
):
    """Delete user (admin only)."""
    
    if current_user.id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete your own account"
        )
    
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Store old values for audit
    old_values = {
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active
    }
    
    # Delete user
    db.delete(user)
    db.commit()
    
    # Log user deletion
    try:
        audit.AuditLogger.log_delete(
            db, current_user.id, "users", user_id,
            old_values, request
        )
    except Exception as e:
        logger.error(f"Audit logging failed for users: {e}")
    
    return {"message": "User deleted successfully"}

@router.post("/users/{user_id}/reset-password")
async def reset_user_password(
    user_id: int,
    reset_data: schemas.AdminResetPasswordRequest,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Reset user password (admin only). Password received via request body."""

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    # Update password
    user.hashed_password = get_password_hash(reset_data.new_password)
    db.commit()
    db.refresh(user)

    # Log password reset
    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "users", user.id,
            {"password": "***"}, {"password": "***"}, request,
        )
    except Exception as e:
        logger.error(f"Audit logging failed for users: {e}")

    return {"message": "Password reset successfully"}

@router.post("/change-password")
async def change_own_password(
    change_data: schemas.ChangePasswordRequest,
    current_user: models.User = Depends(security.get_current_active_user),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Change own password. Password received via request body."""
    
    # Verify current password
    if not security.verify_password(change_data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    # Update password
    current_user.hashed_password = get_password_hash(change_data.new_password)
    db.commit()
    db.refresh(current_user)
    
    # Log password change
    try:
        audit.AuditLogger.log_update(
            db, current_user.id, "users", current_user.id,
            {"password": "***"}, {"password": "***"}, request
        )
    except Exception as e:
        logger.error(f"Audit logging failed for users: {e}")
    
    return {"message": "Password changed successfully"}

@router.get("/audit-logs")
async def get_audit_logs(
    user_id: int = None,
    action: str = None,
    table_name: str = None,
    limit: int = 100,
    offset: int = 0,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db)
):
    """Get audit logs (admin only)."""
    
    logs = audit.get_audit_logs(
        db, user_id=user_id, action=action,
        table_name=table_name, limit=limit, offset=offset
    )
    
    return logs

@router.get("/user-activity/{user_id}")
async def get_user_activity(
    user_id: int,
    days: int = 30,
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db)
):
    """Get user activity summary (admin only)."""
    
    activity = audit.get_user_activity_summary(db, user_id, days)
    return activity

@router.post("/export-audit-logs")
async def export_audit_logs(
    format: str = "json",
    current_user: models.User = Depends(security.require_admin),
    db: Session = Depends(database.get_db)
):
    """Export audit logs (admin only)."""

    try:
        exported_data = audit.export_audit_logs(db, format=format)
        return {"data": exported_data, "format": format}
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )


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
    except Exception as e:
        logger.error("Failed to send password reset email to %s: %s", email, e)


@router.post("/forgot-password")
async def forgot_password(
    request_data: schemas.PasswordResetRequest,
    db: Session = Depends(database.get_db),
    request: Request = None,
) -> dict:
    """Request password reset link. Always returns 200 to prevent email enumeration."""
    user = db.query(models.User).filter(models.User.email == request_data.email).first()
    if user and user.is_active:
        # Invalidate previous unused tokens for this user
        db.query(models.PasswordResetToken).filter(
            models.PasswordResetToken.user_id == user.id,
            models.PasswordResetToken.used_at == None,  # noqa: E711
        ).update({"used_at": datetime.utcnow()})

        token = secrets.token_urlsafe(32)
        expires_at = datetime.utcnow() + timedelta(hours=settings.PASSWORD_RESET_TOKEN_EXPIRE_HOURS)
        reset_token = models.PasswordResetToken(
            user_id=user.id,
            token=token,
            expires_at=expires_at,
        )
        db.add(reset_token)
        db.commit()

        try:
            _send_reset_email(user.email, user.username, token)
        except Exception as e:
            logger.error("Error sending reset email: %s", e)

    return {"message": "Nếu email đã được đăng ký, bạn sẽ nhận được link đặt lại mật khẩu."}


@router.post("/reset-password")
async def reset_password(
    reset_data: schemas.PasswordResetConfirmRequest,
    db: Session = Depends(database.get_db),
    request: Request = None,
) -> dict:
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
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token không hợp lệ hoặc đã hết hạn.",
        )

    user = db.query(models.User).filter(models.User.id == reset_token.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Người dùng không tồn tại hoặc đã bị vô hiệu hóa.",
        )

    user.hashed_password = get_password_hash(reset_data.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None
    reset_token.used_at = datetime.utcnow()
    db.commit()

    try:
        audit.AuditLogger.log_update(
            db, user.id, "users", user.id,
            {"password": "***"}, {"password": "***"}, request,
        )
    except Exception as e:
        logger.error("Audit logging failed for password reset: %s", e)

    return {"message": "Mật khẩu đã được đặt lại thành công."}
