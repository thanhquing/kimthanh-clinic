"""VietQR image-URL helpers — shared by public booking (TASK-UI-03) and bill detail (TASK-UI-15).

The free vietqr.io PNG endpoint accepts ``amount``, ``addInfo`` (memo), and ``accountName``;
the bank+account go in the path. Bank config currently lives in ``settings.VIETQR_*`` but
will move to the ``clinic_settings`` row when TASK-UI-19 lands — when that happens, just
swap the source of ``get_bank_config()``.
"""
from urllib.parse import quote

from backend.core.config import settings


def build_vietqr_url(bank_id: str, account_number: str, amount: float, memo: str, account_name: str) -> str:
    """Compose a vietqr.io print-style PNG URL."""
    return (
        f"https://img.vietqr.io/image/{bank_id}-{account_number}-print.png"
        f"?amount={int(amount)}"
        f"&addInfo={quote(memo)}"
        f"&accountName={quote(account_name)}"
    )


def get_bank_config() -> tuple[str, str, str]:
    """Return ``(bank_id, account_number, account_name)`` from settings.

    Migrate to reading ``clinic_settings`` when TASK-UI-19 (Settings → Clinic) is built.
    """
    return settings.VIETQR_BANK_ID, settings.VIETQR_ACCOUNT_NUMBER, settings.VIETQR_ACCOUNT_NAME
