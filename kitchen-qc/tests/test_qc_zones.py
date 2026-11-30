"""Status nyata per zona dapur 3D (Q-k3d-1): GET /v1/qc/zones."""
from fastapi.testclient import TestClient
from app import config
from app.api import create_app
from app.security import sign


def _h():
    return {"X-Api-Key": config.QC_API_KEY}


def _batch(c):
    r = c.post("/v1/batches", headers=_h(), json={
        "sppg_id": "SPPG-001", "school_id": "SCH-001", "tanggal": "2026-11-28", "porsi": 310})
    assert r.status_code == 201, r.text
    return r.json()["batch_id"]


def _transition(c, bid, to, key):
    return c.post(f"/v1/batches/{bid}/transitions",
                  headers={**_h(), "Idempotency-Key": key},
                  json={"to": to, "idempotency_key": key})


def test_zones_requires_auth():
    c = TestClient(create_app())
    assert c.get("/v1/qc/zones").status_code == 401


def test_zones_no_batch_is_all_none():
    c = TestClient(create_app())
    r = c.get("/v1/qc/zones", headers=_h())
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["mode"] == "simulasi" and j["batch_id"] is None
    assert set(j["zones"]) == {"terima", "simpan", "prep", "masak", "plating", "kirim"}
    assert all(z["tone"] == "none" for z in j["zones"].values())


def test_zones_dikirim_warn_kirim_none_terima():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.get("/v1/qc/zones", params={"batch_id": bid}, headers=_h())
    assert r.status_code == 200
    j = r.json()
    assert j["batch_status"] == "dikirim"
    assert j["zones"]["kirim"]["tone"] == "warn"
    assert j["zones"]["kirim"]["gate"] == "needs_review"
    assert j["zones"]["terima"]["tone"] == "none"
    assert all(j["zones"][z]["tone"] == "none" for z in ("simpan", "prep", "masak", "plating"))
    assert j["mode"] == "real"  # kirim warn = bukti nyata (bukan simulasi)


def test_zones_diterima_ok_terima():
    c = TestClient(create_app())
    bid = _batch(c)
    assert _transition(c, bid, "diterima", "z-ok-000001").status_code == 200
    j = c.get("/v1/qc/zones", params={"batch_id": bid}, headers=_h()).json()
    assert j["zones"]["terima"]["tone"] == "ok" and j["zones"]["terima"]["gate"] == "ok"
    assert j["zones"]["kirim"]["tone"] == "ok"


def test_zones_coldchain_violation_alert():
    import json as _j
    c = TestClient(create_app())
    bid = _batch(c)
    raw = _j.dumps({"batch_id": bid, "suhu_c": 48.0, "ts": "2026-11-28T09:40:00Z"}).encode()
    sig, ts = sign(config.WEBHOOK_SECRET, raw)
    r = c.post("/v1/webhooks/coldchain", content=raw,
               headers={"Content-Type": "application/json", "X-Signature": sig, "X-Timestamp": str(ts)})
    assert r.status_code == 202 and r.json()["pelanggaran"] is True, r.text
    j = c.get("/v1/qc/zones", params={"batch_id": bid}, headers=_h()).json()
    assert j["zones"]["simpan"]["tone"] == "alert"
    assert any("48.0" in e for e in j["zones"]["simpan"]["evidence"])


def test_zones_signal_high_alert():
    c = TestClient(create_app())
    bid = _batch(c)
    _transition(c, bid, "diterima", "z-sig-000001")
    r = c.post(f"/v1/batches/{bid}/signals", headers=_h(),
               json={"source": "sekolah", "text": "anak mual", "urgency": "high"})
    assert r.status_code == 201
    j = c.get("/v1/qc/zones", params={"batch_id": bid}, headers=_h()).json()
    for zid in ("prep", "masak", "plating"):
        assert j["zones"][zid]["tone"] == "alert", zid


def test_zones_unknown_batch_falls_back_to_latest():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.get("/v1/qc/zones", params={"batch_id": "tidak-ada"}, headers=_h())
    assert r.status_code == 200
    assert r.json()["batch_id"] == bid  # fallback ke batch terbaru, bukan 404
