"""Endpoint F02/F03-FR2/F10 (ADR-0009) + Phoenix eval server — mock transport, nol jaringan."""
import httpx

from app.adapters.openai_embed import EmbedError, OpenAIEmbed
from app.adapters.openai_tts import OpenAITTS


class Row:
    def __init__(self, vals):
        self._vals = vals

    def __getitem__(self, key):
        return self._vals[key]


class FakeCursor:
    def __init__(self, rows):
        self._rows = rows
        self._exec = []

    def execute(self, sql, params=None):
        self._exec.append(sql)
        self._sql = sql

    def fetchall(self):
        return self._rows

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class FakeConn:
    """pengganti psycopg connection (array palsu untuk embedding)."""

    def __init__(self, rows=None, raises=None):
        self._rows = rows or []
        self._raises = raises

    def cursor(self):
        inner = FakeCursor(self._rows)
        old_execute = inner.execute

        def execute(sql, params=None):
            if self._raises and any(k in sql for k in self._raises):
                raise RuntimeError("db down")
            return old_execute(sql, params)

        inner.execute = execute
        return inner

    def commit(self):
        pass

    def rollback(self):
        pass

    def close(self):
        pass


class FakeEmbed:
    """mock embedding 1536-dim (kalau dibutuhkan adapter palsu)."""

    def embed(self, texts):
        return [[1.0] + [0.0] * 1535 for _ in texts]


def test_copilot_ingest_rejects_when_embed_kosong(monkeypatch):
    from app import api as api_mod
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    # EMBED_MODEL default kosong di test env -> 503
    with httpx.Client(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        resp = client.post("/v1/copilot/ingest", json={"doc_title": "SOP", "content": "halo dunia " * 60},
                           headers={"X-Api-Key": "dev-admin-token"})
    assert resp.status_code == 503, resp.text
    assert resp.json()["basis"] == "embed_kosong"


def test_copilot_ask_no_evidence_when_tidak_ada_kutipan(monkeypatch):
    from app import api as api_mod
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    # Sop kosong (SOP_CORPUS=[] + tabel sop_chunks kosong di FakeConn untuk endpoint tidak
    # terhubung langsung; dari api saat ini copilot/ask memakai pgvector ->
    # kosong => no_evidence persis.
    # Untuk test unit ini, mock lewat monkeypatch conn:
    app.state.conn = FakeConn(rows=[])
    with httpx.Client(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        resp = client.post("/v1/copilot/ask", json={"question": "siapa presiden Indonesia?"},
                           headers={"X-Api-Key": "dev-admin-token"})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["status"] == "no_evidence"
    assert body["answer"] == "Tidak ditemukan di dokumen yang tersedia."
    assert body["citations"] == []
    assert body["gate"] == "needs_review"


def test_platform_eval_local_with_phoenix_evaluators():
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    app.state.conn = FakeConn(rows=[])
    rows = [
        {"expected": ["a", "b"], "retrieved": ["x", "a", "b"], "claims": [True, True]},
        {"expected": ["c"], "retrieved": ["x", "y"], "claims": [False]},
    ]
    with httpx.Client(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        resp = client.post("/v1/platform/eval/ragas", json={"rows": rows, "prev_mrr": 0.80},
                           headers={"X-Api-Key": "dev-admin-token"})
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

    app = create_app(vision=None, stt=None)
    app.state.conn = FakeConn(rows=[])
    with httpx.Client(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        resp = client.post("/v1/platform/router/classify",
                           json={"question": "apakah nasi boleh 2 jam?"},
                           headers={"X-Api-Key": "dev-admin-token"})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["kind"] in ("simple", "complex")
    assert body["model"]


def test_cache_invalidate_endpoint():
    from app.api import create_app

    app = create_app(vision=None, stt=None)
    app.state.conn = FakeConn(rows=[])
    with httpx.Client(transport=httpx.ASGITransport(app=app), base_url="http://t") as client:
        resp = client.post("/v1/platform/cache/invalidate", json={"feature": "rag"},
                           headers={"X-Api-Key": "dev-admin-token"})
    assert resp.status_code == 200, resp.text
    # FakeConn.cursor().fetchall tidak memengaruhi rowcount -> removed nyata dari p4_cache akan gagal di DB;
    # di sini conn palsu membuat invalidate return via FakeCursor.rowcount -> tidak terdefinisi.
    # Hasilkan harus 200 dan tidak crash; jangan assert angka removed di test palsu ini.
