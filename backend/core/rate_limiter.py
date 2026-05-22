"""
Simple in-memory rate limiter for protecting API endpoints against abuse.
Uses a sliding-window algorithm per IP address.
"""
import time
from collections import defaultdict
from typing import Dict, Tuple

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response


class RateLimiter:
    """In-memory sliding-window rate limiter per client IP."""

    def __init__(self, requests_per_minute: int = 60, burst: int = 100):
        self.requests_per_minute = requests_per_minute
        self.burst = burst
        self._window: Dict[str, list[float]] = defaultdict(list)

    def _clean_window(self, key: str, now: float) -> None:
        """Remove entries older than 60 seconds for the given key."""
        cutoff = now - 60
        self._window[key] = [t for t in self._window[key] if t > cutoff]

    def _global_cleanup(self, now: float) -> None:
        """Remove all keys that have no entries or whose latest entry is older than 60 seconds."""
        cutoff = now - 60
        keys_to_remove = [
            key for key, timestamps in self._window.items()
            if not timestamps or timestamps[-1] < cutoff
        ]
        for key in keys_to_remove:
            del self._window[key]

    def is_allowed(self, key: str) -> Tuple[bool, int]:
        """Return (allowed, remaining_requests)."""
        now = time.time()
        self._clean_window(key, now)

        # Periodic global cleanup (if too many IPs tracked)
        if len(self._window) > 1000:
            self._global_cleanup(now)

        count = len(self._window[key])

        if count >= self.burst:
            return False, 0

        if count >= self.requests_per_minute:
            # Still allow up to burst limit
            remaining = self.burst - count - 1
        else:
            remaining = self.requests_per_minute - count - 1

        self._window[key].append(now)
        return True, max(remaining, 0)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """FastAPI middleware that applies rate limiting per client IP."""

    def __init__(self, app, requests_per_minute: int = 60, burst: int = 100):
        super().__init__(app)
        self.limiter = RateLimiter(
            requests_per_minute=requests_per_minute, burst=burst
        )

    async def dispatch(self, request: Request, call_next) -> Response:
        # Skip rate limiting for health check and docs
        if request.url.path in ("/health", "/docs", "/redoc", "/openapi.json"):
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        allowed, remaining = self.limiter.is_allowed(client_ip)

        if not allowed:
            return JSONResponse(
                status_code=429,
                content={
                    "message": "Too many requests. Please try again later.",
                    "error_code": "RATE_LIMIT_EXCEEDED",
                },
                headers={
                    "Retry-After": "60",
                    "X-RateLimit-Remaining": "0",
                },
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response