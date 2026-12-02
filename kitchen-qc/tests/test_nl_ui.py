"""Slice 3 AT-02: kartu NL tanpa SQL di DOM; Slice 2 sudah dicakup test_nl_sql."""
from pathlib import Path

APP = Path(__file__).resolve().parents[2] / "frontend" / "owner" / "src"
API_TS = (APP / "api.ts").read_text()
APP_TSX = (APP / "App.tsx").read_text()


def test_nl_ui_hides_sql():
    assert "askNl" in API_TS and "/v1/nl-to-sql" in API_TS
    assert "nl-card" in APP_TSX and "Tanya data sisa" in APP_TSX
    assert "SELECT" not in APP_TSX  # AC-5: tidak ada SQL di DOM kartu


def test_nl_card_behind_flag():
    # Flag ON (2026-12-02): kartu selalu tampil; backend 404 hanya bila flag mati.
    # Kontrak lama (VITE_F07_NL_SQL gate) dihapus bersama gate-nya.
    assert "VITE_F07_NL_SQL" not in APP_TSX
    assert "nl-card" in APP_TSX
