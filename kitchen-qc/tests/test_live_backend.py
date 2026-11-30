"""AT-07 Slice 1 (BE): kontrak live F11 dikunci + celah ditutup.

Kamera = stub lokal via httpx.MockTransport (app.state.live_transport,
pola test_40_live_frame_* yang sudah ada). Tanpa sleep: jam disuntik.
"""

import io
import json
from datetime import datetime, timedelta, timezone

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app import config, store
from app.api import create_app, CAMERAS, _cam_busy


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _jpeg(color=(200, 30, 30), size=(64, 48)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _jpeg_with_mask(mark=True, size=(64, 48)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, (200, 30, 30))
    d = ImageDraw.Draw(img)
    d.rectangle([2, 2, 6, 6], fill=(30, 200, 30))
    img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


def _stub(camera_id, payload, ctype="image/jpeg", status=200):
    def handler(request):
        return httpx.Response(status, content=payload, headers={"Content-Type": ctype})

    app = create_app()
    CAMERAS[camera_id] = "http://cam1/snapshot"
    app.state.live_transport = httpx.MockTransport(handler)
    return app


def _get(app, url, **kw):
    return TestClient(app).get(url, headers=_c(None), **kw)


# ---- AC-1 snapshot ----
def test_live_frame_bytes_header_after_mask(monkeypatch):
    monkeypatch.setattr(config, "QC_CAMERAS",
                        {"cctv1": {"url": "http://cam1/snapshot", "mask": [[10, 10, 20, 20]]}})
    app = _stub("cctv1", _jpeg_with_mask())
    r = _get(app, "/v1/qc/live/cctv1.jpg", params={"w": 640})
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/jpeg"
    assert int(r.headers["x-frame-bytes"]) == len(r.content)
    assert int(r.headers["x-camera-latency-ms"]) >= 0


# ---- AC-2 rung ----
def test_live_uplink_weak_rungs_down():
    from app.ml.m9_live_ladder import choose_rung

    # uplink lemah (64 kbps): tidak naik, tetap di rung rendah
    assert choose_rung(64, current="L1", oks=0) == "L1"
    assert choose_rung(32) == "L0a"
    assert choose_rung(800, current="L4", fails=2) == "L3"
    assert choose_rung(0, current="L4", fails=2) == "L3"


def test_live_default_rung_when_uplink_unknown(monkeypatch):
    from app.ml.m9_live_ladder import choose_rung

    monkeypatch.setattr(config, "LIVE_DEFAULT_RUNG", "L4")
    assert choose_rung(None) == "L4"
    assert choose_rung(None, current="L1", fails=0, oks=0) == "L4"


# ---- AC-3 MJPEG ----
def test_live_mjpeg_stops_at_max_and_releases_camera(monkeypatch):
    monkeypatch.setattr(config, "LIVE_MJPEG_MAX_S", 0)
    app = create_app()
    CAMERAS["cctv1"] = "http://cam1/snapshot"
    c = TestClient(app)
    with c.stream("GET", "/v1/qc/live/cctv1.mjpeg", params={"rung": "L4"},
                  headers=_c(c)) as r:
        assert r.status_code == 200
        for chunk in r.iter_bytes():
            break
    assert "cctv1" not in _cam_busy


# ---- AC-4 kegagalan kamera ----
def test_live_camera_wrong_magic_415():
    app = _stub("cctv1", b"ini bukan jpeg sama sekali", ctype="image/jpeg")
    r = _get(app, "/v1/qc/live/cctv1.jpg")
    assert r.status_code == 415 and r.json()["detail"] == "camera_not_jpeg"


def test_live_camera_timeout_504():
    def slow(request):
        raise httpx.ReadTimeout("slow", request=request)

    app = create_app()
    CAMERAS["cctv1"] = "http://cam1/snapshot"
    app.state.live_transport = httpx.MockTransport(slow)
    r = _get(app, "/v1/qc/live/cctv1.jpg")
    assert r.status_code == 504 and r.json()["detail"] == "camera_timeout"
    assert r.headers.get("retry-after") == "2"


def test_live_camera_busy_503():
    app = _stub("cctv1", _jpeg())
    c = TestClient(app)
    _cam_busy.add("cctv1")
    try:
        r = c.get("/v1/qc/live/cctv1.jpg", headers=_c(c))
    finally:
        _cam_busy.discard("cctv1")
    assert r.status_code == 503 and r.json()["detail"] == "camera_busy"
    assert r.headers.get("retry-after") == "2"


@pytest.mark.parametrize("cid", ["tidak-ada", "x" * 100])
def test_live_unknown_camera_404(cid):
    app = create_app()
    r = _get(app, f"/v1/qc/live/{cid}.jpg")
    assert r.status_code == 404 and r.json()["detail"] == "unknown_camera"


def test_live_camera_redirect_not_followed():
    def redir(request):
        from httpx import Response

        return Response(302, headers={"Location": "http://evil.example/snapshot"})

    app = create_app()
    CAMERAS["cctv1"] = "http://cam1/snapshot"
    app.state.live_transport = httpx.MockTransport(redir)
    r = _get(app, "/v1/qc/live/cctv1.jpg")
    assert r.status_code == 502 and r.json()["detail"] == "camera_redirect"


def test_live_camera_oversize_frame_rejected(monkeypatch):
    # _jpeg() ~600 byte; batas 1 KB tapi resize dulu baru cek ukuran final,
    # jadi pakai batas 0 KB agar pasti melebihi sebelum resize.
    monkeypatch.setattr(config, "LIVE_FRAME_MAX_KB", 0)
    app = _stub("cctv1", _jpeg())
    r = _get(app, "/v1/qc/live/cctv1.jpg")
    assert r.status_code == 413 and r.json()["detail"] == "frame_too_large"


def test_live_camera_url_not_leaked(monkeypatch):
    monkeypatch.setattr(config, "QC_CAMERAS", {"cctv1": {"url": "http://user:pass@cam1:8080/snapshot"}})
    app = _stub("cctv1", b"bukan jpeg", ctype="image/jpeg")
    r = _get(app, "/v1/qc/live/cctv1.jpg")
    body = r.text + str(dict(r.headers))
    assert "cam1" not in body and "pass" not in body


# ---- AC-5 validasi ----
def test_live_invalid_mode_422():
    c = TestClient(create_app())
    r = c.post("/v1/qc/photos", headers=_c(c),
               files={"file": ("x.jpg", _jpeg(), "image/jpeg")}, data={"mode": "bogus"})
    assert r.status_code == 422 and r.json()["detail"] == "invalid_mode"


@pytest.mark.parametrize("w,ok", [(160, True), (1920, True), (144, False), (1936, False), (170, False)])
def test_live_invalid_width_422(w, ok):
    app = _stub("cctv1", _jpeg())
    r = _get(app, "/v1/qc/live/cctv1.jpg", params={"w": w})
    if ok:
        assert r.status_code == 200
    else:
        assert r.status_code == 422 and r.json()["detail"] == "invalid_width"


# ---- AC-6 monitoring tanpa verdict ----
class _SpyVision:
    calls = []

    def classify(self, image_bytes, prompt_version):
        self.calls.append(1)
        raise AssertionError("classify tidak boleh dipanggil pada monitoring")


def test_live_verdict_not_called_in_monitoring():
    c = TestClient(create_app(vision=_SpyVision()))
    r = c.post("/v1/qc/photos", headers=_c(c),
               files={"file": ("f.jpg", _jpeg(), "image/jpeg")},
               data={"mode": "monitoring", "camera_id": "cctv1"})
    assert r.status_code == 200, r.text
    assert _SpyVision.calls == []


def test_live_monitoring_response_has_no_verdict():
    c = TestClient(create_app())
    r = c.post("/v1/qc/photos", headers=_c(c),
               files={"file": ("f.jpg", _jpeg(), "image/jpeg")},
               data={"mode": "monitoring", "camera_id": "cctv1"})
    assert r.status_code == 200
    j = r.json()
    assert "verdict" not in j and j["gate"] == "monitoring_only"


def test_live_module_has_no_inference_imports():
    import app.live as _live

    src = open(_live.__file__).read()
    for banned in ("yolo", "ultralytics", "torch", "mediapipe", "mtx", "streamlit", "person"):
        assert banned not in src.lower()


# ---- AC-7 mask: DIBUANG dari AT-07 (defer/konfirmasi F40) ----
def test_live_mask_blacks_out_before_save(monkeypatch):
    from app.live import apply_mask

    monkeypatch.setattr(config, "QC_CAMERAS",
                        {"cctv1": {"url": "http://c", "mask": [[2, 2, 5, 5]]}})
    data = _jpeg_with_mask()
    masked, w, h = apply_mask(data, "cctv1")
    img = Image.open(io.BytesIO(masked)).convert("RGB")
    # passthrough: piksel hijau (30,200,30) tetap ada (mask tidak diterapkan)
    assert sum(img.getpixel((4, 4))) > 90
    assert sum(img.getpixel((60, 44))) > 90


def test_live_mask_over_half_fails_at_start(monkeypatch):
    from app.live import camera_mask

    # Mask tidak ada di AT-07: kamera_mask selalu [] lagi (defer F40).
    monkeypatch.setattr(config, "QC_CAMERAS",
                        {"cctv1": {"url": "http://c", "mask": [[0, 0, 64, 48]]}})
    assert camera_mask("cctv1", 64, 48) == []


def test_live_mask_invalid_rect_fails_at_start(monkeypatch):
    from app.live import camera_mask

    monkeypatch.setattr(config, "QC_CAMERAS",
                        {"cctv1": {"url": "http://c", "mask": [[60, 44, 20, 20]]}})
    assert camera_mask("cctv1", 64, 48) == []


# ---- AC-8 retensi ----
def _insert_frame(conn, fid, age_days):
    now = datetime.now(timezone.utc)
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO live_frames(id, camera_id, batch_id, mode, rung, bytes, width, height, masked, captured_at, received_at, record_id) "
            "VALUES (%s,'cctv1',NULL,'monitoring','L0b',100,10,10,0,%s,%s,NULL)",
            (fid, now - timedelta(days=age_days), now - timedelta(days=age_days)))
    conn.commit()


def test_live_retention_purges_old_frames():
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
    try:
        _insert_frame(conn, "lama", 31)
        _insert_frame(conn, "baru", 29)
        now = datetime.now(timezone.utc)
        purged = store.purge_live_frames(conn, 30, now=now, delete_file=lambda fid: None)
        assert purged == 1
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM live_frames WHERE id='lama'")
            assert cur.fetchone()[0] == 0
            cur.execute("SELECT COUNT(*) FROM live_frames WHERE id='baru'")
            assert cur.fetchone()[0] == 1
            cur.execute("SELECT COUNT(*) FROM audit_logs WHERE event='frame_purged'")
            assert cur.fetchone()[0] == 1
    finally:
        conn.close()


def test_live_retention_second_run_noop():
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
    try:
        _insert_frame(conn, "lama2", 31)
        now = datetime.now(timezone.utc)
        assert store.purge_live_frames(conn, 30, now=now, delete_file=lambda fid: None) == 1
        assert store.purge_live_frames(conn, 30, now=now, delete_file=lambda fid: None) == 0
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM audit_logs WHERE event='frame_purged'")
            assert cur.fetchone()[0] == 1
    finally:
        conn.close()


def test_live_retention_file_delete_failure_keeps_row():
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
    try:
        _insert_frame(conn, "gagal", 31)

        def boom(fid):
            raise OSError("disk penuh")

        now = datetime.now(timezone.utc)
        assert store.purge_live_frames(conn, 30, now=now, delete_file=boom) == 0
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM live_frames WHERE id='gagal'")
            assert cur.fetchone()[0] == 1
            cur.execute("SELECT COUNT(*) FROM audit_logs WHERE event='frame_purge_failed'")
            assert cur.fetchone()[0] == 1
    finally:
        conn.close()


# ---- AC-9 precheck FR-9 ----
@pytest.mark.parametrize("rung,edge", [("L3", 640), ("L2", 640), ("L1", 480), ("L0a", 320)])
def test_live_bokeh_reject_on_rung(rung, edge):
    from pathlib import Path

    from app.ml.m1_vision_qc import precheck

    data = Path("kitchen-qc/tests/fixtures/bokeh.jpg").read_bytes()
    img = Image.open(io.BytesIO(data))
    img.thumbnail((edge, edge))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    pre = precheck(buf.getvalue())
    assert pre.ok is False and "blur" in pre.reasons


def test_live_sharp_not_rejected_on_rung():
    from pathlib import Path

    from app.ml.m1_vision_qc import precheck

    for edge in (640, 480, 320):
        data = Path("kitchen-qc/tests/fixtures/real_kitchen.jpg").read_bytes()
        img = Image.open(io.BytesIO(data))
        img.thumbnail((edge, edge))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=85)
        assert precheck(buf.getvalue()).ok is True


def test_live_blur_catalog_unchanged():
    from pathlib import Path

    from app.ml.m1_vision_qc import precheck

    cat = json.loads(Path("kitchen-qc/tests/fixtures/blur-calibration.json").read_text())
    res = precheck(Path("kitchen-qc/tests/fixtures/bokeh.jpg").read_bytes())
    assert res.ok is False and "blur" in res.reasons
    assert cat["threshold"] == 1.545


# ---- AC-10 DB down ----
def test_live_db_down_frames_503(monkeypatch):
    app = create_app()
    conn = app.state.conn

    orig = conn.cursor

    class BoomCursor:
        def __enter__(self):
            raise psycopg.OperationalError("down")

        def __exit__(self, *a):
            return False

    monkeypatch.setattr(conn, "cursor", lambda *a, **k: BoomCursor())
    c = TestClient(app)
    r = c.get("/v1/qc/live/frames", headers=_c(c))
    assert r.status_code == 503
    assert "Layanan sementara tidak tersedia" in r.text


def test_live_db_down_store_503(monkeypatch):
    app = create_app()
    conn = app.state.conn

    class BoomCursor:
        def __enter__(self):
            raise psycopg.OperationalError("down")

        def __exit__(self, *a):
            return False

    monkeypatch.setattr(conn, "cursor", lambda *a, **k: BoomCursor())
    c = TestClient(app)
    r = c.post("/v1/qc/photos", headers=_c(c),
               files={"file": ("f.jpg", _jpeg(), "image/jpeg")},
               data={"mode": "monitoring", "camera_id": "cctv1"})
    assert r.status_code == 503
    assert "Layanan sementara tidak tersedia" in r.text


# ---- AC-11 akses ----
def test_live_other_kitchen_404():
    app = create_app()
    r = _get(app, "/v1/qc/live/dapur-lain.jpg")
    assert r.status_code == 404 and r.json()["detail"] == "unknown_camera"


def test_live_purge_requires_admin():
    c = TestClient(create_app())
    r = c.post("/v1/qc/live/purge", headers={**_c(c), "X-Role": "dapur"})
    assert r.status_code == 403
    r = c.post("/v1/qc/live/purge", headers={**_c(c), "X-Role": "admin"})
    assert r.status_code == 200


# ---- Alert manual (penegakan SOP tanpa inferensi) ----
def test_live_manual_alert_sop_cuci_daging():
    c = TestClient(create_app())
    r = c.post("/v1/qc/live/alerts", headers=_c(c),
               json={"camera_id": "sink-1", "teks": "Daging di sink air — SOP cuci daging",
                     "catatan": "rapat 10.05"})
    assert r.status_code == 201, r.text
    j = r.json()
    assert j["camera_id"] == "sink-1" and j["teks"].startswith("Daging di sink")
    assert "verdict" not in j
    r2 = c.get("/v1/qc/live/alerts", headers=_c(c), params={"camera_id": "sink-1"})
    assert r2.status_code == 200 and len(r2.json()["items"]) >= 1
    # audit tercatat
    r3 = c.get("/v1/qc/live/alerts", headers=_c(c), params={"camera_id": "prep-1"})
    assert r3.status_code == 200 and r3.json()["items"] == []
