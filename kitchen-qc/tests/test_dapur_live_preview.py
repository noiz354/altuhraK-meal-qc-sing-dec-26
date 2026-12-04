"""Siaran live persisten: pindah tab tidak memutus stream."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = (ROOT / "frontend" / "dapur" / "src" / "App.tsx").read_text()
HOOK = (ROOT / "frontend" / "dapur" / "src" / "hooks" / "useLiveBroadcast.ts").read_text()
COMP = (ROOT / "frontend" / "dapur" / "src" / "components" / "LivePreviewDapur.tsx").read_text()


def test_hook_di_level_app():
    assert "useLiveBroadcast" in APP
    # hook dipasang sekali di App, bukan di dalam tab bersyarat
    assert "const live = useLiveBroadcast" in APP


def test_presenter_terima_broadcast():
    assert "broadcast" in COMP
    assert "getUserMedia" in HOOK
    assert "10000" in HOOK  # aman dari 429 (5 dtk)


def test_tab_kamera_tampilkan_status_siaran():
    assert "Siaran jalan" in APP
