"""RBAC-06 — permission map + guard tests by role.

Pure unit tests on ``backend.core.permissions`` (no DB / TestClient needed).
They fail if an endpoint guard is accidentally opened by widening the role map,
or if the scoped-doctor rule regresses.
"""

import pytest

from backend.core import permissions as perms
from backend.core import security
from backend.exceptions import AppError


def _user(role: str, doctor_id: int | None = None):
    """Build a transient User model for the given role (no DB)."""
    u = security._make_mock_user(role=role)
    u.doctor_id = doctor_id
    return u


# ── permissions_for_role / has_permission ────────────────────────────────────

def test_admin_has_full_clinic_permissions():
    admin_perms = set(perms.permissions_for_role(perms.ROLE_ADMIN))
    assert admin_perms == perms._CLINIC_PERMISSIONS
    # Clinic admin must NOT inherit platform-owner permissions.
    assert perms.OWNER_CLINICS_CREATE not in admin_perms


def test_owner_has_only_owner_permissions_no_clinic_phi():
    owner_perms = set(perms.permissions_for_role(perms.ROLE_SUPER_OWNER))
    assert owner_perms == perms._OWNER_PERMISSIONS
    assert perms.PATIENTS_VIEW_PHI not in owner_perms
    assert perms.PATIENTS_VIEW not in owner_perms


def test_unknown_or_none_role_gets_nothing():
    assert perms.permissions_for_role(None) == []
    assert perms.permissions_for_role("nope") == []


@pytest.mark.parametrize(
    "role, permission, expected",
    [
        # doctor can consult but cannot manage users or collect payment
        (perms.ROLE_DOCTOR, perms.CONSULTATION_USE, True),
        (perms.ROLE_DOCTOR, perms.USERS_CREATE, False),
        (perms.ROLE_DOCTOR, perms.BILLING_COLLECT_PAYMENT, False),
        # staff can check in + collect payment but cannot delete records or adjust stock
        (perms.ROLE_STAFF, perms.APPOINTMENTS_CHECK_IN, True),
        (perms.ROLE_STAFF, perms.BILLING_COLLECT_PAYMENT, True),
        (perms.ROLE_STAFF, perms.RECORDS_DELETE, False),
        (perms.ROLE_STAFF, perms.INVENTORY_ADJUST_STOCK, False),
        (perms.ROLE_STAFF, perms.CONSULTATION_USE, False),
        # admin can manage users / settings / inventory adjust
        (perms.ROLE_ADMIN, perms.USERS_DELETE, True),
        (perms.ROLE_ADMIN, perms.SETTINGS_UPDATE_CLINIC, True),
        (perms.ROLE_ADMIN, perms.INVENTORY_ADJUST_STOCK, True),
        # receptionist front-desk: payment yes, stock adjust no
        (perms.ROLE_RECEPTIONIST, perms.BILLING_COLLECT_PAYMENT, True),
        (perms.ROLE_RECEPTIONIST, perms.INVENTORY_ADJUST_STOCK, False),
        (perms.ROLE_RECEPTIONIST, perms.INVENTORY_RECEIVE_STOCK, True),
    ],
)
def test_has_permission_matrix(role, permission, expected):
    assert perms.has_permission(_user(role), permission) is expected


# ── require_permission dependency ─────────────────────────────────────────────

def test_require_permission_allows_holder():
    checker = perms.require_permission(perms.INVENTORY_ADJUST_STOCK)
    assert checker(_user(perms.ROLE_ADMIN)).role == perms.ROLE_ADMIN


def test_require_permission_denies_with_403_and_code():
    checker = perms.require_permission(perms.INVENTORY_ADJUST_STOCK)
    with pytest.raises(AppError) as exc:
        checker(_user(perms.ROLE_STAFF))
    assert exc.value.status_code == 403
    assert exc.value.error_code == 4010  # PERM_DENIED


def test_require_any_and_all_permissions():
    any_checker = perms.require_any_permission([perms.RECORDS_DELETE, perms.BILLING_COLLECT_PAYMENT])
    assert any_checker(_user(perms.ROLE_STAFF)).role == perms.ROLE_STAFF  # has the second

    all_checker = perms.require_all_permissions([perms.RECORDS_DELETE, perms.BILLING_COLLECT_PAYMENT])
    with pytest.raises(AppError):
        all_checker(_user(perms.ROLE_STAFF))  # missing RECORDS_DELETE


# ── assert_doctor_owns (RBAC-03 scope) ────────────────────────────────────────

def test_doctor_can_act_on_own_id():
    perms.assert_doctor_owns(_user(perms.ROLE_DOCTOR, doctor_id=7), 7)  # no raise


def test_doctor_cannot_act_on_other_id():
    with pytest.raises(AppError) as exc:
        perms.assert_doctor_owns(_user(perms.ROLE_DOCTOR, doctor_id=7), 9)
    assert exc.value.status_code == 403


def test_admin_is_not_doctor_scoped():
    perms.assert_doctor_owns(_user(perms.ROLE_ADMIN, doctor_id=None), 9)  # no raise


# ── require_super_owner (OWNER-01 boundary) ────────────────────────────────

def test_owner_passes_owner_guard():
    assert perms.require_super_owner(_user(perms.ROLE_SUPER_OWNER)).role == perms.ROLE_SUPER_OWNER


@pytest.mark.parametrize("role", [perms.ROLE_ADMIN, perms.ROLE_DOCTOR, perms.ROLE_STAFF])
def test_clinic_roles_denied_owner_guard(role):
    with pytest.raises(AppError) as exc:
        perms.require_super_owner(_user(role))
    assert exc.value.status_code == 403


def test_owner_has_no_clinic_permissions():
    # Boundary: owner cannot view patients / PHI even though they exist.
    assert not perms.has_permission(_user(perms.ROLE_SUPER_OWNER), perms.PATIENTS_VIEW)
    assert not perms.has_permission(_user(perms.ROLE_SUPER_OWNER), perms.PATIENTS_VIEW_PHI)
