"""Seed inventory data for TASK-UI-19.5.

Usage:
    docker exec kimthanh-clinic-backend-1 python -m backend.seed_inventory

Creates ~20 medication items (linked to existing ``drugs`` rows from
``seed_drugs.py`` when they exist), ~15 consumable items, 8 equipment assets,
and 2–3 batches per medication spanning expiry states so the UI shows the
full spectrum (fresh / expiring / expired) without manual setup.

Idempotent: skips items whose ``sku`` already exists.
"""
from __future__ import annotations

import logging
import sys
from datetime import date, timedelta
from typing import Iterable, Optional

from backend.core.database import SessionLocal
from backend.core.stock_service import receive_stock
from backend.models.drug import Drug
from backend.models.equipment import EquipmentAsset
from backend.models.inventory import InventoryBatch, InventoryItem

logger = logging.getLogger(__name__)


# ── Medications: link with drugs, will create 2–3 batches each ─────────────────

MEDICATION_SEEDS: list[dict] = [
    # (drug_name in seed_drugs, sku, unit, category, min_stock)
    {"drug_name": "Paracetamol 500mg", "sku": "MED-PARA-500", "unit": "viên", "category": "Giảm đau hạ sốt", "min_stock": 100, "sell_price": 1500},
    {"drug_name": "Paracetamol 250mg", "sku": "MED-PARA-250", "unit": "viên", "category": "Giảm đau hạ sốt", "min_stock": 50, "sell_price": 1000},
    {"drug_name": "Ibuprofen 400mg", "sku": "MED-IBU-400", "unit": "viên", "category": "Giảm đau hạ sốt", "min_stock": 50, "sell_price": 2500},
    {"drug_name": "Amoxicillin 500mg", "sku": "MED-AMOX-500", "unit": "viên", "category": "Kháng sinh", "min_stock": 50, "sell_price": 3500},
    {"drug_name": "Cefuroxime 500mg", "sku": "MED-CEF-500", "unit": "viên", "category": "Kháng sinh", "min_stock": 30, "sell_price": 8500},
    {"drug_name": "Azithromycin 500mg", "sku": "MED-AZI-500", "unit": "viên", "category": "Kháng sinh", "min_stock": 20, "sell_price": 12000},
    {"drug_name": "Bromhexin 8mg", "sku": "MED-BRO-8", "unit": "viên", "category": "Hô hấp", "min_stock": 30, "sell_price": 1200},
    {"drug_name": "Ambroxol 30mg", "sku": "MED-AMB-30", "unit": "viên", "category": "Hô hấp", "min_stock": 30, "sell_price": 1800},
    {"drug_name": "Loratadin 10mg", "sku": "MED-LOR-10", "unit": "viên", "category": "Kháng histamin", "min_stock": 30, "sell_price": 2000},
    {"drug_name": "Cetirizin 10mg", "sku": "MED-CET-10", "unit": "viên", "category": "Kháng histamin", "min_stock": 30, "sell_price": 1500},
    {"drug_name": "Omeprazol 20mg", "sku": "MED-OME-20", "unit": "viên", "category": "Tiêu hoá", "min_stock": 40, "sell_price": 3000},
    {"drug_name": "Esomeprazol 40mg", "sku": "MED-ESO-40", "unit": "viên", "category": "Tiêu hoá", "min_stock": 30, "sell_price": 5500},
    {"drug_name": "Metformin 500mg", "sku": "MED-MET-500", "unit": "viên", "category": "Đái tháo đường", "min_stock": 50, "sell_price": 1800},
    {"drug_name": "Amlodipin 5mg", "sku": "MED-AML-5", "unit": "viên", "category": "Tim mạch", "min_stock": 50, "sell_price": 2200},
    {"drug_name": "Losartan 50mg", "sku": "MED-LOS-50", "unit": "viên", "category": "Tim mạch", "min_stock": 50, "sell_price": 3500},
    {"drug_name": "Aspirin 81mg", "sku": "MED-ASP-81", "unit": "viên", "category": "Tim mạch", "min_stock": 50, "sell_price": 500},
    {"drug_name": "Vitamin C 500mg", "sku": "MED-VITC-500", "unit": "viên", "category": "Vitamin", "min_stock": 50, "sell_price": 800},
    {"drug_name": "Berberin 50mg", "sku": "MED-BER-50", "unit": "viên", "category": "Tiêu hoá", "min_stock": 30, "sell_price": 600},
    {"drug_name": "Smecta 3g", "sku": "MED-SME-3G", "unit": "gói", "category": "Tiêu hoá", "min_stock": 20, "sell_price": 4500},
    {"drug_name": "Oresol", "sku": "MED-ORS", "unit": "gói", "category": "Tiêu hoá", "min_stock": 30, "sell_price": 3000},
]


# ── Consumables: simple stock (no batches), trừ tay khi dùng ───────────────────

CONSUMABLE_SEEDS: list[dict] = [
    {"sku": "SUP-GAUZE-5X5", "name": "Bông gạc tiệt trùng 5x5cm", "unit": "gói", "category": "Băng gạc", "min_stock": 500, "cost_price": 1200, "track_batches": False},
    {"sku": "SUP-GAUZE-10X10", "name": "Bông gạc tiệt trùng 10x10cm", "unit": "gói", "category": "Băng gạc", "min_stock": 300, "cost_price": 2500, "track_batches": False},
    {"sku": "SUP-NEEDLE-21G", "name": "Kim tiêm 21G", "unit": "cái", "category": "Vật tư tiêm", "min_stock": 200, "cost_price": 500, "track_batches": False},
    {"sku": "SUP-NEEDLE-23G", "name": "Kim tiêm 23G", "unit": "cái", "category": "Vật tư tiêm", "min_stock": 200, "cost_price": 500, "track_batches": False},
    {"sku": "SUP-SYRINGE-5ML", "name": "Bơm tiêm 5ml", "unit": "cái", "category": "Vật tư tiêm", "min_stock": 200, "cost_price": 1500, "track_batches": False},
    {"sku": "SUP-SYRINGE-10ML", "name": "Bơm tiêm 10ml", "unit": "cái", "category": "Vật tư tiêm", "min_stock": 100, "cost_price": 2200, "track_batches": False},
    {"sku": "SUP-MASK", "name": "Khẩu trang y tế 3 lớp", "unit": "cái", "category": "Bảo hộ", "min_stock": 1000, "cost_price": 700, "track_batches": False},
    {"sku": "SUP-GLOVE-S", "name": "Găng tay nitrile size S", "unit": "đôi", "category": "Bảo hộ", "min_stock": 200, "cost_price": 1800, "track_batches": False},
    {"sku": "SUP-GLOVE-M", "name": "Găng tay nitrile size M", "unit": "đôi", "category": "Bảo hộ", "min_stock": 300, "cost_price": 1800, "track_batches": False},
    {"sku": "SUP-ALCOHOL-70", "name": "Cồn y tế 70°", "unit": "chai 500ml", "category": "Sát khuẩn", "min_stock": 30, "cost_price": 25000, "track_batches": False},
    {"sku": "SUP-BETADINE", "name": "Betadine 10%", "unit": "chai 90ml", "category": "Sát khuẩn", "min_stock": 20, "cost_price": 45000, "track_batches": False},
    {"sku": "SUP-TUBE-EDTA", "name": "Ống nghiệm EDTA tím", "unit": "ống", "category": "Xét nghiệm", "min_stock": 100, "cost_price": 1500, "track_batches": False},
    {"sku": "SUP-PLASTER", "name": "Băng dán y tế Urgo", "unit": "miếng", "category": "Băng gạc", "min_stock": 500, "cost_price": 800, "track_batches": False},
    {"sku": "SUP-TEST-COVID", "name": "Que test COVID-19 nhanh", "unit": "que", "category": "Xét nghiệm", "min_stock": 50, "cost_price": 45000, "track_batches": True},
    {"sku": "SUP-COTTON", "name": "Bông gòn y tế 50g", "unit": "gói", "category": "Băng gạc", "min_stock": 100, "cost_price": 12000, "track_batches": False},
]


# ── Equipment assets ───────────────────────────────────────────────────────────

EQUIPMENT_SEEDS: list[dict] = [
    {"name": "Máy đo huyết áp Omron HBP-1320", "category": "Đo lường", "serial_number": "OMR-HBP-001", "purchase_date": date(2024, 3, 15), "purchase_price": 2_800_000, "warranty_until": date(2026, 3, 15), "status": "active", "location": "Phòng 102"},
    {"name": "Máy đo SpO2 Beurer PO 30", "category": "Đo lường", "serial_number": "BEU-PO30-018", "purchase_date": date(2025, 6, 10), "purchase_price": 850_000, "warranty_until": date(2027, 6, 10), "status": "active", "location": "Phòng 104"},
    {"name": "Ống nghe Littmann Classic III", "category": "Khám bệnh", "serial_number": "LIT-C3-042", "purchase_date": date(2023, 11, 2), "purchase_price": 4_500_000, "warranty_until": date(2025, 11, 2), "status": "active", "location": "Phòng 102"},
    {"name": "Đèn khám LED Hanaulux", "category": "Khám bệnh", "serial_number": "HAN-LED-007", "purchase_date": date(2024, 1, 20), "purchase_price": 6_200_000, "warranty_until": date(2027, 1, 20), "status": "active", "location": "Phòng 103"},
    {"name": "Ghế khám điện Tech Co", "category": "Nội thất y tế", "serial_number": "TECH-CH-015", "purchase_date": date(2022, 5, 8), "purchase_price": 18_500_000, "warranty_until": date(2024, 5, 8), "status": "maintenance", "location": "Phòng 102"},
    {"name": "Máy đo đường huyết Accu-Chek Active", "category": "Xét nghiệm", "serial_number": "ACC-ACT-022", "purchase_date": date(2024, 8, 12), "purchase_price": 1_200_000, "warranty_until": date(2026, 8, 12), "status": "active", "location": "Quầy lễ tân"},
    {"name": "Máy phun khí dung Pari Boy SX", "category": "Hô hấp", "serial_number": "PAR-BSX-011", "purchase_date": date(2022, 1, 5), "purchase_price": 3_500_000, "warranty_until": date(2024, 1, 5), "status": "retired", "location": None, "note": "Báo hỏng 03/2026, đã thanh lý"},
    {"name": "Nồi hấp tiệt trùng Autoclave SciCan", "category": "Tiệt trùng", "serial_number": "SCI-AUTO-003", "purchase_date": date(2024, 9, 1), "purchase_price": 32_000_000, "warranty_until": date(2027, 9, 1), "status": "active", "location": "Phòng kỹ thuật"},
]


def seed_inventory() -> dict:
    """Insert items / batches / equipment. Returns counts inserted."""
    db = SessionLocal()
    created = {"items_medication": 0, "items_consumable": 0, "batches": 0, "equipment": 0}
    today = date.today()

    try:
        existing_skus = {row[0] for row in db.query(InventoryItem.sku).all()}
        drugs_by_name = {d.name: d for d in db.query(Drug).all()}

        # ── Medications + batches ──────────────────────────────────────────
        for spec in MEDICATION_SEEDS:
            sku = spec["sku"]
            if sku in existing_skus:
                continue

            drug = drugs_by_name.get(spec["drug_name"])
            item = InventoryItem(
                sku=sku,
                item_type="medication",
                name=spec["drug_name"],
                unit=spec["unit"],
                category=spec["category"],
                drug_id=drug.id if drug else None,
                min_stock=spec["min_stock"],
                track_batches=True,
                sell_price=spec["sell_price"],
                is_active=True,
            )
            db.add(item)
            db.flush()
            created["items_medication"] += 1

            # 2-3 batches per item with varied expiry to demo UI states.
            # Batch A: fresh (HSD +18 tháng)
            # Batch B: expiring soon (HSD +20 ngày — sẽ trigger amber alert)
            # Batch C (chỉ 1/3 số item): đã hết hạn (HSD -10 ngày — sẽ trigger writeoff flow)
            batch_specs = [
                {
                    "batch_no": f"L-{today.strftime('%y%m')}A",
                    "received_date": today - timedelta(days=30),
                    "expiry_date": today + timedelta(days=540),
                    "qty": 300,
                    "cost": float(spec["sell_price"]) * 0.55,
                },
                {
                    "batch_no": f"L-{today.strftime('%y%m')}B",
                    "received_date": today - timedelta(days=200),
                    "expiry_date": today + timedelta(days=20),
                    "qty": 80,
                    "cost": float(spec["sell_price"]) * 0.55,
                },
            ]
            # Add an expired batch to ~30% of medications so writeoff flow has data.
            if created["items_medication"] % 3 == 0:
                batch_specs.append({
                    "batch_no": f"L-{today.strftime('%y%m')}X",
                    "received_date": today - timedelta(days=400),
                    "expiry_date": today - timedelta(days=10),
                    "qty": 25,
                    "cost": float(spec["sell_price"]) * 0.55,
                })

            for bs in batch_specs:
                receive_stock(
                    db=db,
                    item_id=item.id,
                    batch_no=bs["batch_no"],
                    expiry_date=bs["expiry_date"],
                    received_date=bs["received_date"],
                    qty_received=bs["qty"],
                    cost_per_unit=bs["cost"],
                    supplier="Dược Hậu Giang",
                    note=None,
                    user_id=None,
                )
                created["batches"] += 1

        # ── Consumables ────────────────────────────────────────────────────
        for spec in CONSUMABLE_SEEDS:
            if spec["sku"] in existing_skus:
                continue
            item = InventoryItem(
                sku=spec["sku"],
                item_type="consumable",
                name=spec["name"],
                unit=spec["unit"],
                category=spec["category"],
                drug_id=None,
                min_stock=spec["min_stock"],
                track_batches=spec.get("track_batches", False),
                cost_price=spec["cost_price"],
                sell_price=None,
                is_active=True,
            )
            db.add(item)
            db.flush()
            created["items_consumable"] += 1

            # Seed initial stock: 2-3× min_stock so most are healthy; ~20%
            # below min so alerts tab has data.
            target_qty = int(spec["min_stock"] * 2.5)
            if created["items_consumable"] % 5 == 0:
                target_qty = max(int(spec["min_stock"] * 0.6), 1)

            if item.track_batches:
                # Test kit needs a batch with an expiry
                receive_stock(
                    db=db,
                    item_id=item.id,
                    batch_no=f"L-{today.strftime('%y%m')}",
                    expiry_date=today + timedelta(days=365),
                    received_date=today - timedelta(days=15),
                    qty_received=target_qty,
                    cost_per_unit=float(spec["cost_price"]),
                    supplier="NCC mặc định",
                    note=None,
                    user_id=None,
                )
                created["batches"] += 1
            else:
                # Simple-stock: just a receive movement, no batch row.
                receive_stock(
                    db=db,
                    item_id=item.id,
                    batch_no="—",
                    expiry_date=today + timedelta(days=365),
                    received_date=today - timedelta(days=15),
                    qty_received=target_qty,
                    cost_per_unit=float(spec["cost_price"]),
                    supplier="NCC mặc định",
                    note=None,
                    user_id=None,
                )

        # ── Equipment assets ───────────────────────────────────────────────
        existing_serials = {row[0] for row in db.query(EquipmentAsset.serial_number).all()}
        for spec in EQUIPMENT_SEEDS:
            if spec["serial_number"] and spec["serial_number"] in existing_serials:
                continue
            asset = EquipmentAsset(**spec)
            db.add(asset)
            created["equipment"] += 1

        db.commit()
        return created
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    counts = seed_inventory()
    print(
        f"Đã seed: {counts['items_medication']} thuốc + "
        f"{counts['items_consumable']} vật tư + "
        f"{counts['batches']} lô + "
        f"{counts['equipment']} thiết bị."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
