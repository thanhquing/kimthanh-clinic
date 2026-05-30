"""VietQR image-URL helpers — shared by public booking (TASK-UI-03) and bill detail (TASK-UI-15).

The free vietqr.io PNG endpoint accepts ``amount``, ``addInfo`` (memo), and ``accountName``;
the bank+account go in the path. Bank config now lives in ``clinic_settings`` row (TASK-UI-19)
with ``settings.VIETQR_*`` as fallback when the DB row hasn't been seeded yet.
"""
from urllib.parse import quote
from typing import Optional
from sqlalchemy.orm import Session

from backend.core.config import settings


def build_vietqr_url(bank_id: str, account_number: str, amount: float, memo: str, account_name: str) -> str:
    """Compose a vietqr.io print-style PNG URL."""
    return (
        f"https://img.vietqr.io/image/{bank_id}-{account_number}-print.png"
        f"?amount={int(amount)}"
        f"&addInfo={quote(memo)}"
        f"&accountName={quote(account_name)}"
    )


def get_bank_config(db: Optional[Session] = None) -> tuple[str, str, str]:
    """Return ``(bank_id, account_number, account_name)``.

    If ``db`` provided, reads from ``clinic_settings`` row (TASK-UI-19). Falls back to
    ``settings.VIETQR_*`` env vars when row not seeded yet or the DB-stored
    ``account_number`` is empty (which is the case before admin saves Clinic settings).
    """
    if db is not None:
        try:
            from backend.core.clinic_settings import get_clinic_settings
            row = get_clinic_settings(db)
            if row.vietqr_account_number:
                return row.vietqr_bank_id, row.vietqr_account_number, row.vietqr_account_name
        except Exception:
            # Defensive: never break booking flow if settings row is unreachable
            pass
    return settings.VIETQR_BANK_ID, settings.VIETQR_ACCOUNT_NUMBER, settings.VIETQR_ACCOUNT_NAME
