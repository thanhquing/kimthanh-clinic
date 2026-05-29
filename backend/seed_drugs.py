"""Seed common Vietnamese OTC + prescription drugs for the consultation autocomplete.

Usage:
    python -m backend.seed_drugs

Idempotent: skips drugs whose ``name`` already exists.
"""
from __future__ import annotations

import logging
import sys
from typing import Iterable

from backend.core.database import SessionLocal
from backend.models.drug import Drug

logger = logging.getLogger(__name__)


# Common Vietnamese prescription / OTC drugs used in general practice.
# Defaults reflect the typical adult dose so a doctor can accept-and-edit instead of typing every field.
SEED_DRUGS: list[dict] = [
    {"name": "Paracetamol 500mg", "generic_name": "Paracetamol", "form": "tablet", "strength": "500mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "3 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Paracetamol 250mg", "generic_name": "Paracetamol", "form": "tablet", "strength": "250mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "3 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Ibuprofen 400mg", "generic_name": "Ibuprofen", "form": "tablet", "strength": "400mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "3 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Amoxicillin 500mg", "generic_name": "Amoxicillin", "form": "capsule", "strength": "500mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "3 lần/ngày", "default_duration": "7 ngày"},
    {"name": "Cefuroxime 500mg", "generic_name": "Cefuroxime", "form": "tablet", "strength": "500mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "2 lần/ngày", "default_duration": "7 ngày"},
    {"name": "Azithromycin 500mg", "generic_name": "Azithromycin", "form": "tablet", "strength": "500mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "3 ngày"},
    {"name": "Bromhexin 8mg", "generic_name": "Bromhexine", "form": "tablet", "strength": "8mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "2 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Ambroxol 30mg", "generic_name": "Ambroxol", "form": "tablet", "strength": "30mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "3 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Loratadin 10mg", "generic_name": "Loratadine", "form": "tablet", "strength": "10mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "7 ngày"},
    {"name": "Cetirizin 10mg", "generic_name": "Cetirizine", "form": "tablet", "strength": "10mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Omeprazol 20mg", "generic_name": "Omeprazole", "form": "capsule", "strength": "20mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "14 ngày"},
    {"name": "Esomeprazol 40mg", "generic_name": "Esomeprazole", "form": "tablet", "strength": "40mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "14 ngày"},
    {"name": "Metformin 500mg", "generic_name": "Metformin", "form": "tablet", "strength": "500mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "2 lần/ngày", "default_duration": "30 ngày"},
    {"name": "Amlodipin 5mg", "generic_name": "Amlodipine", "form": "tablet", "strength": "5mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "30 ngày"},
    {"name": "Losartan 50mg", "generic_name": "Losartan", "form": "tablet", "strength": "50mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "30 ngày"},
    {"name": "Aspirin 81mg", "generic_name": "Acetylsalicylic acid", "form": "tablet", "strength": "81mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "30 ngày"},
    {"name": "Vitamin C 500mg", "generic_name": "Ascorbic acid", "form": "tablet", "strength": "500mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "1 lần/ngày", "default_duration": "10 ngày"},
    {"name": "Berberin 50mg", "generic_name": "Berberine", "form": "tablet", "strength": "50mg",
     "unit": "viên", "default_dosage": "2 viên", "default_frequency": "3 lần/ngày", "default_duration": "5 ngày"},
    {"name": "Smecta 3g", "generic_name": "Diosmectite", "form": "powder", "strength": "3g",
     "unit": "gói", "default_dosage": "1 gói", "default_frequency": "3 lần/ngày", "default_duration": "3 ngày"},
    {"name": "Oresol", "generic_name": "ORS", "form": "powder", "strength": "27.9g",
     "unit": "gói", "default_dosage": "1 gói pha 1L nước", "default_frequency": "Uống thay nước", "default_duration": "Khi mất nước"},
    {"name": "Salbutamol 4mg", "generic_name": "Salbutamol", "form": "tablet", "strength": "4mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "3 lần/ngày", "default_duration": "Khi khó thở"},
    {"name": "Prednisolon 5mg", "generic_name": "Prednisolone", "form": "tablet", "strength": "5mg",
     "unit": "viên", "default_dosage": "1 viên", "default_frequency": "2 lần/ngày", "default_duration": "5 ngày"},
]


def seed_drugs(drugs: Iterable[dict] | None = None) -> int:
    """Insert drugs that don't already exist. Returns number of new rows inserted."""
    drugs = list(drugs) if drugs is not None else SEED_DRUGS
    db = SessionLocal()
    inserted = 0
    try:
        existing = {r[0] for r in db.query(Drug.name).all()}
        for d in drugs:
            if d["name"] in existing:
                continue
            db.add(Drug(**d))
            inserted += 1
        db.commit()
        return inserted
    finally:
        db.close()


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    n = seed_drugs()
    print(f"Đã seed {n} loại thuốc (đã bỏ qua các thuốc đã tồn tại).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
