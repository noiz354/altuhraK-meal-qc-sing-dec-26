"""Registry provider: CRUD, preset Google, resolusi per kemampuan, /models live (mock)."""
import httpx
import pytest

from app import providers, store


def _mk(conn, **kw):
    body = {"name": "p1", "kind": "openai_compatible", "base_url": "https://example.test/v1",
            "api_key_env": "LLM_API_KEY", "models": {"chat": "m-chat"}, "is_default": False,
            "enabled": True}
    body.update(kw)
    return store.create_provider(conn, **body)


def _client(handler):
    from starlette.testclient import TestClient
    from app.api import create_app
    return TestClient(create_app(vision=None, stt=None))


AUTH = {"X-Api-Key": "dev-admin-token"}


def test_create_list_update_delete_provider():
    from app.api import create_app
    from starlette.testclient import TestClient
    with TestClient(create_app(vision=None, stt=None)) as c:
        r = c.post("/v1/providers", json={"name": "g", "kind": "google", "models": {}},
                   headers=AUTH)
        assert r.status_code == 201, r.text
        row = r.json()
        # Preset Google: base_url + model awal terisi otomatis.
        assert row["base_url"] == providers.GOOGLE_BASE_URL
        assert row["models"]["chat"] == providers.GOOGLE_PRESET_MODELS["chat"]
        assert row["has_key"] is False  # LLM_API_KEY tidak diset di test env
        pid = row["id"]

        r = c.get("/v1/providers", headers=AUTH)
        assert r.status_code == 200
        assert any(p["id"] == pid for p in r.json()["items"])

        r = c.put(f"/v1/providers/{pid}",
                  json={"name": "g", "kind": "google", "base_url": row["base_url"],
                        "api_key_env": "GOOGLE_API_KEY", "models": {"chat": "gemini-x", "stt": "s1"},
                        "is_default": True, "enabled": True},
                  headers=AUTH)
        assert r.status_code == 200, r.text
        assert r.json()["models"]["stt"] == "s1"
        assert r.json()["is_default"] is True

        r = c.delete(f"/v1/providers/{pid}", headers=AUTH)
        assert r.status_code == 200
        r = c.get("/v1/providers", headers=AUTH)
        assert all(p["id"] != pid for p in r.json()["items"])


def test_provider_requires_auth():
    from app.api import create_app
    from starlette.testclient import TestClient
    with TestClient(create_app(vision=None, stt=None)) as c:
        assert c.get("/v1/providers").status_code == 401
        assert c.post("/v1/providers", json={"name": "x"}).status_code == 401


def test_resolve_prefers_default_then_any(monkeypatch):
    from app import store as store_mod
    conn = store_mod.connect()
    try:
        _mk(conn, name="a-first", models={"vision": "v-a"})
        _mk(conn, name="b-default", models={"vision": "v-b"}, is_default=True)
        row = providers.resolve(conn, "vision")
        assert row["model"] == "v-b"
        with pytest.raises(providers.ProviderError):
            providers.resolve(conn, "tts")
    finally:
        conn.close()


def test_fetch_models_parses_openai_shape():
    row = {"base_url": "https://example.test/v1", "api_key_env": "TEST_KEY_X"}

    def handler(request):
        assert request.url.path == "/v1/models"
        return httpx.Response(200, json={"data": [{"id": "m2"}, {"id": "m1"}, {"nope": 1}]})

    import os
    os.environ["TEST_KEY_X"] = "k"
    try:
        assert providers.fetch_models(row, transport=httpx.MockTransport(handler)) == ["m1", "m2"]
    finally:
        del os.environ["TEST_KEY_X"]


def test_models_endpoint_502_when_provider_unreachable():
    from app.api import create_app
    from starlette.testclient import TestClient
    with TestClient(create_app(vision=None, stt=None)) as c:
        r = c.post("/v1/providers", json={"name": "down", "kind": "openai_compatible",
                                          "base_url": "http://127.0.0.1:9/v1",
                                          "api_key_env": "NOPE_KEY", "models": {}},
                   headers=AUTH)
        pid = r.json()["id"]
        r = c.post(f"/v1/providers/{pid}/models", headers=AUTH)
        assert r.status_code == 502
        assert r.json()["detail"] == "models_gagal"
