import httpx

from app.adapters.aivokey_vision import AivokeyVision

OK_BODY = {"choices": [{"message": {"content": '{"verdict":"PASS","confidence":0.9,'
                                          '"evidence":["talam: nasi"]}'}}]}


def _vision(handler, sleeps=None):
    def sleep(seconds):
        if sleeps is not None:
            sleeps.append(seconds)

    transport = httpx.MockTransport(handler)
    return AivokeyVision(api_key="k", base_url="https://example.test/v1", model="m",
                       transport=transport, sleep=sleep)


def test_retries_5xx_then_succeeds():
    calls = {"n": 0}
    sleeps: list[float] = []

    def handler(request):
        calls["n"] += 1
        if calls["n"] < 3:
            return httpx.Response(500, json={"error": "boom"})
        return httpx.Response(200, json=OK_BODY)

    result = _vision(handler, sleeps).classify(b"img", "v1")
    assert calls["n"] == 3
    assert sleeps == [2, 6]
    assert result.verdict == "PASS"
    assert result.evidence == ("talam: nasi",)
    assert result.gate() == "auto"


def test_all_5xx_fails_open_to_human_review():
    calls = {"n": 0}

    def handler(request):
        calls["n"] += 1
        return httpx.Response(503, json={"error": "down"})

    result = _vision(handler).classify(b"img", "v1")
    assert calls["n"] == 3
    assert result.verdict == "needs_review"
    assert result.gate() == "needs_review"


def test_empty_evidence_never_auto():
    def handler(request):
        return httpx.Response(200, json={"choices": [{"message": {
            "content": '{"verdict":"PASS","confidence":0.99,"evidence":[]}'}}]})

    result = _vision(handler).classify(b"img", "v1")
    assert result.gate() == "needs_review"


def test_malformed_json_fails_open():
    def handler(request):
        return httpx.Response(200, json={"choices": [{"message": {"content": "bukan json"}}]})

    result = _vision(handler).classify(b"img", "v1")
    assert result.verdict == "needs_review"
