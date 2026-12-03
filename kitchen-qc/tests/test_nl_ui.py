"""Slice 3 AT-02: kartu NL tanpa SQL di DOM; Slice 2 sudah dicakup test_nl_sql."""
from pathlib import Path

APP = Path(__file__).resolve().parents[2] / "frontend" / "owner" / "src"
API_TS = (APP / "api.ts").read_text()
APP_TSX = (APP / "App.tsx").read_text()
NL_PANEL = (APP / "NlAskPanel.tsx").read_text()


def test_nl_ui_hides_sql():
    assert "askNl" in API_TS and "/v1/nl-to-sql" in API_TS
    # Kartu pindah ke NlAskPanel.tsx (rakitan shadcn + shared/ui); App.tsx hanya mount.
    # Kontrak DOM: aria-label="Tanya data sisa" (bukan data-testid — Card teruskan via props).
    assert "Tanya data sisa" in NL_PANEL and "NlAskPanel" in APP_TSX
    assert "SELECT" not in NL_PANEL and "SELECT" not in APP_TSX  # AC-5: tidak ada SQL di DOM kartu


def test_nl_ui_shows_evidence_and_kind():
    # Gap kontrak yang diperbaiki: evidence + jenis (jawaban|klarifikasi|ditolak|
    # tidak_ada_data) dirender apa adanya, bukan disamarkan satu kalimat.
    assert "evidence" in NL_PANEL and "baris_dipakai" in NL_PANEL
    for kind in ("jawaban", "klarifikasi", "ditolak", "tidak_ada_data"):
        assert kind in NL_PANEL, f"jenis {kind} tidak dirender"
    # Rentang dari/sampai diteruskan ke kontrak NlAsk (backend default hari ini bila kosong).
    assert "dari" in NL_PANEL and "sampai" in NL_PANEL


def test_nl_card_behind_flag():
    # Flag ON (2026-12-02): kartu selalu tampil; backend 404 hanya bila flag mati.
    # Kontrak lama (VITE_F07_NL_SQL gate) dihapus bersama gate-nya.
    assert "VITE_F07_NL_SQL" not in APP_TSX
    assert "NlAskPanel" in APP_TSX
