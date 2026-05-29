from typing import Generic, List, Optional, TypeVar
from pydantic import BaseModel


T = TypeVar("T")


class StandardResponse(BaseModel, Generic[T]):
    """Universal API response envelope.

    All endpoints return this shape regardless of success or failure:

        {
            "success": true | false,
            "data":       <payload> | null,
            "error_code": null | <int>,
            "message":    null | "<internal detail>"
        }
    """

    success: bool
    data: Optional[T] = None
    error_code: Optional[int] = None
    message: Optional[str] = None

    model_config = {"from_attributes": True}


# ── Legacy helpers (kept for any code that still imports them) ────────────────

class PaginatedResponse(BaseModel):
    items: List[dict]
    total: int
    page: int
    size: int
    pages: int


class SuccessResponse(BaseModel):
    message: str
    data: Optional[dict] = None


class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None
