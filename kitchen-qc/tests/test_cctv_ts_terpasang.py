"""6 modul TS cctv terpasang ke frontend yang tepat (bukan menganggur).

Target (kebutuhan proyek):
- owner/CctvPage: detector (normalize+dapurAlert) + camera (streamUrls/validasi).
- dapur/App tab video: processor digest + visualTasks label + mealWaste forecast ctx.
- dapur/DapurLiveCctv: database (alertPayload/dedupKey) + camera (validasi URL).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OWNER = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()
DAPUR = (ROOT / "frontend" / "dapur" / "src" / "App.tsx").read_text()
LIVE = (ROOT / "frontend" / "dapur" / "src" / "DapurLiveCctv.tsx").read_text()


def test_detector_terpasang_owner():
    assert "@shared/cctv/detector" in OWNER
    assert "normalizeDetection" in OWNER and "dapurAlert" in OWNER


def test_camera_terpasang_owner_dapur():
    assert "@shared/cctv/camera" in OWNER or "streamUrls" in OWNER
    assert "@shared/cctv/camera" in LIVE and "validCameraId" in LIVE


def test_processor_visualtasks_mealwaste_terpasang_dapur():
    assert "@shared/cctv/processor" in DAPUR and "digestLine" in DAPUR
    assert "@shared/cctv/visualTasks" in DAPUR and "plateClassOf" in DAPUR
    assert "@shared/cctv/mealWaste" in DAPUR and "ringkasForecast" in DAPUR


def test_database_terpasang_dapur_live():
    assert "@shared/cctv/database" in LIVE
    assert "alertPayload" in LIVE and "dedupKey" in LIVE
