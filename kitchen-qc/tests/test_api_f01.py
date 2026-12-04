import pytest
from fastapi.testclient import TestClient

from app import config
from app.ai_contract import AiResult
from app.api import create_app
from app.store import verify_chain


class FakeVision:
    def __init__(self, result: AiResult):
        self.result = result
        self.calls = 0

    def classify(self, image_bytes, prompt_version):
        self.calls += 1
        return self.result

    # endpoint memakai app.state.vision.classify


def _png_ok() -> bytes:
    from io import BytesIO
    from PIL import Image
    raw = bytes((x * 37 + y * 91) % 256 for y in range(64) for x in range(64))
    buf = BytesIO()
    Image.frombytes("L", (64, 64), raw).save(buf, format="PNG")
    return buf.getvalue()


def _png_blur() -> bytes:
    from io import BytesIO
    from PIL import Image
    buf = BytesIO()
    Image.new("L", (32, 32), 128).save(buf, format="PNG")
    return buf.getvalue()


def _client(vision, **kwargs) -> TestClient:
    return TestClient(create_app(vision=vision, **kwargs))


def test_missing_api_key_is_401():
    client = _client(FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1")))
    response = client.post("/v1/qc/photos", files={"file": ("a.png", _png_ok(), "image/png")})
    assert response.status_code == 401


def test_blurry_photo_still_assessed_by_model_with_advisory_precheck():
    # Kontrak 2026-12-04: precheck ADVISORY, bukan vonis. Foto low-texture
    # (mis. wajah/latar polos) tetap dinilai VLM; alasan precheck dikembalikan
    # di field `reasons` untuk ditampilkan sebagai catatan.
    vision = FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1"))
    client = _client(vision)
    response = client.post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                           files={"file": ("a.png", _png_blur(), "image/png")})
    body = response.json()
    assert response.status_code == 200
    assert vision.calls == 1
    assert body["verdict"] == "PASS"
    assert "blur" in body["reasons"]


def test_good_photo_is_saved_and_audited():
    inner = AiResult("PASS", 0.93, ("talam: nasi 1/2",), "test-vision-model", "f01-v0")
    vision = FakeVision(inner)
    app = create_app(vision=vision)
    client = TestClient(app)
    response = client.post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                           files={"file": ("a.png", _png_ok(), "image/png")})
    body = response.json()
    assert response.status_code == 200
    assert body["verdict"] == "PASS" and body["gate"] == "auto"
    assert body["evidence"] == ["talam: nasi 1/2"]
    rows = app.state.conn.execute("SELECT count(*) FROM qc_records").fetchone()[0]
    assert rows == 1
    assert verify_chain(app.state.conn) is True


def test_unknown_format_is_415():
    client = _client(FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1")))
    response = client.post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                           files={"file": ("a.bin", b"bukan gambar", "application/octet-stream")})
    assert response.status_code == 415


def test_oversize_file_is_413(monkeypatch):
    monkeypatch.setattr(config, "MAX_UPLOAD_MB", 0)
    client = _client(FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1")))
    response = client.post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                           files={"file": ("a.png", _png_ok(), "image/png")})
    assert response.status_code == 413


def test_pixel_limit_is_422(monkeypatch):
    from app.ml import m1_vision_qc as m1
    monkeypatch.setattr(m1, "MAX_PIXELS", 100)
    client = _client(FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1")))
    response = client.post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                           files={"file": ("a.png", _png_ok(), "image/png")})
    assert response.status_code == 422


def test_log_line_contains_required_fields(caplog):
    import logging
    caplog.set_level(logging.INFO, logger="kitchen-qc.api")
    inner = AiResult("WARN", 0.8, ("foto: piring",), "m", "f01-v0")
    client = _client(FakeVision(inner))
    client.post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                files={"file": ("a.png", _png_ok(), "image/png")})
    payload = caplog.records[-1].getMessage()
    for field in ("record_id", "verdict", "gate", "model", "prompt_version", "latency_ms"):
        assert field in payload
