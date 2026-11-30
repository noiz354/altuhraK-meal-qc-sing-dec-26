"""CCTV-04 (endpoint /v1/cameras) + CCTV-06 (alert gallery data).

Auth: X-Api-Key existing (JWT/RBAC penuh menunggu Track L). Fail-open:
endpoint tidak menimpa tabel qc_records/audit_logs.
"""

from fastapi.testclient import TestClient

from app.api import create_app
from app import config, store


def _client():
    return TestClient(create_app())


def _clear_cameras():
    """Bersihkan kameras dari pemanggilan lain agar dua test tidak saling mengganggu.
    Juga hapus semua hal yang menempel pada kamera (alerts, dedup_key)."""
    try:
        with store.connect() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM alerts")
                cur.execute("DELETE FROM cameras WHERE id IN (%s, %s)",
                            ("dapur-01-kamera-A", "dapur-01-kamera-B"))
            conn.commit()
    except Exception:
        pass


def _kc():
    from app import config
    return {"X-Api-Key": config.QC_API_KEY}


def _make_camera(client, cam_id="dapur-01-kamera-01"):
    return client.post("/v1/cameras", json={
        "id": cam_id,
        "dapur_id": "sppg-01",
        "name": "Kamera Dapur 01",
        "rtsp_url": "rtsp://mediamtx:8554/test",
        "hls_url": "http://localhost:8888/hls/test.m3u8",
        "zone": "zona-a",
    }, headers=_kc())


def test_cameras_auth_required():
    client = _client()
    assert client.get("/v1/cameras").status_code == 401
    assert client.get("/v1/cameras/alerts").status_code == 401


def test_cctv_cameras_create_and_list():
    client = _client()
    _clear_cameras()
    r = _make_camera(client, cam_id="dapur-01-kamera-A")
    assert r.status_code == 201, r.text
    cam = r.json()["camera"]
    assert cam["id"] == "dapur-01-kamera-A"
    assert cam["dapurId"] == "sppg-01"
    assert cam["runtimeState"] == "stopped"

    r2 = client.get("/v1/cameras", headers=_kc())
    assert r2.status_code == 200
    assert [c["id"] for c in r2.json()["cameras"]] == ["dapur-01-kamera-A"]

    r3 = client.get("/v1/cameras", params={"dapur_id": "sppg-01"}, headers=_kc())
    assert [c["id"] for c in r3.json()["cameras"]] == ["dapur-01-kamera-A"]
    r4 = client.get("/v1/cameras", params={"dapur_id": "sppg-99"}, headers=_kc())
    assert r4.json()["cameras"] == []


def test_cctv_alert_ingest_and_list():
    client = _client()
    _make_camera(client, cam_id="dapur-01-kamera-B")
    r = client.post("/v1/cameras/dapur-01-kamera-B/alert", json={
        "zone": "zona-a", "class": "person", "confidence": 0.93,
        "dedup_key": "dapur-01-kamera-B:zona-a:person:001",
    }, headers=_kc())
    assert r.status_code == 201, r.text

    # duplikat dedup_key -> tidak error, idempotent
    r_dup = client.post("/v1/cameras/dapur-01-kamera-B/alert", json={
        "zone": "zona-a", "class": "person", "confidence": 0.93,
        "dedup_key": "dapur-01-kamera-B:zona-a:person:001",
    }, headers=_kc())
    assert r_dup.status_code == 201

    r_list = client.get("/v1/cameras/alerts", headers=_kc())
    assert r_list.status_code == 200
    alerts = r_list.json()["alerts"]
    assert len(alerts) == 1
    assert alerts[0]["cameraId"] == "dapur-01-kamera-B"

    r_cam = client.get("/v1/cameras/dapur-01-kamera-B/alerts", headers=_kc())
    assert len(r_cam.json()["alerts"]) == 1

    r_404 = client.get("/v1/cameras/unknown-cam/alerts", headers=_kc())
    assert r_404.status_code == 404
