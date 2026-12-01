"""Model selection free OpenRouter: backend sudah expose daftarnya."""
from pathlib import Path

import app.providers as prov
from app import config


def test_openrouter_free_models_listed():
    # AT-10 menggantikan daftar AT-02 (10 model lama) dengan 7 model chat/router
    # di providers.py. Test ini mengunci daftar aktif, bukan jumlah usang.
    models = prov.OPENROUTER_FREE_MODELS
    assert models == [
        "nvidia/nemotron-3.5-lightning:free",
        "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
        "google/gemma-4-31b-it:free",
        "google/gemma-4-26b-a4b-it:free",
        "upstage/solar-mini-4-5",
        "inclusionai/ling-3.0-flash",
        "mistralai/mistral-nemo",
    ]
    assert all(m.endswith(":free") or m in {"upstage/solar-mini-4-5", "inclusionai/ling-3.0-flash", "mistralai/mistral-nemo"} for m in models)


def test_providers_endpoint_exposes_free_models():
    from fastapi.testclient import TestClient
    from app.api import create_app
    c = TestClient(create_app())
    r = c.get("/v1/providers", headers={"X-Api-Key": config.QC_API_KEY})
    assert r.status_code == 200
    assert r.json()["openrouter_free_models"] == prov.OPENROUTER_FREE_MODELS


def test_admin_ui_has_model_selection():
    p = Path(__file__).resolve().parents[2] / "frontend" / "admin" / "src" / "Providers.tsx"
    txt = p.read_text()
    assert "free-models" in txt and "openrouter_free_models" in txt
    assert "Pakai untuk NL" in txt
