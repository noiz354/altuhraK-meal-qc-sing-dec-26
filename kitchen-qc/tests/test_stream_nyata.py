"""Stream nyata: MJPEG baca frame + publish-info WHIP (tanpa proxy media)."""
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
def test_publish_info_bagi_url_tanpa_proxy_media():
    c = _c()
    r = c.get("/v1/cameras/cctv/publish", headers=_h())
    assert r.status_code == 200, r.text[:200]
    j = r.json()
    assert j["whip_url"].endswith("/cctv/whip")
    assert j["whep_url"].endswith("/cctv/whep")
    assert "mjpeg" in j["mjpeg_url"]


@needs_db
def test_mjpeg_nyata_baca_frame_bukan_placeholder():
    c = _c()
    c.post("/v1/cameras", headers=_h(), json={"id": "cctv", "zone": "dapur"})
    r = c.get("/v1/qc/live/cctv.mjpeg?rung=L4", headers=_h())
    assert r.status_code == 200, r.text[:200]
    assert r.headers.get("X-Stream") == "live_frames"
    assert r.content.startswith(b"--mealqc-frame")
    assert b"Content-Type: image/jpeg" in r.content[:200]
