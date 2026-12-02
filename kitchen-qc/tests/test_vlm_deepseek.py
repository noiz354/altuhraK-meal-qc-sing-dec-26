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
