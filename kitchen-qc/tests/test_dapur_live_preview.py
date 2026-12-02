"""Live preview dapur: HP siaran frame monitoring, owner lihat via discover."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = (ROOT / "frontend" / "dapur" / "src" / "App.tsx").read_text()
COMP = (ROOT / "frontend" / "dapur" / "src" / "components" / "LivePreviewDapur.tsx").read_text()


def test_tab_live_punya_preview_dan_cctv():
    assert "LivePreviewDapur" in APP
    assert "DapurLiveCctv" in APP


def test_preview_kirim_monitoring_bukan_qc():
    assert '"monitoring"' in COMP
    assert "getUserMedia" in COMP
    assert "v1/qc/photos" in COMP
    # interval aman dari 429 backend (5 dtk)
    assert "10000" in COMP
