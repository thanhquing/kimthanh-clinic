"""
Cloudflare Turnstile server-side verification.

When TURNSTILE_ENABLED=False (dev/test), all tokens pass.
When TURNSTILE_ENABLED=True, verifies against Cloudflare API.

Cloudflare test keys:
  Site key (always pass): 1x00000000000000000000AA
  Secret key (always pass): 1x0000000000000000000000000000000AA
"""
import logging
from typing import Optional

import httpx
from fastapi import Header, HTTPException, Request

from backend.core.config import settings

logger = logging.getLogger(__name__)

_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


async def verify_turnstile_token(token: str, remote_ip: Optional[str] = None) -> bool:
    """Call Cloudflare siteverify API. Returns True if token is valid."""
    try:
        payload = {"secret": settings.TURNSTILE_SECRET_KEY, "response": token}
        if remote_ip:
            payload["remoteip"] = remote_ip

        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(_VERIFY_URL, data=payload)
            data = resp.json()

        if not data.get("success"):
            logger.warning("Turnstile verify failed: %s", data.get("error-codes"))
        return bool(data.get("success"))

    except Exception as exc:
        # Network/timeout error — fail open in dev, fail closed in prod
        logger.error("Turnstile verify error: %s", exc)
        return not settings.TURNSTILE_ENABLED


async def check_turnstile(
    request: Request,
    x_turnstile_token: Optional[str] = Header(None, alias="X-Turnstile-Token"),
) -> None:
    """
    FastAPI dependency — verifies Turnstile token from X-Turnstile-Token header.
    Skips verification when TURNSTILE_ENABLED=False.
    """
    if not settings.TURNSTILE_ENABLED:
        return

    if not x_turnstile_token:
        raise HTTPException(
            status_code=400,
            detail={
                "error_code": "TURNSTILE_MISSING",
                "message": "Thiếu token xác thực. Vui lòng tải lại trang.",
            },
        )

    remote_ip = request.client.host if request.client else None
    ok = await verify_turnstile_token(x_turnstile_token, remote_ip)
    if not ok:
        raise HTTPException(
            status_code=403,
            detail={
                "error_code": "TURNSTILE_INVALID",
                "message": "Xác thực bot thất bại. Vui lòng thử lại.",
            },
        )
