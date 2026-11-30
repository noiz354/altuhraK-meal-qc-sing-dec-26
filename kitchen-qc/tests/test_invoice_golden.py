"""Slice 1 AT-06 — aturan angka + golden set + evaluator silent error.

Tiru pola `adopt/dokudata/pipeline/validate/rules.py` dan
`tests/unit/test_validation.py` (dokudata) secara perilaku, bukan verbatim.
"""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from app.ml import invoice_rules as R

FIXTURES = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "invoice_golden"


# --- AC-2: parse rupiah/qty/selisih/mismatch ---

def test_invoice_parse_idr_amounts():
    assert R.parse_amount("12.500") == 12500
    assert R.parse_amount("Rp 12.500,00") == 12500
    assert R.parse_amount("Rp 12.500,50") is None  # pecahan selain ,00 -> null
    assert R.parse_amount("bukan angka") is None
    assert R.parse_amount(None) is None
    assert R.parse_qty("1,5") == 1.5
    assert R.parse_qty("1.500") is None  # ambigu -> null


def test_invoice_selisih_null_when_unreadable():
    rows = [
        {"total": 20000},
        {"total": None},  # tak terbaca
    ]
    h = R.hitung_invoice(rows, 30000)
    assert h["total_hitung"] is None
    assert h["selisih"] is None  # null != 0 (AC-2)
    assert h["mismatch"] is None
    # total tak diketahui -> selisih null
    rows2 = [{"total": 20000}]
    assert R.hitung_invoice(rows2, None)["selisih"] is None


def test_invoice_row_line_mismatch_flagged():
    assert R.mismatch_baris({"qty": 2, "harga_satuan": 10000, "total": 20000}) is False
    assert R.mismatch_baris({"qty": 2, "harga_satuan": 10000, "total": 20100}) is True  # di luar toleransi 1
    assert R.mismatch_baris({"qty": 2, "harga_satuan": 10000, "total": None}) is None


def test_invoice_total_mismatch_flagged():
    rows = [{"total": 90000}, {"total": 60000}]
    h = R.hitung_invoice(rows, 145000)
    assert h["selisih"] == -5000
    assert h["mismatch"] is True


# --- AC-3: evaluator exact-match + silent error ---

def _evaluate(expected_rows, total_tercetak, predicted):
    """exact-match per field + hitung silent error (angka salah tanpa needs_review)."""
    assert len(predicted) == len(expected_rows)
    silent = 0
    matched = 0
    for exp, pred in zip(expected_rows, predicted):
        ok = (pred.get("nama") == exp["nama"] and pred.get("qty") == exp["qty"]
              and pred.get("harga_satuan") == exp["harga_satuan"]
              and pred.get("total") == exp["total"])
        if ok:
            matched += 1
        else:
            if not pred.get("needs_review"):
                silent += 1
    h = R.hitung_invoice(predicted, total_tercetak)
    return {"matched": matched, "silent_error": silent, "hitung": h}


def test_invoice_eval_counts_silent_errors():
    expected = [
        {"nama": "Beras", "qty": 1, "harga_satuan": 12500, "total": 12500},
    ]
    # Salah berkonfidensi tinggi (tanpa needs_review) -> silent error >= 1
    pred_high = [{"nama": "Beras", "qty": 1, "harga_satuan": 12500, "total": 12500, "needs_review": False}]
    # nilai salah apa adanya: ini pred yang salah
    pred_high_wrong = [{"nama": "Beras", "qty": 1, "harga_satuan": 99999, "total": 99999, "needs_review": False}]
    r_high = _evaluate(expected, 12500, pred_high_wrong)
    assert r_high["silent_error"] >= 1

    # Salah berkonfidensi rendah (needs_review) -> silent error 0
    pred_low = [{"nama": "Beras", "qty": 1, "harga_satuan": 99999, "total": 99999, "needs_review": True}]
    r_low = _evaluate(expected, 12500, pred_low)
    assert r_low["silent_error"] == 0


# --- AC-1: golden set valid (dijalankan via skrip validasi) ---

def test_invoice_golden_set_valid():
    assert FIXTURES.exists(), "fixtures/invoice_golden belum ada"
    script = Path(__file__).resolve().parents[2] / "scripts" / "validate_invoice_golden.py"
    assert script.exists()
    proc = subprocess.run([sys.executable, str(script), "--dir", str(FIXTURES)],
                          capture_output=True, text=True)
    assert proc.returncode == 0, proc.stdout + proc.stderr


def test_invoice_golden_verifier_rejects_inconsistent():
    # Fixture sengaja inkonsisten: sum(rows) != total_tercetak tanpa selisih_sengaja
    script = Path(__file__).resolve().parents[2] / "scripts" / "validate_invoice_golden.py"
    assert script.exists()
    # tmp di luar FIXTURES agar tidak ikut divalidasi permanen
    import tempfile, shutil
    tmp_root = Path(tempfile.mkdtemp())
    # salin golden valid ke tmp, lalu tambahkan bad
    for f in FIXTURES.glob("*.json"):
        shutil.copy(f, tmp_root / f.name)
    bad = {
        "id": "bad_example",
        "photo": "bad_example.jpg",
        "expected_rows": [{"nama": "X", "qty": 1, "harga_satuan": 100, "total": 100}],
        "total_tercetak": 99999,
        "verifikator": ["a", "b"],
    }
    (tmp_root / "bad_example.json").write_text(json.dumps(bad), encoding="utf-8")
    proc = subprocess.run([sys.executable, str(script), "--dir", str(tmp_root)],
                          capture_output=True, text=True)
    assert proc.returncode != 0
    assert "bad_example" in (proc.stdout + proc.stderr)
    # bersihkan
    shutil.rmtree(tmp_root, ignore_errors=True)
