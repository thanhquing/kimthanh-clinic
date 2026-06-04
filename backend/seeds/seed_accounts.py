"""Seed 4 demo accounts — one per distinct role (RBAC / OWNER-01 testing).

Idempotent: re-running upserts by username (resets password + role + active),
so it is safe to run repeatedly. The `doctor` account is linked to a Doctor
profile (created if none exists) so the consultation flow works.

Run inside the dev backend container:

    docker compose -f docker-compose.dev.yml exec backend python -m backend.seeds.seed_accounts

Accounts (all share the same password for convenience):

    admin   / Kimthanh@123   role=admin
    doctor  / Kimthanh@123   role=doctor          (linked to a Doctor profile)
    staff   / Kimthanh@123   role=staff
    owner   / Kimthanh@123   role=super_owner

NOTE on dev login: in DEV_MODE+DEBUG, the usernames admin/doctor/staff with the
*dev* passwords (admin123/doctor123/staff123) resolve to user_id=1 (admin) via a
shortcut. To exercise the REAL per-role accounts, log in with the seed password
`Kimthanh@123` (not the dev passwords) so auth resolves the actual DB user.
"""

import sys
import os

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from sqlalchemy.orm import Session

from backend.core.database import SessionLocal
from backend.core.security import get_password_hash
from backend.models.user import User
from backend.models.doctor import Doctor

SEED_PASSWORD = "Kimthanh@123"

ACCOUNTS = [
    {"username": "admin", "email": "admin@kimthanh.vn", "role": "admin"},
    {"username": "doctor", "email": "doctor@kimthanh.vn", "role": "doctor"},
    {"username": "staff", "email": "staff@kimthanh.vn", "role": "staff"},
    {"username": "owner", "email": "owner@kimthanh.vn", "role": "super_owner"},
]


def _ensure_doctor_profile(db: Session) -> Doctor:
    """Return an active Doctor profile, creating a default one if none exists."""
    doctor = db.query(Doctor).filter(Doctor.is_active == True).order_by(Doctor.id).first()
    if doctor:
        return doctor
    doctor = Doctor(
        doctor_id="DOC-SEED1",
        first_name="Nguyễn Văn",
        last_name="Bác Sĩ",
        specialization="Nội tổng hợp",
        qualification="Bác sĩ CKI",
        license_number="CCHN-SEED-0001",
        phone="0900000001",
        email="doctor.profile@kimthanh.vn",
        consultation_fee=150000.0,
        is_active=True,
    )
    db.add(doctor)
    db.flush()  # assign id without committing yet
    return doctor


def seed_accounts() -> None:
    db = SessionLocal()
    try:
        print("🌱 Seeding 4 role accounts (password = '%s')..." % SEED_PASSWORD)
        hashed = get_password_hash(SEED_PASSWORD)
        doctor_profile = _ensure_doctor_profile(db)

        for acc in ACCOUNTS:
            user = db.query(User).filter(User.username == acc["username"]).first()
            if user:
                # Upsert: normalize role/email, reset password + unlock.
                user.email = acc["email"]
                user.role = acc["role"]
                user.hashed_password = hashed
                user.is_active = True
                user.failed_login_attempts = 0
                user.locked_until = None
                action = "updated"
            else:
                user = User(
                    username=acc["username"],
                    email=acc["email"],
                    role=acc["role"],
                    hashed_password=hashed,
                    is_active=True,
                )
                db.add(user)
                action = "created"

            # Link the doctor account to a real Doctor profile (consultation flow).
            if acc["role"] == "doctor":
                user.doctor_id = doctor_profile.id
            else:
                user.doctor_id = None

            db.flush()
            print(f"  ✓ {action}: {acc['username']:8s} role={acc['role']}")

        db.commit()
        print("✅ Done. Login with username + '%s'." % SEED_PASSWORD)
        print("   (Use this password, not the dev admin123/doctor123/staff123, to get the real per-role user.)")
    except Exception as exc:  # pragma: no cover - dev script
        db.rollback()
        print(f"❌ Seed failed: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_accounts()
