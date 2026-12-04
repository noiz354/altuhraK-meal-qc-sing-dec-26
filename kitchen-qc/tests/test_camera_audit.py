"""Audit endpoint kamera: auth + commit + audit trail (seed dulu)."""
import os

import pytest
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _c():
    return TestClient(create_app())


def _h():
    return {"X-API-Key": config.QC_API_KEY}


def _no():
    return {"X-Api-Key": "salah"}


needs_db = pytest.mark.skipif(not os.environ.get("DATABASE_URL"), reason="DATABASE_URL tidak ada")


@needs_db
def test_create_dan_alert_commit_dan_masuk_audit():
    """Seed kamera -> alert -> keduanya persist + jejak audit."""
    from app import store as _store
    c = _c()
    assert c.post("/v1/cameras", headers=_h(), json={"id": "cctv", "zone": "dapur"}).status_code in (200, 201)
    r = c.post("/v1/cameras/cctv/alert", headers=_h(),
               json={"zone": "dapur", "class_": "person", "confidence": 0.9})
    assert r.status_code == 201, r.text[:150]
    # persist: baca ulang lewat endpoint (bukan asumsi memori)
    alerts = c.get("/v1/cameras/cctv/alerts", headers=_h()).json()["alerts"]
    assert any(a.get("cameraId") == "cctv" for a in alerts)
    # audit: baca langsung tabel hash-chain (record_id = camera_id)
    app = c.app if hasattr(c, "app") else None
    conn = _store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT event FROM audit_logs WHERE record_id=%s ORDER BY seq", ("cctv",))
            events = [r[0] for r in cur.fetchall()]
    finally:
        try:
            conn.close()
        except Exception:
            pass
    assert any("camera_" in str(e) for e in events), events


@needs_db
def test_tanpa_key_ditolak():
    c = _c()
    assert c.get("/v1/cameras/discover", headers=_no()).status_code == 401
    assert c.get("/v1/cameras/cctv/publish", headers=_no()).status_code == 401
    assert c.post("/v1/cameras/cctv/alert", headers=_no(),
                  json={"zone": "d", "class_": "person", "confidence": 0.5}).status_code == 401
