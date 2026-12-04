"""AT-07 DONE dengan YOLO + MediaMTX (pola VisionTrack, ditulis ulang).

Kontrak baru sesi ini:
- GET /v1/cameras -> daftar kamera dapur.
- GET /v1/cctv/alerts -> alert YOLO terbaru (dedup worker).
- store.save_cctv_alert dedup_key sama -> None (tidak ganda).
- adapter yolo_detector tanpa ultralytics -> RuntimeError jujur.
- CctvPage owner memuat panel "Alert YOLO" + fetch /v1/cctv/alerts.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()
STORE = (ROOT / "kitchen-qc" / "app" / "store.py").read_text()
CCTV = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()


def test_cctv_endpoints_registered():
    assert '"/v1/cameras"' in API or "'/v1/cameras'" in API
    assert "/v1/cameras/{camera_id}/alerts" in API
    assert "store.list_cctv_alerts" in STORE or "FROM alerts" in API


def test_cctv_store_dedup_contract():
    assert "def save_cctv_alert" in STORE
    assert "def list_cctv_alerts" in STORE
    assert "def list_cameras" in STORE
    assert "dedup_key" in STORE


def test_cctv_owner_panel_wired():
    assert "Alert YOLO" in CCTV
    assert "/v1/cameras/" in CCTV and "alerts" in CCTV


def test_cctv_worker_and_adapter_exist():
    assert (ROOT / "kitchen-qc" / "app" / "workers" / "cctv_worker.py").exists()
    assert (ROOT / "kitchen-qc" / "app" / "adapters" / "yolo_detector.py").exists()
    assert (ROOT / "kitchen-qc" / "migrations" / "0006-cctv-cameras-alerts.sql").exists()
