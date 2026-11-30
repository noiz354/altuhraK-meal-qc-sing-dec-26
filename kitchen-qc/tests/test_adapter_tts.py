"""AT-04 adapter TTS: Piper lokal offline + OpenRouter SSE pcm16 + Google hint.

Semua test memakai MockTransport / model lokal nyata bila tersedia; tidak menyentuh
jaringan bila stub. Piper nyata hanya jalan bila onnx + model ada di disk.
"""
import os
import wave

import httpx
import pytest

from app.adapters.llm_tts_local import LocalPiperTTS, from_env as local_from_env
from app.adapters.llm_tts_cloud import OpenRouterTTS, pcm16_to_wav, resample_24k_to_16k
from app.adapters.llm_tts import TTSError

MODEL = "/tmp/id-pi.onnx"


def _wav_frames(wav: bytes):
    import io
    with wave.open(io.BytesIO(wav)) as w:
        return w.getframerate(), w.getnchannels(), w.getnframes()


def test_piper_model_missing_raises_tts_error():
    t = LocalPiperTTS(model_path="/tmp/tidak-ada.onnx")
    with pytest.raises(TTSError):
        t.speak("Tercatat suhu delapan derajat. Catatan sudah disimpan.")


@pytest.mark.skipif(not os.path.exists(MODEL), reason="model Piper nyata tidak ada di disk")
def test_piper_local_speak_returns_wav():
    wav = LocalPiperTTS(model_path=MODEL).speak(
        "Tercatat suhu delapan derajat. Catatan sudah disimpan.", "f03-tts-v1")
    rate, ch, frames = _wav_frames(wav)
    assert wav[:4] == b"RIFF"
    assert rate == 16000 and ch == 1 and frames > 0
    assert 0 < frames / rate <= 15  # ≤ TTS_MAX_AUDIO_MS


def test_openrouter_sse_pcm16_to_wav():
    import base64, json
    pcm = b"\x01\x00" * 48000  # 2 dtk @24k
    b64 = base64.b64encode(pcm).decode()

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        assert body["stream"] is True and body["audio"]["format"] == "pcm16"
        lines = [
            'data: {"choices":[{"delta":{"audio":{"data":"' + b64[:500] + '"}}}]}',
            'data: {"choices":[{"delta":{"audio":{"data":"' + b64[500:] + '"}}}]}',
            "data: [DONE]",
        ]
        return httpx.Response(200, text="\n".join(lines))

    t = OpenRouterTTS(api_key="k", transport=httpx.MockTransport(handler), sleep=lambda _s: None)
    wav = t.speak("Tercatat suhu delapan derajat. Catatan sudah disimpan.")
    rate, ch, frames = _wav_frames(wav)
    assert rate == 16000 and ch == 1 and frames > 0


def test_resample_pcm16_helpers():
    pcm24 = b"\x00\x00" * 24000  # 1 dtk @24k
    assert len(resample_24k_to_16k(pcm24)) == 32000  # 1 dtk @16k = 16000 sampel *2
    assert len(pcm16_to_wav(pcm24, 24000)) > len(pcm24)  # header WAV
