import logging
from datetime import datetime
from typing import Optional, List
from pydantic_settings import BaseSettings
from pydantic import validator, AnyHttpUrl
import secrets

logger = logging.getLogger(__name__)

# Patterns that indicate a dev/placeholder secret key.
_DEV_KEY_MARKERS = ("dev-", "change-in-production", "local-dev", "placeholder")


def _is_dev_key(key: str) -> bool:
    """Return True if the key looks like a development placeholder."""
    return any(marker in key.lower() for marker in _DEV_KEY_MARKERS)


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "Kimthanh Clinic"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False  # Must be explicitly enabled via .env or env var
    DEV_MODE: bool = False  # Must be explicitly enabled via .env or env var
    # Flag used in various places for bypass/relaxed behavior in development/tests
    test_mode: bool = False
    
    # Database — PostgreSQL only. SQLite is intentionally NOT supported (see docker-compose.dev.yml).
    DATABASE_URL: str = "postgresql://kimthanh_dev:kimthanh_dev@localhost:5432/kimthanh_dev"
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_TIMEOUT: int = 30
    
    # Redis configuration
    REDIS_ENABLED: bool = False  # Disable Redis in development mode
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: Optional[str] = None
    REDIS_SSL: bool = False
    REDIS_DB: int = 0
    
    # Security
    TOKEN_SECRET_KEY: str = secrets.token_urlsafe(32)
    REFRESH_TOKEN_SECRET_KEY: str = secrets.token_urlsafe(32)
    TOKEN_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    # Lowercase alias used by some parts of the codebase
    access_token_expire_minutes: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PASSWORD_RESET_TOKEN_EXPIRE_HOURS: int = 24
    MFA_ENABLED: bool = True
    SECURE_COOKIES: bool = True
    
    # CORS
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    
    # File Upload
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE: int = 10 * 1024 * 1024  # 10MB
    ALLOWED_UPLOAD_EXTENSIONS: List[str] = [".jpg", ".jpeg", ".png", ".pdf"]
    
    # Frontend base URL (used in email links)
    APP_FRONTEND_URL: str = "http://localhost:3000"

    # Email (SMTP)
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_EMAIL: str = "noreply@kimthanh-clinic.vn"
    SMTP_FROM_NAME: str = "Kimthanh Clinic"

    # Logging
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    LOG_FILE: str = "logs/kimthanh-clinic.log"
    LOG_ROTATION: str = "1 day"
    LOG_RETENTION: str = "30 days"
    
    # Backup
    BACKUP_DIR: str = "backups"
    BACKUP_RETENTION_DAYS: int = 30
    BACKUP_TIME: str = "00:00"  # Daily backup time (UTC)
    
    # Monitoring
    ENABLE_PROMETHEUS: bool = False
    PROMETHEUS_PORT: int = 9090
    
    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 60
    RATE_LIMIT_BURST: int = 100

    # Cloudflare Turnstile — bot protection for login and public booking
    # Test keys (always pass): site=1x00000000000000000000AA  secret=1x0000000000000000000000000000000AA
    # Test keys (always fail): site=2x00000000000000000000AB  secret=2x0000000000000000000000000000000AB
    TURNSTILE_SECRET_KEY: str = "1x0000000000000000000000000000000AA"
    TURNSTILE_ENABLED: bool = False  # Set True in production
    
    # VietQR / bank-transfer config — used for pre-pay booking intents
    # Admin sets these in Settings > Clinic (TASK-UI-19); until then, override via .env
    VIETQR_BANK_ID: str = "MB"
    VIETQR_ACCOUNT_NUMBER: str = "1902888888888"
    VIETQR_ACCOUNT_NAME: str = "PHONG KHAM DA KHOA KIM THANH"
    # How long (hours) a pending payment intent stays valid before auto-expiring
    PAYMENT_INTENT_EXPIRY_HOURS: int = 1

    # Payment Processing
    STRIPE_SECRET_KEY: Optional[str] = None
    STRIPE_WEBHOOK_SECRET: Optional[str] = None
    STRIPE_API_VERSION: str = "2024-01-01"
    
    # Feature Flags
    ENABLE_MFA: bool = True
    ENABLE_PASSWORD_RESET: bool = True
    ENABLE_EMAIL_VERIFICATION: bool = True
    ENABLE_AUDIT_LOGS: bool = True
    ENABLE_FILE_UPLOAD: bool = True
    
    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"
        
        @validator("DATABASE_URL")
        def validate_database_url(cls, v: str) -> str:
            if v.startswith("sqlite"):
                raise ValueError(
                    "SQLite is not supported. Use PostgreSQL: "
                    "postgresql://user:pass@host:5432/dbname"
                )
            if not (v.startswith("postgresql://") or v.startswith("postgresql+")):
                raise ValueError(
                    f"DATABASE_URL must be a PostgreSQL URL (got: {v[:30]}...)"
                )
            return v
        
        @validator("ALLOWED_ORIGINS")
        def validate_allowed_origins(cls, v: List[str]) -> List[str]:
            if not v:
                raise ValueError("At least one origin must be allowed")
            return v
        
        @validator("TOKEN_SECRET_KEY", "REFRESH_TOKEN_SECRET_KEY")
        def validate_secret_keys(cls, v: str) -> str:
            if len(v) < 32:
                raise ValueError("Secret keys must be at least 32 characters long")
            return v


# Create settings instance
settings = Settings(
    _env_file=".env",
    _env_file_encoding="utf-8"
)

# Post-initialization: check for dev-default secret keys.
# In DEBUG mode, warn but allow startup. In production (DEBUG=False), raise to prevent startup.
for _key_name in ("TOKEN_SECRET_KEY", "REFRESH_TOKEN_SECRET_KEY"):
    _key_value = getattr(settings, _key_name)
    if _is_dev_key(_key_value):
        if settings.DEBUG:
            logger.warning(
                "⚠️ %s is using a dev-default key — DO NOT USE IN PRODUCTION",
                _key_name,
            )
        else:
            raise ValueError(
                f"{_key_name} contains a dev-default value. "
                "Set a strong, unique secret key for production."
            )