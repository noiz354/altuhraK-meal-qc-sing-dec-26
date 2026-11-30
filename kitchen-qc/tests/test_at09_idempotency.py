"""AT-09 — Idempotency-Key F23 + Outbox DLQ (Slice 1, AC-1/3/6)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.api import create_app
from app.offline.queue import Outbox


def _h(api_key: str) -> dict:
    return {"X-Api-Key": api_key}


def _upload(c: TestClient, batch_id: str, key: str | None, data: bytes = b"foto-bytes"):
    headers = {"X-Api-Key": "dev-admin-token"}
    if key:
        headers["Idempotency-Key"] = key
    return c.post(
        f"/v1/batches/{batch_id}/evidence",
        headers=headers,
        files={"file": ("foto.jpg", data, "image/jpeg")},
        data={"kind": "photo"},
    )


def test_idempotency_key_prevents_duplicate_post():
    c = TestClient(create_app())
    # POST evidence tanpa kunci ditolak 422 (AC-3/usulan).
    r = _upload(c, "batch-x", None)
    assert r.status_code == 422 and r.json()["detail"] == "idempotency_key_required"
    # Retry dengan kunci sama -> 1 record, respons idempotent (AC-1).
    r1 = _upload(c, "batch-x", "ev-key-00000001")
    assert r1.status_code == 201
    rid = r1.json()["record_id"]
    r2 = _upload(c, "batch-x", "ev-key-00000001")
    assert r2.status_code == 201 and r2.json()["record_id"] == rid


def test_idempotency_key_rejects_reuse_with_different_payload():
    c = TestClient(create_app())
    _upload(c, "batch-x", "ev-key-00000002", b"aaaa")
    r = _upload(c, "batch-x", "ev-key-00000002", b"bbbb-different")
    assert r.status_code == 409
    assert r.json()["detail"] == "kunci sudah dipakai untuk payload lain"


def test_idempotency_key_required_on_mutation():
    c = TestClient(create_app())
    # /v1/jobs: tanpa kunci -> 422 (body.idempotency_key wajib min 8).
    r = c.post("/v1/jobs", headers=_h("dev-admin-token"),
               json={"kind": "vision_job", "payload": {}})
    assert r.status_code == 422


def test_idempotency_server_replay_same_payload_one_record():
    c = TestClient(create_app())
    body = {"kind": "vision_job", "payload": {"a": 1}, "idempotency_key": "job-00000009"}
    r1 = c.post("/v1/jobs", headers=_h("dev-admin-token"), json=body)
    r2 = c.post("/v1/jobs", headers=_h("dev-admin-token"), json=body)
    assert r1.status_code == 202 and r2.status_code == 202
    assert r1.json()["job_id"] == r2.json()["job_id"]
    # Payload berbeda dengan kunci sama -> 409.
    r3 = c.post("/v1/jobs", headers=_h("dev-admin-token"),
                json={"kind": "vision_job", "payload": {"a": 2}, "idempotency_key": "job-00000009"})
    assert r3.status_code == 409


def test_outbox_quota_falls_to_dlq():
    o = Outbox(max_queue=2)
    o.enqueue("Q-1", "POST", "/v1/x", {})
    o.enqueue("Q-2", "POST", "/v1/x", {})
    e = o.enqueue("Q-3", "POST", "/v1/x", {})
    assert e.status == "dlq" and len(o.dlq) == 1 and len(o.q) == 2


def test_outbox_backoff_then_dlq_after_max_retries():
    o = Outbox(max_retries=3)
    o.enqueue("Q-1", "POST", "/v1/x", {})
    assert o.bump("Q-1") == 2
    assert o.bump("Q-1") == 10
    assert o.bump("Q-1") == 0  # retry ke-3 -> DLQ
    assert len(o.q) == 0 and len(o.dlq) == 1 and o.dlq[0].id == "Q-1"
