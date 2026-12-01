"""Endpoint F02/F03-FR2/F10 + Phoenix eval server — mock, nol jaringan."""
import httpx

from app.adapters.llm_embed import EmbedError, GatewayEmbed
from app.adapters.llm_tts import GatewayTTS


def _request(app, method: str, path: str, json=None, headers=None):
    """Sync request via TestClient (pola resmi untuk FastAPI)."""
    from starlette.testclient import TestClient
    with TestClient(app) as client:
        if method.upper() == "POST":
            return client.post(path, json=json, headers=headers)
        return client.get(path, headers=headers)


AUTH = {"X-Api-Key": "dev-admin-token"}


def test_copilot_ingest_rejects_when_embed_kosong(monkeypatch):
    from app import api as api_mod
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    # Registry provider kosong di test env -> embed tidak tersedia -> 503
    resp = _request(app, "POST", "/v1/copilot/ingest",
                    json={"doc_title": "SOP", "content": "halo dunia " * 60},
                    headers=AUTH)
    assert resp.status_code == 503, resp.text
    assert resp.json()["basis"] == "embed_kosong"


def test_copilot_ask_no_evidence_when_tidak_ada_kutipan():
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    # AT-10: korpus kosong (conftest invalidate) -> 503 korpus_belum_tersedia
    # (dulu: 200 no_evidence). Keduanya sama-sama "tidak menjawab halu";
    # 503 adalah bentuk jujur per AC-4.
    resp = _request(app, "POST", "/v1/copilot/ask",
                    json={"question": "siapa presiden Indonesia?"},
                    headers=AUTH)
    assert resp.status_code == 503, resp.text
    body = resp.json()
    assert body["detail"] == "corpus_unavailable"
    assert body["basis"] == "korpus_belum_tersedia"


def test_platform_eval_local_with_phoenix_evaluators():
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    rows = [
        {"expected": ["a", "b"], "retrieved": ["x", "a", "b"], "claims": [True, True]},
        {"expected": ["c"], "retrieved": ["x", "y"], "claims": [False]},
    ]
    resp = _request(app, "POST", "/v1/platform/eval/ragas",
                    json={"rows": rows, "prev_mrr": 0.80},
                    headers=AUTH)
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["cases"] == 2
    assert body["recall_at5"] == 0.5
    assert body["mrr"] == 0.25
    assert body["faithfulness"] == 0.5
    assert body["release_gate"] == "BLOCKED"
    # experiment_id None karena PHOENIX_COLLECTOR_ENDPOINT kosong (fail-open jujur)
    assert body["experiment_id"] is None


def test_router_classify_endpoint():
    from app.api import create_app
    from app import store as store_mod

    # Daftarkan provider router agar pilihan model terisi dari registry.
    conn = store_mod.connect()
    try:
        store_mod.create_provider(conn, name="router-test", kind="openai_compatible",
                                  base_url="https://example.test/v1",
                                  api_key_env="LLM_API_KEY",
                                  models={"router": "m-router", "chat": "m-router"},
                                  is_default=True)
    finally:
        conn.close()
    app = create_app(vision=None, stt=None)
    resp = _request(app, "POST", "/v1/platform/router/classify",
                    json={"question": "apakah nasi boleh 2 jam?"},
                    headers=AUTH)
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["kind"] in ("simple", "complex")
    assert body["model"]


def test_cache_invalidate_endpoint():
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    resp = _request(app, "POST", "/v1/platform/cache/invalidate",
                    json={"feature": "rag"},
                    headers=AUTH)
    assert resp.status_code == 200, resp.text
    assert "removed" in resp.json()
