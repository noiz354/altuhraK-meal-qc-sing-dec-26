import os
import pytest

pytestmark = pytest.mark.skipif(os.environ.get("ENV") != "LOCAL", reason="need LOCAL")

def _client():
    from fastapi.testclient import TestClient
    from app.api import create_app
    return TestClient(create_app())

def test_broadcast_massal_requires_auth():
    c = _client()
    r = c.post("/v1/broadcasts", json={"title": "Menu Jumat", "pesan": "diganti ikan"})
    assert r.status_code == 401

def test_bulk_action_requires_auth():
    c = _client()
    r = c.post("/v1/batches/bulk-action", json={"batch_ids": ["X"], "action": "revisi"})
    assert r.status_code == 401

def test_triage_requires_auth():
    c = _client()
    r = c.get("/v1/triage/MBG-2026-1201-0042")
    assert r.status_code == 401

def test_broadcast_message():
    c = _client()
    # tanpa field pesan -> tapi 401 dulu; cek model 422 dengan auth tetap 401
    r = c.post("/v1/broadcasts", json={"title": "", "pesan": ""})
    assert r.status_code in (401, 422)
