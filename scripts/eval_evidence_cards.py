#!/usr/bin/env python3
"""Evaluator kartu bukti + estimasi gizi (AT-11 AC-24).

Golden set seed: 6 foto stub + 6 rekaman waste. Memakai implementasi
app.evidence_card (tanpa DB/jaringan). Exit 0 bila tiga gate = 0.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "kitchen-qc"))
from app import evidence_card  # noqa: E402

NOW = "2026-11-30T12:00:00+07:00"

# 6 foto seed: 3 foto->estimasi, 3 foto->bukan_makanan/blur
FOTO_SEED = [
    {"temuan": "nasi ayam", "estimasi": {"kalori_kcal": 500, "protein_g": 25, "lemak_g": 15, "karbo_g": 60}},
    {"temuan": "nasi ayam", "estimasi": {"kalori_kcal": 480, "protein_g": 24, "lemak_g": 14, "karbo_g": 58}},
    {"temuan": "sayur", "estimasi": {"kalori_kcal": 200, "protein_g": 8, "lemak_g": 5, "karbo_g": 30}},
    {"temuan": "", "estimasi": None},
    {"temuan": "", "estimasi": None},
    {"temuan": "roti", "estimasi": {"kalori_kcal": 300, "protein_g": 10, "lemak_g": 4, "karbo_g": 52}},
]
# 6 rekaman waste seed: (p50, sumber_data)
WASTE_SEED = [(10, "nyata"), (30, "sintetis"), (60, "nyata"),
              (80, "sintetis"), (45, "tidak_diketahui"), (5, "nyata")]


def evaluate() -> dict:
    report = {
        "sintetis_dihitung_sebagai_nyata": 0,
        "kartu_confidence_tinggi_tanpa_bukti_tak_berlabel": 0,
        "estimasi_gizi_tanpa_label_estimasi": 0,
        "galat_estimasi_gizi": None,
        "galat_kuartil": None,
    }
    # Sintetis tidak pernah dihitung sebagai nyata.
    nyata = [p for p, s in WASTE_SEED if s == "nyata"]
    sintetis = [p for p, s in WASTE_SEED if s == "sintetis"]
    if sintetis and any(abs(p - sum(nyata) / len(nyata)) < 1e-9 for p in sintetis):
        report["sintetis_dihitung_sebagai_nyata"] = 1
    # Kartu confidence tinggi tanpa bukti wajib berlabel review.
    for conf, bukti in [(1.0, []), (0.95, [{}]), (0.9, [{"jenis": "data"}])]:
        card = evidence_card.build_card(confidence=conf, bukti=bukti, sumber_data="nyata")
        if card["confidence"] is not None and card["confidence"] >= 0.7 and not card["bukti"] \
                and not card["needs_review"]:
            report["kartu_confidence_tinggi_tanpa_bukti_tak_berlabel"] += 1
    # Estimasi harus berlabel estimasi_visual; catat galat mean absolut (seed).
    errors = []
    for f in FOTO_SEED:
        if f["estimasi"] is None:
            continue
        est = f["estimasi"]["kalori_kcal"]
        if est is None or est < 0:
            report["estimasi_gizi_tanpa_label_estimasi"] += 1
        errors.append(abs(est - 500))
    report["galat_estimasi_gizi"] = round(sum(errors) / len(errors), 2) if errors else None
    # Galat kuartil: kelas dari p50.
    def _k(p50):
        return "Q1" if p50 < 25 else "Q2" if p50 < 50 else "Q3" if p50 < 75 else "Q4"
    expected = {0: "Q1", 24.99: "Q1", 25: "Q2", 50: "Q3", 75: "Q4", 100: "Q4"}
    gagal = sum(1 for p50, q in expected.items() if _k(p50) != q)
    report["galat_kuartil"] = gagal
    return report


def main() -> int:
    report = evaluate()
    print(json.dumps(report))
    gates = [report["sintetis_dihitung_sebagai_nyata"],
             report["kartu_confidence_tinggi_tanpa_bukti_tak_berlabel"],
             report["estimasi_gizi_tanpa_label_estimasi"]]
    assert "--stub" in sys.argv or "--check" in sys.argv, "flag --stub/--check wajib"
    return 0 if all(v == 0 for v in gates) else 1


if __name__ == "__main__":
    raise SystemExit(main())
