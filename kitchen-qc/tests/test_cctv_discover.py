"""Discovery kamera live: daftar + status + join tanpa ketik ID.

Pola wajib: seed dulu di dalam test (fixture truncate semua tabel tiap test).
"""
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import config
from app.api import create_app

ROOT = Path(__file__).resolve().parents[2]
API = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()
STORE = (ROOT / "kitchen-qc" / "app" / "store.py").read_text()
CCTV = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()


def _c():
    return TestClient(create_app())


def _h():
    return {"X-API-Key": config.QC_API_KEY}


needs_db = pytest.mark.skipif(not os.environ.get("DATABASE_URL"), reason="DATABASE_URL tidak ada")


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


@needs_db
def test_discover_ketemu_setelah_seed():
    """Seed kamera + frame dulu, baru discover (bukan andalkan data sesi)."""
    c = _c()
    assert c.post("/v1/cameras", headers=_h(), json={"id": "cctv", "zone": "dapur"}).status_code in (200, 201)
    foto = (ROOT / "kitchen-qc" / "tests" / "fixtures" / "real_kitchen.jpg").read_bytes()
    r = c.post("/v1/qc/photos", headers=_h(), files={"file": ("p.jpg", foto, "image/jpeg")},
               data={"mode": "monitoring", "camera_id": "cctv"})
    assert r.status_code == 200, r.text[:150]
    r = c.get("/v1/cameras/discover", headers=_h())
    assert r.status_code == 200, r.text[:150]
    ids = [it["id"] for it in r.json()["items"]]
    assert "cctv" in ids
    assert r.json()["live"] >= 1
