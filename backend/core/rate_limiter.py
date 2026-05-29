"""
Rate limiter with Redis backend (shared across all workers) and in-memory fallback.

Architecture:
- Redis mode (REDIS_ENABLED=True): uses INCR + EXPIRE — atomic, works across multiple workers/processes
- Fallback mode: sliding-window in-memory dict — single-process only, resets on restart
- Same interface for both, transparent to callers
"""
import logging
import time
from collections import defaultdict
from typing import Dict, Optional, Tuple

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# In-memory fallback (single-process, sliding window)
# ---------------------------------------------------------------------------

class _InMemoryLimiter:
    def __init__(self, requests_per_window: int, window_seconds: int):
        self.requests_per_window = requests_per_window
        self.window_seconds = window_seconds
        self._window: Dict[str, list[float]] = defaultdict(list)

    def _clean(self, key: str, now: float) -> None:
        cutoff = now - self.window_seconds
        self._window[key] = [t for t in self._window[key] if t > cutoff]

    def is_allowed(self, key: str) -> Tuple[bool, int]:
        now = time.time()
        self._clean(key, now)

        # Periodic global cleanup to prevent unbounded memory growth under DDoS
        if len(self._window) > 5000:
            cutoff = now - self.window_seconds
            stale = [k for k, ts in self._window.items() if not ts or ts[-1] < cutoff]
            for k in stale:
                del self._window[k]

        count = len(self._window[key])
        if count >= self.requests_per_window:
            return False, 0

        self._window[key].append(now)
        remaining = self.requests_per_window - count - 1
        return True, max(remaining, 0)


# ---------------------------------------------------------------------------
# Redis backend (multi-process safe, uses fixed-window INCR+EXPIRE)
# ---------------------------------------------------------------------------

class _RedisLimiter:
    def __init__(self, requests_per_window: int, window_seconds: int, prefix: str):
        self.requests_per_window = requests_per_window
        self.window_seconds = window_seconds
        self.prefix = prefix
        self._client: Optional[object] = None

    def _get_client(self):
        if self._client is not None:
            return self._client
        try:
            import redis as redis_lib
            from backend.core.config import settings
            self._client = redis_lib.Redis(
                host=settings.REDIS_HOST,
                port=settings.REDIS_PORT,
                password=settings.REDIS_PASSWORD,
                db=settings.REDIS_DB,
                ssl=settings.REDIS_SSL,
                socket_connect_timeout=1,
                socket_timeout=1,
                decode_responses=True,
            )
            self._client.ping()
        except Exception as exc:
            logger.warning("Redis unavailable (%s) — rate limiter falling back to in-memory", exc)
            self._client = None
        return self._client

    def is_allowed(self, key: str) -> Tuple[bool, int]:
        client = self._get_client()
        if client is None:
            # Redis down — fail open (allow request, don't block legitimate traffic)
            return True, self.requests_per_window

        redis_key = f"rl:{self.prefix}:{key}"
        try:
            pipe = client.pipeline()
            pipe.incr(redis_key)
            pipe.ttl(redis_key)
            count, ttl = pipe.execute()

            # Set expiry only on first request in this window
            if ttl == -1:
                client.expire(redis_key, self.window_seconds)

            if count > self.requests_per_window:
                return False, 0

            remaining = self.requests_per_window - count
            return True, max(remaining, 0)
        except Exception as exc:
            logger.warning("Redis error in rate limiter (%s) — failing open", exc)
            # Redis error — fail open
            return True, self.requests_per_window


# ---------------------------------------------------------------------------
# Unified limiter — picks Redis or in-memory based on settings
# ---------------------------------------------------------------------------

def _make_limiter(requests_per_window: int, window_seconds: int, prefix: str):
    """Return Redis limiter if enabled, otherwise in-memory fallback."""
    try:
        from backend.core.config import settings
        if settings.REDIS_ENABLED:
            return _RedisLimiter(requests_per_window, window_seconds, prefix)
    except Exception:
        pass
    return _InMemoryLimiter(requests_per_window, window_seconds)


# ---------------------------------------------------------------------------
# Middleware — global rate limit applied to every request
# ---------------------------------------------------------------------------

class RateLimitMiddleware(BaseHTTPMiddleware):
    """Apply a per-IP rate limit to every request except health/docs endpoints."""

    _SKIP_PATHS = {"/health", "/docs", "/redoc", "/openapi.json"}

    def __init__(self, app, requests_per_minute: int = 60, burst: int = 100):
        super().__init__(app)
        # Use burst as the effective window limit (matches original behaviour)
        self._limiter = _make_limiter(
            requests_per_window=burst,
            window_seconds=60,
            prefix="global",
        )

    async def dispatch(self, request: Request, call_next) -> Response:
        if request.url.path in self._SKIP_PATHS:
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        allowed, remaining = self._limiter.is_allowed(client_ip)

        if not allowed:
            return JSONResponse(
                status_code=429,
                content={
                    "success": False,
                    "error_code": "RATE_LIMIT_EXCEEDED",
                    "message": "Too many requests. Please try again later.",
                    "data": None,
                },
                headers={"Retry-After": "60", "X-RateLimit-Remaining": "0"},
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response


# ---------------------------------------------------------------------------
# Per-endpoint limiters
# ---------------------------------------------------------------------------

# Login: 5 attempts / IP / minute — strict brute-force protection
_login_limiter = _make_limiter(requests_per_window=5, window_seconds=60, prefix="login")

# Public booking create: 10 submissions / IP / minute
_booking_limiter = _make_limiter(requests_per_window=10, window_seconds=60, prefix="booking")

# Patient phone lookup: 20 / IP / minute — prevent phone enumeration
_lookup_limiter = _make_limiter(requests_per_window=20, window_seconds=60, prefix="lookup")

# Payment intent poll: 60 / IP / minute (12 active polls × 5s = 60/min headroom)
_intent_poll_limiter = _make_limiter(requests_per_window=60, window_seconds=60, prefix="intent_poll")

# Leads / contact form: 5 / IP / 10 minutes — prevent spam
_leads_limiter = _make_limiter(requests_per_window=5, window_seconds=600, prefix="leads")

# Appointment lookup by code: 30 / IP / minute — prevent code enumeration
_appt_lookup_limiter = _make_limiter(requests_per_window=30, window_seconds=60, prefix="appt_lookup")


def _raise_429(message: str) -> None:
    from fastapi import HTTPException
    raise HTTPException(
        status_code=429,
        detail={"error_code": "RATE_LIMIT_EXCEEDED", "message": message},
        headers={"Retry-After": "60", "X-RateLimit-Remaining": "0"},
    )


def check_login_rate_limit(request: Request) -> None:
    """FastAPI dependency — enforces login-specific rate limit (5/min/IP)."""
    client_ip = request.client.host if request.client else "unknown"
    allowed, _ = _login_limiter.is_allowed(client_ip)
    if not allowed:
        _raise_429("Quá nhiều lần đăng nhập. Vui lòng thử lại sau 1 phút.")


def check_booking_rate_limit(request: Request) -> None:
    """FastAPI dependency — enforces public booking rate limit (10/min/IP)."""
    client_ip = request.client.host if request.client else "unknown"
    allowed, _ = _booking_limiter.is_allowed(client_ip)
    if not allowed:
        _raise_429("Quá nhiều yêu cầu đặt lịch. Vui lòng thử lại sau 1 phút.")


def check_lookup_rate_limit(request: Request) -> None:
    """FastAPI dependency — rate limit phone lookup (20/min/IP, prevents phone enumeration)."""
    client_ip = request.client.host if request.client else "unknown"
    allowed, _ = _lookup_limiter.is_allowed(client_ip)
    if not allowed:
        _raise_429("Quá nhiều yêu cầu tra cứu. Vui lòng thử lại sau 1 phút.")


def check_intent_poll_rate_limit(request: Request) -> None:
    """FastAPI dependency — rate limit payment intent polling (60/min/IP)."""
    client_ip = request.client.host if request.client else "unknown"
    allowed, _ = _intent_poll_limiter.is_allowed(client_ip)
    if not allowed:
        _raise_429("Quá nhiều yêu cầu kiểm tra thanh toán. Vui lòng thử lại sau.")


def check_leads_rate_limit(request: Request) -> None:
    """FastAPI dependency — rate limit contact form submissions (5/10min/IP)."""
    client_ip = request.client.host if request.client else "unknown"
    allowed, _ = _leads_limiter.is_allowed(client_ip)
    if not allowed:
        _raise_429("Quá nhiều yêu cầu gửi form. Vui lòng thử lại sau.")


def check_appt_lookup_rate_limit(request: Request) -> None:
    """FastAPI dependency — rate limit appointment code lookup (30/min/IP, prevent code enumeration)."""
    client_ip = request.client.host if request.client else "unknown"
    allowed, _ = _appt_lookup_limiter.is_allowed(client_ip)
    if not allowed:
        _raise_429("Quá nhiều yêu cầu tra cứu. Vui lòng thử lại sau 1 phút.")
