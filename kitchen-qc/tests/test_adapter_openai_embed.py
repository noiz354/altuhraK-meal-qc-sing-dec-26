"""Adapter embedding OpenAI-compatible (F02, ADR-0009) — kontrak dengan MockTransport."""
import httpx

from app.adapters.openai_embed import EmbedError, OpenAIEmbed


def _embed(handler, sleeps=None):
    def sleep(seconds):
        if sleeps is not None:
            sleeps.append(seconds)
    transport = httpx.MockTransport(handler)
    return OpenAIEmbed(api_key="k", base_url="https://example.test/v1", model="m",
                       transport=transport, sleep=sleep)


def test_embed_returns_vectors():
    def handler(request):
        assert request.headers["Authorization"] == "Bearer k"
        body = request.read().decode()
        assert '"input"' in body
        return httpx.Response(200, json={"data": [
            {"index": 0, "embedding": [1.0, 0.0]},
            {"index": 1, "embedding": [0.0, 1.0]},
        ]})

    vecs = _embed(handler).embed(["porsi", "suhu"])
    assert vecs == [[1.0, 0.0], [0.0, 1.0]]


def test_embed_retries_5xx_then_succeeds():
    calls = {"n": 0}
    sleeps: list[float] = []

    def handler(request):
        calls["n"] += 1
        if calls["n"] < 3:
            return httpx.Response(500, json={"error": "boom"})
        return httpx.Response(200, json={"data": [{"index": 0, "embedding": [1.0]}]})

    vecs = _embed(handler, sleeps).embed(["porsi"])
    assert calls["n"] == 3
    assert sleeps == [2, 6]
    assert vecs == [[1.0]]


def test_embed_all_5xx_raises_embederror():
    def handler(request):
        return httpx.Response(503, json={"error": "down"})

    try:
        _embed(handler).embed(["porsi"])
    except EmbedError as exc:
        assert exc.status == 503
    else:
        raise AssertionError("harus EmbedError")


def test_embed_empty_input_is_empty():
    vecs = _embed(lambda r: httpx.Response(200, json={"data": []})).embed([])
    assert vecs == []
