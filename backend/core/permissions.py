"""Canonical RBAC permission keys and role -> permission map (RBAC-01).

Single source of truth for authorization. Routers and the frontend both derive
from this map so a role's capabilities stay consistent across the stack.

Permission key format: ``<domain>.<resource>.<action>`` (see docs/rbac-permission-plan.md).

Usage in a router::

    from backend.core import permissions as perms

    @router.delete("/{id}")
    async def delete_patient(
        current_user: models.User = Depends(perms.require_permission(perms.PATIENTS_DELETE)),
        ...
    ):
        ...

Guards raise ``AppError(E.PERM_DENIED, ..., http_status=403)`` so callers receive
the standard response envelope (``error_code=4010``) with HTTP 403 — consistent
with docs/code-convention.md §2.8 (never raise bare ``HTTPException`` for business
errors).
"""

from typing import Callable

from fastapi import Depends

from backend import models
from backend.core import error_codes as E
from backend.core import security
from backend.core.config import settings
from backend.exceptions import AppError

# ── Role constants ───────────────────────────────────────────────────────────
ROLE_ADMIN = "admin"
ROLE_DOCTOR = "doctor"
ROLE_NURSE = "nurse"
ROLE_RECEPTIONIST = "receptionist"
ROLE_STAFF = "staff"
# Platform role — not a clinic staff role. Future-ready: no DB role value or
# routes exist yet (the User schema regex still rejects it). Kept here so the
# owner permission map is defined when owner functionality is built.
ROLE_SUPER_OWNER = "super_owner"

# ── Permission constants ─────────────────────────────────────────────────────
# Dashboard / navigation
DASHBOARD_VIEW = "dashboard.view"
ANALYTICS_VIEW = "analytics.view"

# Patients
PATIENTS_VIEW = "patients.view"
PATIENTS_VIEW_PHI = "patients.view_phi"
PATIENTS_CREATE = "patients.create"
PATIENTS_UPDATE = "patients.update"
PATIENTS_DELETE = "patients.delete"
PATIENT_DOCUMENTS_VIEW = "patient_documents.view"
PATIENT_DOCUMENTS_UPLOAD = "patient_documents.upload"
PATIENT_DOCUMENTS_DELETE = "patient_documents.delete"

# Appointments & queue
APPOINTMENTS_VIEW = "appointments.view"
APPOINTMENTS_CREATE = "appointments.create"
APPOINTMENTS_UPDATE = "appointments.update"
APPOINTMENTS_CANCEL = "appointments.cancel"
APPOINTMENTS_DELETE = "appointments.delete"
APPOINTMENTS_CHECK_IN = "appointments.check_in"
CHECKIN_USE = "checkin.use"
QUEUE_VIEW = "queue.view"
QUEUE_CALL_NEXT = "queue.call_next"
QUEUE_MARK_NO_SHOW = "queue.mark_no_show"

# Consultation & medical records
CONSULTATION_USE = "consultation.use"
RECORDS_VIEW = "records.view"
RECORDS_CREATE = "records.create"
RECORDS_UPDATE = "records.update"
RECORDS_DELETE = "records.delete"
PRESCRIPTIONS_CREATE = "prescriptions.create"
PRESCRIPTIONS_PRINT = "prescriptions.print"

# Doctors
DOCTORS_VIEW = "doctors.view"
DOCTORS_MANAGE = "doctors.manage"

# Billing
BILLING_VIEW = "billing.view"
BILLING_CREATE = "billing.create"
BILLING_UPDATE = "billing.update"
BILLING_COLLECT_PAYMENT = "billing.collect_payment"
BILLING_REFUND = "billing.refund"
BILLING_DELETE = "billing.delete"
BILLING_REPORTS_VIEW = "billing.reports.view"

# Inventory / drugs / equipment
DRUGS_VIEW = "drugs.view"
DRUGS_MANAGE = "drugs.manage"
INVENTORY_VIEW = "inventory.view"
INVENTORY_CREATE_ITEM = "inventory.create_item"
INVENTORY_RECEIVE_STOCK = "inventory.receive_stock"
INVENTORY_DISPENSE = "inventory.dispense"
INVENTORY_ADJUST_STOCK = "inventory.adjust_stock"
INVENTORY_WRITEOFF_EXPIRED = "inventory.writeoff_expired"
EQUIPMENT_VIEW = "equipment.view"
EQUIPMENT_MANAGE = "equipment.manage"

# Settings / services / users / audit
SETTINGS_VIEW_CLINIC = "settings.view_clinic"
SETTINGS_UPDATE_CLINIC = "settings.update_clinic"
SETTINGS_VIEW_NOTIFICATIONS = "settings.view_notifications"
SETTINGS_UPDATE_NOTIFICATIONS = "settings.update_notifications"
SERVICES_VIEW = "services.view"
SERVICES_MANAGE = "services.manage"
USERS_VIEW = "users.view"
USERS_CREATE = "users.create"
USERS_UPDATE = "users.update"
USERS_DELETE = "users.delete"
AUDIT_VIEW = "audit.view"
AUDIT_EXPORT = "audit.export"

# Platform owner (future-ready — see ROLE_SUPER_OWNER)
OWNER_DASHBOARD_VIEW = "owner.dashboard.view"
OWNER_CLINICS_VIEW = "owner.clinics.view"
OWNER_CLINICS_CREATE = "owner.clinics.create"
OWNER_CLINICS_UPDATE = "owner.clinics.update"
OWNER_CLINICS_SUSPEND = "owner.clinics.suspend"
OWNER_SUBSCRIPTIONS_MANAGE = "owner.subscriptions.manage"
OWNER_INVOICES_MANAGE = "owner.invoices.manage"
OWNER_PAYMENTS_MARK_PAID = "owner.payments.mark_paid"
OWNER_PLANS_MANAGE = "owner.plans.manage"
OWNER_TRIALS_OVERRIDE = "owner.trials.override"
OWNER_SUPPORT_ACCESS_CREATE = "owner.support_access.create"
OWNER_AUDIT_VIEW = "owner.audit.view"

# ── Owner permission set (platform role only) ────────────────────────────────
_OWNER_PERMISSIONS: set[str] = {
    OWNER_DASHBOARD_VIEW,
    OWNER_CLINICS_VIEW,
    OWNER_CLINICS_CREATE,
    OWNER_CLINICS_UPDATE,
    OWNER_CLINICS_SUSPEND,
    OWNER_SUBSCRIPTIONS_MANAGE,
    OWNER_INVOICES_MANAGE,
    OWNER_PAYMENTS_MARK_PAID,
    OWNER_PLANS_MANAGE,
    OWNER_TRIALS_OVERRIDE,
    OWNER_SUPPORT_ACCESS_CREATE,
    OWNER_AUDIT_VIEW,
}

# Every clinic-scoped permission (everything except owner.*). The clinic admin
# gets the full clinic set but NOT owner permissions (boundary in plan §2.2).
_CLINIC_PERMISSIONS: set[str] = {
    DASHBOARD_VIEW, ANALYTICS_VIEW,
    PATIENTS_VIEW, PATIENTS_VIEW_PHI, PATIENTS_CREATE, PATIENTS_UPDATE, PATIENTS_DELETE,
    PATIENT_DOCUMENTS_VIEW, PATIENT_DOCUMENTS_UPLOAD, PATIENT_DOCUMENTS_DELETE,
    APPOINTMENTS_VIEW, APPOINTMENTS_CREATE, APPOINTMENTS_UPDATE, APPOINTMENTS_CANCEL,
    APPOINTMENTS_DELETE, APPOINTMENTS_CHECK_IN,
    CHECKIN_USE, QUEUE_VIEW, QUEUE_CALL_NEXT, QUEUE_MARK_NO_SHOW,
    CONSULTATION_USE, RECORDS_VIEW, RECORDS_CREATE, RECORDS_UPDATE, RECORDS_DELETE,
    PRESCRIPTIONS_CREATE, PRESCRIPTIONS_PRINT,
    DOCTORS_VIEW, DOCTORS_MANAGE,
    BILLING_VIEW, BILLING_CREATE, BILLING_UPDATE, BILLING_COLLECT_PAYMENT,
    BILLING_REFUND, BILLING_DELETE, BILLING_REPORTS_VIEW,
    DRUGS_VIEW, DRUGS_MANAGE,
    INVENTORY_VIEW, INVENTORY_CREATE_ITEM, INVENTORY_RECEIVE_STOCK, INVENTORY_DISPENSE,
    INVENTORY_ADJUST_STOCK, INVENTORY_WRITEOFF_EXPIRED,
    EQUIPMENT_VIEW, EQUIPMENT_MANAGE,
    SETTINGS_VIEW_CLINIC, SETTINGS_UPDATE_CLINIC,
    SETTINGS_VIEW_NOTIFICATIONS, SETTINGS_UPDATE_NOTIFICATIONS,
    SERVICES_VIEW, SERVICES_MANAGE,
    USERS_VIEW, USERS_CREATE, USERS_UPDATE, USERS_DELETE,
    AUDIT_VIEW, AUDIT_EXPORT,
}

# ── Role -> permission map ───────────────────────────────────────────────────
# Derived from docs/rbac-permission-plan.md §4. "Limited"/"Own" entries are
# granted at the permission level here; row-level scoping (e.g. doctor only own
# room) is enforced separately (RBAC-03), not by this coarse map.
ROLE_PERMISSIONS: dict[str, set[str]] = {
    # Clinic owner/admin: full clinic access, no platform-owner permissions.
    ROLE_ADMIN: set(_CLINIC_PERMISSIONS),

    # Doctor: clinical work + read access needed for care.
    ROLE_DOCTOR: {
        DASHBOARD_VIEW, ANALYTICS_VIEW,
        PATIENTS_VIEW, PATIENTS_VIEW_PHI, PATIENTS_UPDATE,
        PATIENT_DOCUMENTS_VIEW, PATIENT_DOCUMENTS_UPLOAD,
        APPOINTMENTS_VIEW, APPOINTMENTS_UPDATE, APPOINTMENTS_CANCEL,
        QUEUE_VIEW, QUEUE_CALL_NEXT, QUEUE_MARK_NO_SHOW,
        CONSULTATION_USE, RECORDS_VIEW, RECORDS_CREATE, RECORDS_UPDATE,
        PRESCRIPTIONS_CREATE, PRESCRIPTIONS_PRINT,
        DOCTORS_VIEW,
        BILLING_VIEW,
        DRUGS_VIEW, INVENTORY_VIEW, INVENTORY_DISPENSE, EQUIPMENT_VIEW,
        SETTINGS_VIEW_CLINIC, SERVICES_VIEW,
    },

    # Nurse: clinical support — intake/vitals/check-in, view records for care.
    ROLE_NURSE: {
        DASHBOARD_VIEW,
        PATIENTS_VIEW, PATIENTS_VIEW_PHI, PATIENTS_CREATE, PATIENTS_UPDATE,
        PATIENT_DOCUMENTS_VIEW, PATIENT_DOCUMENTS_UPLOAD,
        APPOINTMENTS_VIEW, APPOINTMENTS_CREATE, APPOINTMENTS_UPDATE, APPOINTMENTS_CHECK_IN,
        CHECKIN_USE, QUEUE_VIEW, QUEUE_MARK_NO_SHOW,
        RECORDS_VIEW, PRESCRIPTIONS_PRINT,
        DOCTORS_VIEW,
        DRUGS_VIEW, INVENTORY_VIEW, INVENTORY_DISPENSE, EQUIPMENT_VIEW,
        SETTINGS_VIEW_CLINIC, SERVICES_VIEW,
    },

    # Receptionist: front desk — appointments, check-in, registration, payments.
    ROLE_RECEPTIONIST: {
        DASHBOARD_VIEW,
        PATIENTS_VIEW, PATIENTS_CREATE, PATIENTS_UPDATE,
        PATIENT_DOCUMENTS_VIEW, PATIENT_DOCUMENTS_UPLOAD,
        APPOINTMENTS_VIEW, APPOINTMENTS_CREATE, APPOINTMENTS_UPDATE,
        APPOINTMENTS_CANCEL, APPOINTMENTS_CHECK_IN,
        CHECKIN_USE, QUEUE_VIEW, QUEUE_MARK_NO_SHOW,
        DOCTORS_VIEW,
        BILLING_VIEW, BILLING_CREATE, BILLING_UPDATE, BILLING_COLLECT_PAYMENT,
        DRUGS_VIEW, INVENTORY_VIEW, INVENTORY_RECEIVE_STOCK, INVENTORY_DISPENSE,
        EQUIPMENT_VIEW,
        SETTINGS_VIEW_CLINIC, SERVICES_VIEW,
    },

    # Staff: generic front-desk staff (plan §9 — treat staff as front desk for MVP).
    ROLE_STAFF: {
        DASHBOARD_VIEW,
        PATIENTS_VIEW, PATIENTS_CREATE, PATIENTS_UPDATE,
        PATIENT_DOCUMENTS_VIEW, PATIENT_DOCUMENTS_UPLOAD,
        APPOINTMENTS_VIEW, APPOINTMENTS_CREATE, APPOINTMENTS_UPDATE,
        APPOINTMENTS_CANCEL, APPOINTMENTS_CHECK_IN,
        CHECKIN_USE, QUEUE_VIEW, QUEUE_MARK_NO_SHOW,
        RECORDS_VIEW,
        DOCTORS_VIEW,
        BILLING_VIEW, BILLING_CREATE, BILLING_UPDATE, BILLING_COLLECT_PAYMENT,
        DRUGS_VIEW, INVENTORY_VIEW, INVENTORY_RECEIVE_STOCK, INVENTORY_DISPENSE,
        EQUIPMENT_VIEW,
        SETTINGS_VIEW_CLINIC, SERVICES_VIEW,
        PRESCRIPTIONS_PRINT,
    },

    # Platform owner: only owner.* permissions; no clinic PHI by default.
    ROLE_SUPER_OWNER: set(_OWNER_PERMISSIONS),
}


def permissions_for_role(role: str | None) -> list[str]:
    """Return the sorted list of permission keys granted to ``role``.

    Unknown/None roles get no permissions.
    """
    return sorted(ROLE_PERMISSIONS.get(role or "", set()))


def has_permission(user: models.User | None, permission: str) -> bool:
    """True if ``user``'s role grants ``permission``."""
    if user is None:
        return False
    return permission in ROLE_PERMISSIONS.get(user.role, set())


def require_permission(permission: str) -> Callable[..., models.User]:
    """FastAPI dependency that allows the request only if the user has ``permission``.

    Raises ``AppError(E.PERM_DENIED, ..., http_status=403)`` otherwise.
    """

    def checker(
        current_user: models.User = Depends(security.get_current_active_user),
    ) -> models.User:
        if settings.test_mode and current_user is None:
            return security._make_mock_user()
        if not has_permission(current_user, permission):
            raise AppError(
                E.PERM_DENIED,
                f"Missing required permission: {permission}",
                http_status=403,
            )
        return current_user

    return checker


def require_any_permission(permissions: list[str]) -> Callable[..., models.User]:
    """Allow the request if the user has AT LEAST ONE of ``permissions``."""

    def checker(
        current_user: models.User = Depends(security.get_current_active_user),
    ) -> models.User:
        if settings.test_mode and current_user is None:
            return security._make_mock_user()
        if not any(has_permission(current_user, p) for p in permissions):
            raise AppError(
                E.PERM_DENIED,
                f"Missing any required permission: {', '.join(permissions)}",
                http_status=403,
            )
        return current_user

    return checker


def require_super_owner(
    current_user: models.User = Depends(security.get_current_active_user),
) -> models.User:
    """Allow only the platform owner (OWNER-01). Used to guard ``/owner/*`` routes.

    A clinic ``admin`` is NOT the platform owner — the role map gives admin no
    ``owner.*`` permissions and the owner no clinic permissions (boundary in §2.2).
    """
    if settings.test_mode and current_user is None:
        return security._make_mock_user(role=ROLE_SUPER_OWNER)
    if current_user.role != ROLE_SUPER_OWNER:
        raise AppError(
            E.PERM_DENIED,
            "Platform owner access required",
            http_status=403,
        )
    return current_user


def assert_doctor_owns(current_user: models.User, doctor_id: int | None) -> None:
    """Row-level scope (RBAC-03): a doctor may only act on their OWN doctor_id.

    Used for endpoints where having the permission is not enough — the action must
    target the caller's own room/records (queue call-next, creating a medical record).
    Admins and other roles holding the permission are NOT scoped. Raises
    ``AppError(E.PERM_DENIED, ..., 403)`` when a doctor targets another doctor.
    """
    if current_user.role == ROLE_DOCTOR and current_user.doctor_id != doctor_id:
        raise AppError(
            E.PERM_DENIED,
            "Doctors can only act on their own room / records",
            http_status=403,
        )


def require_all_permissions(permissions: list[str]) -> Callable[..., models.User]:
    """Allow the request only if the user has ALL of ``permissions``."""

    def checker(
        current_user: models.User = Depends(security.get_current_active_user),
    ) -> models.User:
        if settings.test_mode and current_user is None:
            return security._make_mock_user()
        if not all(has_permission(current_user, p) for p in permissions):
            raise AppError(
                E.PERM_DENIED,
                f"Missing all required permissions: {', '.join(permissions)}",
                http_status=403,
            )
        return current_user

    return checker
