"""TTS cloud pilihan: OpenRouter SSE pcm16 + Google kompatibel-OpenAI.

Pola registry (P1): tanpa hardcode vendor di api.py. Dipilih via TTS_MODEL:
 - ``openrouter:openai/gpt-audio-mini`` -> SSE /chat/completions pcm16 -> WAV 16k (resample 24k)
 - ``google`` -> gateway kompatibel-OpenAI (sudah gateway dasar; modul ini hanya pcm16->wav)
Test memakai httpx.MockTransport; tidak menyentuh jaringan.
"""
from __future__ import annotations

import base64
import json
import time

import httpx

from app import config

from .llm_tts import TTSError


def pcm16_to_wav(pcm: bytes, sample_rate: int = 24000) -> bytes:
    """PCM16 mono -> WAV (tetap 16-bit; rate asli provider, endpoint mengukur durasi)."""
    import io
    import wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm)
    return buf.getvalue()


def resample_24k_to_16k(pcm: bytes) -> bytes:
    """Linear interp 24k -> 16k mono PCM16 (tanpa lib; pola Nurby audio.py)."""
    if not pcm:
        return b""
    import array
    src = array.array("h")
    src.frombytes(pcm)
    ratio = 24000 / 16000
    out_len = max(1, int(len(src) / ratio))
    out = array.array("h", bytes(out_len * 2))
    last = len(src) - 1
    for i in range(out_len):
        pos = i * ratio
        left = int(pos)
        if left >= last:
            out[i] = src[last]
            continue
        frac = pos - left
        out[i] = int(src[left] + (src[left + 1] - src[left]) * frac)
    return out.tobytes()


class OpenRouterTTS:
    """OpenRouter openai/gpt-audio-mini: POST /chat/completions stream pcm16 -> WAV 16k."""

    def __init__(self, api_key: str | None = None, base_url: str | None = None,
                 model: str = "openai/gpt-audio-mini", voice: str = "alloy",
                 timeout: float = 60.0, transport: httpx.BaseTransport | None = None,
                 sleep=time.sleep) -> None:
        self.api_key = api_key or config.OPENROUTER_API_KEY
        self.base_url = (base_url or config.OPENROUTER_BASE_URL).rstrip("/")
        self.model = model
        self.voice = voice or config.TTS_VOICE
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    def speak(self, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
        """Sintesis via SSE pcm16; kembalikan WAV 16kHz mono. Gagal -> TTSError."""
        if not self.api_key:
            raise TTSError("openrouter_missing_api_key", status=401)
        payload = {
            "model": self.model,
            "stream": True,
            "modalities": ["text", "audio"],
            "audio": {"voice": self.voice, "format": "pcm16"},
            "messages": [{"role": "user",
                          "content": text.strip()[:500]}],
        }
        last_status: int | None = None
        for attempt in range(2):
            try:
                audio_b64 = ""
                with self._client.stream(
                        "POST", f"{self.base_url}/chat/completions",
                        headers={"Authorization": f"Bearer {self.api_key}",
                                 "Content-Type": "application/json"},
                        json=payload) as resp:
                    if resp.status_code >= 400:
                        last_status = resp.status_code
                        if resp.status_code >= 500 and attempt == 0:
                            self._sleep(1)
                            continue
                        body = resp.read()[:300].decode("utf-8", "ignore")
                        raise TTSError(f"openrouter_http_{resp.status_code}:{body[:80]}",
                                       status=resp.status_code)
                    for line in resp.iter_lines():
                        if not line.startswith("data:"):
                            continue
                        data = line[5:].strip()
                        if data in ("", "[DONE]"):
                            if data == "[DONE]":
                                break
                            continue
                        try:
                            chunk = json.loads(data)
                        except ValueError:
                            continue
                        delta = (chunk.get("choices") or [{}])[0].get("delta") or {}
                        aud = delta.get("audio") or {}
                        if isinstance(aud, dict) and aud.get("data"):
                            audio_b64 += aud["data"]
                if not audio_b64:
                    raise TTSError("openrouter_empty_audio", status=502)
                pcm24 = base64.b64decode(audio_b64)
                pcm16 = resample_24k_to_16k(pcm24)
                return pcm16_to_wav(pcm16, sample_rate=16000)
            except TTSError:
                raise
            except (httpx.HTTPError, ValueError) as exc:
                last_status = None
                if attempt == 0:
                    self._sleep(1)
                    continue
                raise TTSError(f"openrouter_transport:{type(exc).__name__}",
                               status=last_status) from exc
        raise TTSError("openrouter_gagal", status=last_status)


def google_tts_client():
    """Google kompatibel-OpenAI sudah lewat GatewayTTS dasar; kembalikan hint model."""
    return config.GOOGLE_TTS_MODEL
