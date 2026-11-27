"""Adapter TTS + router/chat OpenAI-compatible (F03 FR-2, F10 FR-2, ADR-0009)."""
import httpx

from app.adapters.openai_chat import OpenAIChat, RouterError
from app.adapters.openai_tts import OpenAITTS, TTSError


def test_tts_returns_audio_bytes():
    def handler(request):
        assert request.headers["Authorization"] == "Bearer k"
        return httpx.Response(200, content=b"ID3fake-mp3", headers={"Content-Type": "audio/mpeg"})

    audio = OpenAITTS(api_key="k", base_url="https://example.test/v1", model="tts-1",
                      transport=httpx.MockTransport(handler)).speak("Konfirmasi. Diterima.", "v1")
    assert audio == b"ID3fake-mp3"


def test_tts_retries_5xx_then_succeeds():
    calls = {"n": 0}
    sleeps: list[float] = []

    def handler(request):
        calls["n"] += 1
        if calls["n"] < 2:
            return httpx.Response(500, json={"error": "boom"})
        return httpx.Response(200, content=b"ok")

    tts = OpenAITTS(api_key="k", base_url="https://example.test/v1", model="m",
                    transport=httpx.MockTransport(handler),
                    sleep=lambda s: sleeps.append(s))
    assert tts.speak("halo") == b"ok"
    assert calls["n"] == 2
    assert sleeps == [2]


def test_tts_all_5xx_raises_ttserror():
    def handler(request):
        return httpx.Response(503, json={"error": "down"})

    try:
        OpenAITTS(api_key="k", base_url="https://example.test/v1", model="m",
                  transport=httpx.MockTransport(handler)).speak("halo")
    except TTSError as exc:
        assert exc.status == 503
    else:
        raise AssertionError("harus TTSError")


def test_chat_returns_content():
    def handler(request):
        return httpx.Response(200, json={"choices": [{"message": {"content": "simple"}}]})

    chat = OpenAIChat(api_key="k", base_url="https://example.test/v1", model="router",
                      transport=httpx.MockTransport(handler))
    assert chat.chat("sys", "user?") == "simple"


def test_chat_all_5xx_raises_routererror():
    def handler(request):
        return httpx.Response(500, json={"error": "boom"})

    chat = OpenAIChat(api_key="k", base_url="https://example.test/v1", model="router",
                      transport=httpx.MockTransport(handler), sleep=lambda s: None)
    try:
        chat.chat("sys", "user?")
    except RouterError:
        pass
    else:
        raise AssertionError("harus RouterError")
