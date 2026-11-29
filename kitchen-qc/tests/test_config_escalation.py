"""X01 — konfigurasi eskalasi alert.

Angka diputuskan pemilik produk 2026-11-27. Test di sini menjaga dua hal yang
tidak boleh salah: nilai harus > 0, dan tenggat level-2 harus lebih longgar
dari level-1 (kalau tidak, eskalasi langsung basi saat dibuat).
"""

import subprocess
import sys

from app import config


def _import_with(env: dict) -> subprocess.CompletedProcess:
    """config.py membaca env sekali saat import — jadi harus proses baru."""
    # env sekali saat import; subprocess butuh DATABASE_URL & ENV valid (default LOCAL).
    base_env = {"DATABASE_URL": "postgresql://u:p@127.0.0.1:5432/none"}
    return subprocess.run(
        [sys.executable, "-c", "import sys; sys.path.insert(0,'kitchen-qc'); import app.config"],
        env={"PATH": "/usr/bin:/bin", **base_env, **env},
        capture_output=True,
        text=True,
        cwd=".",
    )


def test_defaults_match_product_decision():
    assert config.ESCALATION_CRITICAL_MIN == 5
    assert config.ESCALATION_DINAS_MIN == 10
    assert config.ESCALATION_WARN_MIN == 30


def test_auto_dinas_off_by_default():
    # False positive yang sampai ke pemerintah merusak hubungan; default aman.
    assert config.ESCALATION_AUTO_DINAS is False


def test_dinas_deadline_must_exceed_critical():
    r = _import_with({"ESCALATION_CRITICAL_MIN": "10", "ESCALATION_DINAS_MIN": "10"})
    assert r.returncode != 0
    assert "ESCALATION_DINAS_MIN" in r.stderr


def test_non_integer_minutes_rejected():
    r = _import_with({"ESCALATION_CRITICAL_MIN": "lima"})
    assert r.returncode != 0
    assert "bilangan bulat" in r.stderr


def test_zero_minutes_rejected():
    r = _import_with({"ESCALATION_WARN_MIN": "0"})
    assert r.returncode != 0
    assert "harus > 0" in r.stderr
