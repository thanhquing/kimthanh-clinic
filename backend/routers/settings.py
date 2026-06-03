"""TASK-UI-19 Settings — Clinic + Notifications (single-row config).

- ``GET /settings/clinic`` (require_staff) — anyone in dashboard can read for header/marquee.
- ``PATCH /settings/clinic`` (require_admin) — only admin can change clinic config.
- ``GET /settings/notifications`` (require_admin) — secrets masked.
- ``PATCH /settings/notifications`` (require_admin).
"""
import logging
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from backend import models, schemas
from backend.core import database, responses as R
from backend.core import permissions as perms
from backend.core.clinic_settings import (
    get_clinic_settings,
    get_notification_config,
    mask_secret,
)
from backend import audit

router = APIRouter(prefix="/settings", tags=["Settings"])
logger = logging.getLogger(__name__)


# ── Clinic ─────────────────────────────────────────────────────────────────

@router.get("/clinic", response_model=schemas.StandardResponse[schemas.ClinicSettingsRead])
async def read_clinic_settings(
    current_user: models.User = Depends(perms.require_permission(perms.SETTINGS_VIEW_CLINIC)),
    db: Session = Depends(database.get_db),
):
    row = get_clinic_settings(db)
    return R.ok(row)


@router.patch("/clinic", response_model=schemas.StandardResponse[schemas.ClinicSettingsRead])
async def update_clinic_settings(
    payload: schemas.ClinicSettingsUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.SETTINGS_UPDATE_CLINIC)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    row = get_clinic_settings(db)
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return R.ok(row)

    # Snapshot for audit
    old_values = {k: getattr(row, k) for k in update_data.keys()}

    for field, value in update_data.items():
        # working_hours arrives as List[WorkingHourDay] (pydantic model) — dump to dict for JSONB
        if field == "working_hours" and value is not None:
            value = [day.model_dump() if hasattr(day, "model_dump") else day for day in value]
        setattr(row, field, value)

    row.updated_by_user_id = current_user.id
    db.commit()
    db.refresh(row)

    audit.AuditLogger.log_update(
        db, current_user.id, "clinic_settings", row.id, old_values, update_data, request
    )
    return R.ok(row)


# ── Notifications ──────────────────────────────────────────────────────────

def _serialize_notification(row: models.NotificationConfig) -> schemas.NotificationConfigRead:
    return schemas.NotificationConfigRead(
        sms_enabled=row.sms_enabled,
        sms_provider=row.sms_provider,
        sms_api_key_masked=mask_secret(row.sms_api_key),
        sms_sender_name=row.sms_sender_name,
        sms_template_appointment=row.sms_template_appointment,
        zalo_enabled=row.zalo_enabled,
        zalo_oa_id=row.zalo_oa_id,
        zalo_access_token_masked=mask_secret(row.zalo_access_token),
        zalo_template_appointment=row.zalo_template_appointment,
        email_enabled=row.email_enabled,
        email_template_appointment_subject=row.email_template_appointment_subject,
        email_template_appointment_body=row.email_template_appointment_body,
        updated_at=row.updated_at,
    )


@router.get("/notifications", response_model=schemas.StandardResponse[schemas.NotificationConfigRead])
async def read_notification_config(
    current_user: models.User = Depends(perms.require_permission(perms.SETTINGS_VIEW_NOTIFICATIONS)),
    db: Session = Depends(database.get_db),
):
    row = get_notification_config(db)
    return R.ok(_serialize_notification(row))


@router.patch("/notifications", response_model=schemas.StandardResponse[schemas.NotificationConfigRead])
async def update_notification_config(
    payload: schemas.NotificationConfigUpdate,
    current_user: models.User = Depends(perms.require_permission(perms.SETTINGS_UPDATE_NOTIFICATIONS)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    row = get_notification_config(db)
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        return R.ok(_serialize_notification(row))

    # For audit: don't log raw secrets — log mask before/after
    SECRET_FIELDS = {"sms_api_key", "zalo_access_token"}
    old_values = {}
    for k in update_data.keys():
        if k in SECRET_FIELDS:
            old_values[k] = mask_secret(getattr(row, k))
        else:
            old_values[k] = getattr(row, k)

    for field, value in update_data.items():
        setattr(row, field, value)

    row.updated_by_user_id = current_user.id
    db.commit()
    db.refresh(row)

    new_values_for_audit = {
        k: (mask_secret(getattr(row, k)) if k in SECRET_FIELDS else v)
        for k, v in update_data.items()
    }
    audit.AuditLogger.log_update(
        db, current_user.id, "notification_config", row.id, old_values, new_values_for_audit, request
    )
    return R.ok(_serialize_notification(row))
