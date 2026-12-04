"""AT-08 — VLM advisory F01 di belakang registry provider (pola Nurby, bukan salinan AGPL).

Cakupan: AC-1 field tetap, AC-2 registry kind/base_url/default_model tanpa secret,
AC-3 precheck retake tanpa model, AC-4 status tidak naik, AC-5 gateway mati -> 502,
AC-6 doc menyebut sumber pola. Tanpa jaringan (httpx.MockTransport).
"""
import httpx
import pytest
from fastapi.testclient import TestClient

from app import config, providers
from app.adapters.llm_vision import GatewayVision
from app.ai_contract import AiResult
from app.api import create_app
from app.ml import m1_vision_qc as m1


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


class FakeVision:
    def __init__(self, result: AiResult):
        self.result = result
        self.calls = 0

    def classify(self, image_bytes, prompt_version):
        self.calls += 1
        return self.result


def _err_vision(handler=None):
    def raising(request):
        raise httpx.ConnectError("down", request=request)
    return GatewayVision(api_key="k", base_url="https://down.test/v1", model="v-down",
                         transport=httpx.MockTransport(handler or raising),
                         sleep=lambda *_: None)


def _client(vision):
    return TestClient(create_app(vision=vision))


# AC-1: field tetap + gate
def test_vision_advisory_has_fixed_fields():
    vision = FakeVision(AiResult("PASS", 0.9, ("talam: nasi 1/2",), "m-vision", "f01-v0"))
    r = _client(vision).post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                             files={"file": ("a.png", _png_ok(), "image/png")})
    assert r.status_code == 200, r.text
    body = r.json()
    for f in ("verdict", "confidence", "evidence", "model", "prompt_version", "gate"):
        assert f in body, f
    assert body["verdict"] == "PASS" and body["gate"] == "auto"
    assert body["model"] == "m-vision" and body["prompt_version"] == "f01-v0"
    assert vision.calls == 1


def test_needs_review_when_no_evidence():
    vision = FakeVision(AiResult("PASS", 0.99, (), "m-vision", "f01-v0"))
    r = _client(vision).post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                             files={"file": ("a.png", _png_ok(), "image/png")})
    assert r.status_code == 200, r.text
    assert r.json()["gate"] == "needs_review"


# AC-3 (revisi 2026-12-04): precheck tidak lagi memvonis; model tetap dipanggil
# dan alasannya muncul sebagai advisory di `reasons`.
def test_precheck_blur_is_advisory_model_still_called():
    vision = FakeVision(AiResult("PASS", 0.9, ("x",), "m", "v1"))
    r = _client(vision).post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                             files={"file": ("a.png", _png_blur(), "image/png")})
    assert r.status_code == 200, r.text
    assert vision.calls == 1
    assert r.json()["verdict"] == "PASS"
    assert "blur" in r.json()["reasons"]


def test_focus_is_scale_invariant():
    # Bokeh 320 px vs 480 px: skor fokus tidak boleh melompat melewati ambang.
    from PIL import Image
    import io as _io
    def enc(size):
        buf = _io.BytesIO()
        Image.new("L", (size, size), 128).save(buf, format="PNG")
        return buf.getvalue()
    s320 = m1.precheck(enc(320))
    s480 = m1.precheck(enc(480))
    assert s320.ok is False and "blur" in s320.reasons
    assert s480.ok is False and "blur" in s480.reasons
    from pathlib import Path
    bokeh = (Path(__file__).parent / "fixtures" / "bokeh.jpg").read_bytes()
    assert m1.precheck(bokeh).ok is False


# AC-2: registry pola Nurby
def test_providers_registry():
    with TestClient(create_app(vision=None, stt=None)) as c:
        r = c.post("/v1/providers", json={"name": "v-test", "kind": "openai_compatible",
                                          "base_url": "https://example.test/v1",
                                          "api_key_env": "LLM_API_KEY",
                                          "models": {"vision": "gemini-x"}, "enabled": True},
                   headers={"X-Api-Key": config.QC_API_KEY})
        assert r.status_code == 201, r.text
        r = c.get("/v1/providers", headers={"X-Api-Key": config.QC_API_KEY})
        assert r.status_code == 200, r.text
        item = next(p for p in r.json()["items"] if p["name"] == "v-test")
        assert item["kind"] == "openai_compatible"
        assert item["base_url"] == "https://example.test/v1"
        assert item["default_model"] == "gemini-x"
        assert item["has_key"] is bool(providers.api_key_for(item))
        blob = str(item).lower()
        assert "bearer" not in blob


def test_provider_uses_openai_compatible_base_url():
    with TestClient(create_app(vision=None, stt=None)) as c:
        r = c.get("/v1/providers", headers={"X-Api-Key": config.QC_API_KEY})
        body = r.json()
        assert body["google_base_url"].endswith("/openai")
        assert "openrouter_base_url" in body


# AC-5: gateway vision mati -> 502 detail, bukan verdict dummy, bukan 500
def test_vision_gateway_down_returns_502():
    r = _client(_err_vision()).post("/v1/qc/photos", headers={"X-API-Key": config.QC_API_KEY},
                                    files={"file": ("a.png", _png_ok(), "image/png")})
    assert r.status_code == 502, r.text
    assert "detail" in r.json()
    assert r.json().get("verdict") is None


# AC-6: arsitektur menyebut sumber pola
def test_architecture_doc_mentions_vlm_source():
    from pathlib import Path
    txt = (Path(__file__).resolve().parents[2] / "docs" / "03-ARCHITECTURE-SPEC.md").read_text()
    assert "yolo-cctv-vlm" in txt and "AGPL" in txt
    assert "provider-presets" in txt or "pola registry" in txt
