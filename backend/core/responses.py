"""Standard API response helpers.

Every endpoint MUST return one of these helpers so the response shape is
consistent across the whole API:

    {
        "success": true | false,
        "data":    <payload> | null,
        "error_code": null | <int>,
        "message": null | "<internal detail>"
    }

Rules:
- ok()    → HTTP 2xx, success=true, error_code=null
- empty() → HTTP 200, success=true, error_code=EMPTY_RESULT (2000)
            Use when a query succeeds but returns no rows / null entity.
- fail()  → raise AppError instead (see backend/exceptions.py)
"""

from typing import Any
from backend.core.error_codes import EMPTY_RESULT


def ok(data: Any = None, message: str | None = None) -> dict:
    """Successful response with a payload."""
    return {"success": True, "data": data, "error_code": None, "message": message}


def empty() -> dict:
    """Successful response with no matching data (replaces HTTP 404 for entities)."""
    return {"success": True, "data": None, "error_code": EMPTY_RESULT, "message": None}


def empty_list() -> dict:
    """Successful response with an empty list (replaces HTTP 404 for collections)."""
    return {"success": True, "data": [], "error_code": EMPTY_RESULT, "message": None}
