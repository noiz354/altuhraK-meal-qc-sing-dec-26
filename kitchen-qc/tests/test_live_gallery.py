"""AT-07 Slice 3 (BE): galeri API + endpoint media (AC-16/AC-17)."""

import io
from datetime import datetime, timedelta, timezone

import psycopg
from fastapi.testclient import TestClient
from PIL import Image

from app import config, store
from app.api import create_app


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _now():
    return datetime.now(timezone.utc)


def _insert(conn, fid, days_ago, camera="cctv1"):
    ts = _now() - timedelta(days=days_ago)
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO live_frames(id, camera_id, batch_id, mode, rung, bytes, width, height, masked, captured_at, received_at, record_id) "
            "VALUES (%s,%s,NULL,'monitoring','L0b',100,10,10,0,%s,%s,NULL)",
            (fid, camera, ts, ts))
    conn.commit()


def _window(days=1):
    return (_now() - timedelta(days=days)).isoformat(), _now().isoformat()


def test_40_live_frames():
    """Test lama (TRACEABILITY F11): daftar frame 200 + items."""
    c = TestClient(create_app())
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
    try:
        _insert(conn, "g1", 0)
    finally:
        conn.close()
    r = c.get("/v1/qc/live/frames", headers=_c(c), params={"camera_id": "cctv1"})
    assert r.status_code == 200
    assert len(r.json()["items"]) >= 1


def test_live_range_too_wide_422():
    c = TestClient(create_app())
    t = _now()
    f = (t - timedelta(days=31)).isoformat()
    # tepat 31 hari -> 200
    r = c.get("/v1/qc/live/frames", headers=_c(c), params={"from": f, "to": t.isoformat()})
    assert r.status_code == 200, r.text
    # +1 detik -> 422
    t2 = (t + timedelta(seconds=1)).isoformat()
    r = c.get("/v1/qc/live/frames", headers=_c(c), params={"from": f, "to": t2})
    assert r.status_code == 422 and r.json()["detail"] == "range_too_wide"
    # from > to -> 422
    r = c.get("/v1/qc/live/frames", headers=_c(c), params={"from": t.isoformat(), "to": f})
    assert r.status_code == 422


def test_live_gallery_empty_is_not_error():
    c = TestClient(create_app())
    f, t = _window(3)
    r = c.get("/v1/qc/live/frames", headers=_c(c), params={"camera_id": "cctv-x", "from": f, "to": t})
    assert r.status_code == 200 and r.json()["items"] == []


def test_live_gallery_order_and_pagination():
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
    try:
        _insert(conn, "ord-1", 2)
        _insert(conn, "ord-2", 1)
        _insert(conn, "ord-3", 0)
    finally:
        conn.close()
    c = TestClient(create_app())
    f, t = _window(5)
    r = c.get("/v1/qc/live/frames", headers=_c(c),
              params={"camera_id": "cctv1", "from": f, "to": t, "limit": 2})
    assert r.status_code == 200
    j = r.json()
    assert [i["id"] for i in j["items"]] == ["ord-3", "ord-2"]
    assert j["next"] is not None
    r2 = c.get("/v1/qc/live/frames", headers=_c(c),
               params={"camera_id": "cctv1", "from": f, "to": t, "limit": 2, "cursor": j["next"]})
    j2 = r2.json()
    assert [i["id"] for i in j2["items"]] == ["ord-1"]
    assert j2["next"] is None
    for i in j["items"]:
        assert set(i.keys()) >= {"id", "camera_id", "mode", "rung", "bytes", "width", "height",
                                  "captured_at", "received_at", "record_id"}


def test_live_gallery_media_masked_and_authorized(tmp_path, monkeypatch):
    import app.live as _live

    monkeypatch.setenv("LIVE_MEDIA_DIR", str(tmp_path))
    c = TestClient(create_app())
    # simpan via monitoring (mask diterapkan sebelum simpan)
    monkeypatch.setattr(config, "QC_CAMERAS",
                        {"cctv1": {"url": "http://c", "mask": [[2, 2, 5, 5]]}})
    buf = io.BytesIO()
    Image.new("RGB", (32, 24), (200, 30, 30)).save(buf, format="JPEG")
    r = c.post("/v1/qc/photos", headers=_c(c),
               files={"file": ("f.jpg", buf.getvalue(), "image/jpeg")},
               data={"mode": "monitoring", "camera_id": "cctv1"})
    assert r.status_code == 200, r.text
    fid = r.json()["id"]
    # baca media: tanpa key -> 401, dengan key -> 200 jpeg, id asing -> 404
    r2 = c.get(f"/v1/qc/live/frames/{fid}.jpg")
    assert r2.status_code == 401
    r3 = c.get(f"/v1/qc/live/frames/{fid}.jpg", headers=_c(c))
    assert r3.status_code == 200 and r3.headers["content-type"] == "image/jpeg"
    assert _live.storage_path(fid)  # path stabil per tenant
    r4 = c.get("/v1/qc/live/frames/tidak-ada.jpg", headers=_c(c))
    assert r4.status_code == 404
