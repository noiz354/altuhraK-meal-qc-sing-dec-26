"""Test sync queue offline-first + SSE alert siswa (2026-11-30).
DB langsung via DATABASE_URL; tidak sentuh jaringan (TestClient lokal).
"""
import uuid

from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _client():
    return TestClient(create_app(database_url=config.DATABASE_URL))


def _h():
    return {"X-API-Key": config.QC_API_KEY}


def _key(prefix="k"):
    return f"{prefix}-{uuid.uuid4().hex[:8]}"


def test_sync_enqueue_sos_first_and_reconcile():
    c = _client()
    k1, k2 = _key("sos"), _key("foto")
    r = c.post("/v1/siswa/sync", headers=_h(), json={
        "siswa_id": "SIS-T1",
        "items": [
            {"idempotency_key": k2, "kind": "ompreng_photo", "prioritas": "normal", "payload": {}},
            {"idempotency_key": k1, "kind": "incident_voice", "prioritas": "sos", "payload": {}},
        ]})
    assert r.status_code == 200, r.text
    j = r.json()
    # SOS diproses pertama walau di body kedua
    assert j["results"][0]["idempotency_key"] == k1
    assert all(x["status"] == "committed" for x in j["results"])
    # Reconcile: tanya status tanpa kirim ulang
    r2 = c.get("/v1/siswa/sync-status", headers=_h(), params={"idempotency_key": k1})
    assert r2.status_code == 200
    assert r2.json()["status"] == "queued"
    assert r2.json()["prioritas"] == "sos"
    # Idempoten: kirim ulang key sama -> committed (tidak dobel)
    r3 = c.post("/v1/siswa/sync", headers=_h(), json={
        "siswa_id": "SIS-T1",
        "items": [{"idempotency_key": k1, "kind": "incident_voice", "prioritas": "sos", "payload": {}}]})
    assert r3.status_code == 200
    assert r3.json()["results"][0]["status"] == "committed"


def test_alert_broadcast_and_list():
    c = _client()
    r = c.post("/v1/siswa/alerts/broadcast", headers=_h(), json={
        "batch_id": "B-T1", "school_id": "SCH-T1", "pesan": "jangan makan", "incident_id": "I-T1"})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "jangan_makan"
    r2 = c.get("/v1/siswa/alerts", headers=_h(), params={"siswa_id": "SIS-T1", "school_id": "SCH-T1"})
    assert r2.status_code == 200
    assert any(a["batch_id"] == "B-T1" for a in r2.json()["alerts"])


def test_siswa_routes_require_api_key():
    c = _client()
    assert c.get("/v1/siswa/alerts", headers={"X-API-Key": "salah"}, params={"siswa_id": "SIS-T1"}).status_code == 401
    assert c.post("/v1/siswa/sync", headers={"X-API-Key": "salah"}, json={
        "siswa_id": "SIS-T1", "items": [{"idempotency_key": _key(), "kind": "incident_voice", "prioritas": "sos"}]}).status_code == 401
