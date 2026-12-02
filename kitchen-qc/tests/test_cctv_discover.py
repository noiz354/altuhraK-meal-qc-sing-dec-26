"""Discovery kamera live: daftar + status + join tanpa ketik ID."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()
STORE = (ROOT / "kitchen-qc" / "app" / "store.py").read_text()
CCTV = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()


def test_discover_endpoint_registered():
    assert "/v1/cameras/discover" in API
    assert "def discover_cameras" in API
    assert "camera_live_status" in STORE
    assert "save_cctv_snapshot" in STORE


def test_owner_join_tanpa_ketik_id():
    assert "Muat kamera" in CCTV
    assert "joinCam" in CCTV
    assert '"cctv1"' not in CCTV  # tidak ada hardcode ID lagi
    assert "Tanpa ketik ID" in CCTV or "tanpa ketik ID" in CCTV
