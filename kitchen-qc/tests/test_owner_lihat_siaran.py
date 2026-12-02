"""Owner lihat siaran dapur: discover gabungan + HLS dari DB + galeri ikut.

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
CCTV = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()


def _c():
    return TestClient(create_app())


def _h():
    return {"X-API-Key": config.QC_API_KEY}


needs_db = pytest.mark.skipif(not os.environ.get("DATABASE_URL"), reason="DATABASE_URL tidak ada")


def test_discover_tanpa_n_plus_1():
    # 1 query gabungan LATERAL; pola lama N+1 (helper camera_live_status
    # dipanggil per kamera) dilarang. UNION di bawah adalah 1 statement
    # tunggal, bukan N+1.
    assert "LEFT JOIN LATERAL" in API
    assert "camera_live_status(" not in API


def test_owner_pakai_hls_dari_db_bukan_tebakan():
    assert "camHls" in CCTV
    assert "c.hls_url" in CCTV


def test_owner_bisa_kembali_dan_galeri_ikut():
    assert "Daftar kamera" in CCTV
    assert "15000" in CCTV  # refresh galeri tiap 15 dtk


@needs_db
def test_join_ketemu_hls_dan_publish_setelah_seed():
    """Seed kamera+frame, join via discover -> hls_url + /publish 200."""
    c = _c()
    assert c.post("/v1/cameras", headers=_h(), json={"id": "cctv", "zone": "dapur"}).status_code in (200, 201)
    foto = (ROOT / "kitchen-qc" / "tests" / "fixtures" / "real_kitchen.jpg").read_bytes()
    assert c.post("/v1/qc/photos", headers=_h(), files={"file": ("p.jpg", foto, "image/jpeg")},
                  data={"mode": "monitoring", "camera_id": "cctv"}).status_code == 200
    disc = c.get("/v1/cameras/discover", headers=_h()).json()
    cam = next(it for it in disc["items"] if it["id"] == "cctv")
    assert cam["hls_url"] and "/index.m3u8" in cam["hls_url"]
    r = c.get("/v1/cameras/cctv/publish", headers=_h())
    assert r.status_code == 200, r.text[:150]
    assert r.json()["whep_url"].endswith("/cctv/whep")
