"""VLM deepseek-v4.1-flash: provider OpenRouter + analisa segmen end-to-end."""
import os

import pytest
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _h():
    return {"X-API-Key": config.QC_API_KEY}


def _needs_key():
    key = ""
    try:
        txt = open(os.path.expanduser("~/.bashrc")).read()
        key = txt.split("OPENROUTER_KEY=")[1].split('"')[1]
    except Exception:
        pass
    return key


needs_key = pytest.mark.skipif(not _needs_key(), reason="OPENROUTER_KEY tidak ada")


def test_provider_deepseek_terdaftar():
    c = TestClient(create_app())
    body = {"name": "openrouter-deepseek-vlm", "kind": "openai_compatible",
            "base_url": "https://openrouter.ai/api/v1", "api_key_env": "OPENROUTER_KEY",
            "models": {"vision": "deepseek/deepseek-v4.1-flash",
                       "chat": "deepseek/deepseek-v4.1-flash"},
            "is_default": True, "enabled": True}
    r = c.post("/v1/providers", headers=_h(), json=body)
    assert r.status_code in (201, 409), r.text
    items = c.get("/v1/providers", headers=_h()).json()["items"]
    names = [p["name"] for p in items]
    assert "openrouter-deepseek-vlm" in names
    prov = next(p for p in items if p["name"] == "openrouter-deepseek-vlm")
    assert prov["models"]["vision"] == "deepseek/deepseek-v4.1-flash"


@needs_key
def test_vlm_foto_tajam_dinilai_deepseek():
    import pathlib
    os.environ["OPENROUTER_KEY"] = _needs_key()
    c = TestClient(create_app())
    body = {"name": "openrouter-deepseek-vlm", "kind": "openai_compatible",
            "base_url": "https://openrouter.ai/api/v1", "api_key_env": "OPENROUTER_KEY",
            "models": {"vision": "deepseek/deepseek-v4.1-flash",
                       "chat": "deepseek/deepseek-v4.1-flash"},
            "is_default": True, "enabled": True}
    c.post("/v1/providers", headers=_h(), json=body)
    foto = (pathlib.Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "real_kitchen.jpg").read_bytes()
    r = c.post("/v1/qc/photos", headers=_h(),
               files={"file": ("p.jpg", foto, "image/jpeg")}, data={"mode": "qc"})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["model"] == "deepseek/deepseek-v4.1-flash"
    assert j["verdict"] in ("PASS", "WARN", "FAIL")


def _mock_vision(content: str, status: int = 200):
    """GatewayVision dengan transport mock — tanpa jaringan."""
    import httpx
    from app.adapters.llm_vision import GatewayVision

    def handler(request):
        return httpx.Response(status, json={
            "choices": [{"message": {"content": content}}]})
    return GatewayVision(api_key="k", base_url="https://mock.test/v1",
                         model="mock-vision", transport=httpx.MockTransport(handler),
                         sleep=lambda *_: None)


def test_gateway_error_menyebut_detail_bukan_hanya_tipe():
    """Regresi 2026-12-04: `vision_gagal:TypeError` tanpa detail tidak bisa didiagnosis.

    Respons `confidence: null` wajib menghasilkan pesan yang menyebut field
    penyebabnya (potongan pesan asli), bukan cuma nama tipe exception.
    """
    import json
    from app.adapters.llm_vision import GatewayError
    gv = _mock_vision(json.dumps({"verdict": "PASS", "confidence": None, "evidence": []}))
    try:
        gv.classify(b"fake-bytes", "f01-v0")
        raise AssertionError("harusnya GatewayError")
    except GatewayError as exc:
        msg = str(exc)
        assert msg.startswith("vision_gagal:"), msg
        assert msg != "vision_gagal:TypeError", msg  # merah: detail hilang
        assert "confidence" in msg.lower() or "none" in msg.lower(), msg


def test_gemini_markdown_fence_terkupas():
    """Regresi 2026-12-04: Gemini membungkus JSON dalam ```json ... ```.

    Tanpa kupasan, json.loads gagal -> failover sia-sia ke DeepSeek (+27 detik).
    """
    from app.adapters.llm_vision import GatewayVision
    raw = '```json\n{"verdict":"PASS","confidence":0.95,"evidence":["kompor: wajan di atas api"]}\n```'
    gv = _mock_vision(raw)
    out = gv.classify(b"fake-bytes", "f01-v0")
    assert out.verdict == "PASS" and out.confidence == 0.95, out
    assert list(out.evidence) == ["kompor: wajan di atas api"]
    assert gv.model == "mock-vision"
