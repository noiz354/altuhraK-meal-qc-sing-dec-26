"""Snapshot frame HP + tile tanpa HLS tebakan (owner lihat siaran HP)."""
import os

import pytest
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _c():
    return TestClient(create_app())


def _h():
    return {"X-API-Key": config.QC_API_KEY}


def _needs_db():
    return not os.environ.get("DATABASE_URL")


needs_db = pytest.mark.skipif(_needs_db(), reason="DATABASE_URL tidak ada")


@needs_db
def test_snapshot_dari_frame_hp_tanpa_qc_cameras():
    c = _c()
    c.post("/v1/cameras", headers=_h(), json={"id": "cctv", "zone": "dapur"})
    from pathlib import Path
    foto = (Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "real_kitchen.jpg").read_bytes()
    r = c.post("/v1/qc/photos", headers=_h(), files={"file": ("p.jpg", foto, "image/jpeg")},
               data={"mode": "monitoring", "camera_id": "cctv"})
    assert r.status_code == 200, r.text[:150]
    r = c.get("/v1/qc/live/cctv.jpg?w=640&q=70", headers=_h())
    assert r.status_code == 200, r.text[:150]
    assert r.headers.get("X-Frame-Source") == "live_frames"
    assert r.headers.get("content-type") == "image/jpeg"
