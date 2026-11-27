import json

import httpx
import pytest

from app.adapters.aivokey_stt import STTError, AivokeySTT

BASE = "https://api.aivokey.dev/v1"


def _stt(handler) -> AivokeySTT:
    return AivokeySTT(api_key="k", base_url=BASE, model="whisper-test", chat_model="chat-test",
                    transport=httpx.MockTransport(handler), sleep=lambda _s: None)


def test_transcribe_posts_multipart_and_returns_text():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["path"] = request.url.path
        seen["auth"] = request.headers.get("authorization")
        seen["body"] = request.content
        return httpx.Response(200, json={"text": "  sup 62 derajat  "})

    assert _stt(handler).transcribe(b"RIFFdata", "log.wav", "audio/wav") == "sup 62 derajat"
    assert seen["path"] == "/v1/audio/transcriptions"
    assert seen["auth"] == "Bearer k"
    assert b'name="model"' in seen["body"] and b"whisper-test" in seen["body"]


def test_transcribe_retries_then_raises():
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        return httpx.Response(500)

    with pytest.raises(STTError):
        _stt(handler).transcribe(b"x", "log.wav")
    assert len(calls) == 3


def test_extract_returns_result_and_fields():
    payload = {"suhu_c": 62, "porsi": 412, "menu": "nasi ayam", "kategori": "operasional",
               "gejala": [], "evidence": ["porsi empat ratus dua belas"]}

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [
            {"message": {"content": json.dumps(payload)}}]})

    result, fields = _stt(handler).extract("porsi empat ratus dua belas", "f03-v0")
    assert result.verdict == "operasional"
    assert result.confidence == 0.0            # tanpa skor keyakinan -> selalu needs_review
    assert result.gate() == "needs_review"
    assert fields["porsi"] == 412


def test_extract_bad_json_falls_back_to_needs_review():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [{"message": {"content": "bukan json"}}]})

    result, fields = _stt(handler).extract("apa saja", "f03-v0")
    assert result.verdict == "needs_review"
    assert fields == {}
