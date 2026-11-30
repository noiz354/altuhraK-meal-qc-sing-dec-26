"""AT-11 AC-24: evaluator seed (subprocess, stub-only)."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EVAL = ROOT / "scripts/eval_evidence_cards.py"


def _run():
    return subprocess.run([sys.executable, str(EVAL), "--stub", "--check"],
                          capture_output=True, text=True)


def test_refpack_eval_counts_silent_errors():
    r = _run()
    assert r.returncode == 0, r.stdout + r.stderr
    rep = json.loads(r.stdout)
    assert rep["sintetis_dihitung_sebagai_nyata"] == 0
    assert rep["kartu_confidence_tinggi_tanpa_bukti_tak_berlabel"] == 0
    assert rep["estimasi_gizi_tanpa_label_estimasi"] == 0


def test_refpack_eval_gate_exit_code():
    r = _run()
    assert r.returncode in (0, 1)  # exit != 0 bila gate gagal; di seed harus 0
    assert r.returncode == 0


def test_refpack_eval_uses_stub_only():
    r = _run()
    assert "--stub" in str(EVAL.read_text())
    assert "galat_estimasi_gizi" in r.stdout and "galat_kuartil" in r.stdout
