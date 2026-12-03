"""D01: 3 endpoint baru /v1/photos/upload, /v1/vision/verdict/{id}, /v1/inspections/{id}/estimate."""
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import config
from app.ai_contract import AiResult
from app.api import create_app


class FakeVision:
    def __init__(self, result: AiResult):
        self.result = result
        self.calls = 0

    def classify(self, image_bytes, prompt_version):
        self.calls += 1
        return self.result


def _png_ok() -> bytes:
    raw = bytes((x * 37 + y * 91) % 256 for y in range(64) for x in range(64))
    buf = BytesIO()
    Image.frombytes("L", (64, 64), raw).save(buf, format="PNG")
    return buf.getvalue()


def _client(vision=None) -> TestClient:
    return TestClient(create_app(vision=vision or FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1"))))


def test_upload_requires_auth():
    c = _client()
    r = c.post("/v1/photos/upload", files={"file": ("a.png", _png_ok())},
               data={"client_id": "c1"})
    assert r.status_code == 401


def test_upload_idempotent_by_client_id():
    c = _client()
    h = {"X-API-Key": config.QC_API_KEY}
    r1 = c.post("/v1/photos/upload", headers=h, files={"file": ("a.png", _png_ok())},
                data={"client_id": "c-1", "quarter_id": "Q1"})
    r2 = c.post("/v1/photos/upload", headers=h, files={"file": ("a.png", _png_ok())},
                data={"client_id": "c-1", "quarter_id": "Q1"})
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r1.json()["id"] == r2.json()["id"]
    assert r1.json()["quarter"] == "Q1"


def test_upload_requires_client_id():
    c = _client()
    r = c.post("/v1/photos/upload", headers={"X-API-Key": config.QC_API_KEY},
               files={"file": ("a.png", _png_ok())}, data={})
    assert r.status_code == 422


def test_verdict_returns_saved_result():
    c = _client()
    h = {"X-API-Key": config.QC_API_KEY}
    up = c.post("/v1/qc/photos", headers=h, files={"file": ("a.png", _png_ok())})
    assert up.status_code == 200
    record_id = up.json()["id"]
    got = c.get(f"/v1/vision/verdict/{record_id}", headers=h)
    assert got.status_code == 200
    assert got.json()["id"] == record_id
    assert "verdict" in got.json() and "confidence" in got.json()


def test_verdict_not_found():
    c = _client()
    r = c.get("/v1/vision/verdict/tidak-ada", headers={"X-API-Key": config.QC_API_KEY})
    assert r.status_code == 404


def test_estimate_saves_human_band():
    from app import store
    c = _client()
    h = {"X-API-Key": config.QC_API_KEY}
    # Batch sungguhan: validasi FK menolak batch hantu (batch_not_found).
    with c:
        bid = store.create_batch(c.app.state.conn, sppg_id="SPPG-01",
                                school_id="SCH-01", tanggal="2026-12-04", porsi=100)
        r = c.post("/v1/inspections/insp-1/estimate", headers=h,
                   json={"human_band": "sedang", "quarter_id": "Q2", "batch_id": bid, "human_note": "nasi banyak"})
    assert r.status_code == 201
    assert r.json()["human_band"] == "sedang"


def test_estimate_rejects_bad_band():
    c = _client()
    r = c.post("/v1/inspections/insp-1/estimate", headers={"X-API-Key": config.QC_API_KEY},
               json={"human_band": "banyak-banget"})
    assert r.status_code == 422


def test_estimate_rejects_empty_batch():
    """Regresi 2026-12-04 (wizard dapur): batch wajib (ADR-0006).

    Bukti tanpa batch tidak bisa diaudit; UI mengunci tombol sampai batch
    dipilih, backend menolak bila ada klien yang menerobos.
    """
    c = _client()
    for body in ({"human_band": "sedang", "quarter_id": "Q2", "batch_id": ""},
                 {"human_band": "sedang", "quarter_id": "Q2"}):
        r = c.post("/v1/inspections/insp-1/estimate", headers={"X-API-Key": config.QC_API_KEY},
                   json=body)
        assert r.status_code == 422, r.text
        assert r.json()["detail"] == "batch_required", r.text


def test_verdict_feedback_agree_and_correct():
    """Regresi 2026-12-04: tombol Setuju/Koreksi kartu verdict mati.

    onAgree/onCorrect cuma menutup kartu tanpa menyimpan apa pun.
    Endpoint ini mencatat feedback ke audit log (setuju/koreksi + catatan).
    """
    c = _client()
    h = {"X-API-Key": config.QC_API_KEY}
    up = c.post("/v1/qc/photos", headers=h, files={"file": ("a.png", _png_ok())})
    assert up.status_code == 200, up.text
    rid = up.json()["id"]
    # Setuju tanpa catatan
    r = c.post(f"/v1/vision/verdict/{rid}/feedback", headers=h,
               json={"keputusan": "setuju"})
    assert r.status_code == 201, r.text
    assert r.json()["keputusan"] == "setuju"
    # Koreksi wajib ada catatan
    r = c.post(f"/v1/vision/verdict/{rid}/feedback", headers=h,
               json={"keputusan": "koreksi"})
    assert r.status_code == 422, r.text
    r = c.post(f"/v1/vision/verdict/{rid}/feedback", headers=h,
               json={"keputusan": "koreksi", "catatan": "nasi sebenarnya habis"})
    assert r.status_code == 201, r.text
    # record hantu
    r = c.post("/v1/vision/verdict/tidak-ada/feedback", headers=h,
               json={"keputusan": "setuju"})
    assert r.status_code == 404, r.text
