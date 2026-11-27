"""Adapter TTS OpenAI-compatible (F03 FR-2) — konfirmasi 2 kalimat via provider.

Provider: OpenRouter / OpenAI-compatible ([OI]) — DIPILIH via env
``TTS_BASE_URL``/``TTS_API_KEY``/``TTS_MODEL`` (ADR-0009). Test memakai
httpx.MockTransport; tidak menyentuh jaringan. 5xx di-retry 2x lalu
``TTSError`` — pemanggil wajib fail-open (teks saja, tanpa audio).
"""
from __future__ import annotations

import time

import httpx

from app import config


class TTSError(RuntimeError):
    """TTS gagal setelah retry."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


class OpenAITTS:
    """Client TTS [OI]-compatible (OpenRouter/OpenAI atau setara)."""

    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 voice: str | None = None, timeout: float = 60.0,
                 transport: httpx.BaseTransport | None = None, sleep=time.sleep) -> None:
        self.api_key = api_key
        self.base_url = (base_url or config.TTS_BASE_URL).rstrip("/")
        self.model = model or config.TTS_MODEL
        self.voice = voice or config.TTS_VOICE
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_config(cls) -> "OpenAITTS":
        return cls(api_key=config.TTS_API_KEY)

    def speak(self, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
        """Sintesis audio; kembalikan bytes audio (format tergantung model).

        ``prompt_version`` dicatat pemanggil; adapter return murni bytes.
        """
        last_error = ""
        last_status: int | None = None
        payload = {"model": self.model, "input": text[:500], "voice": self.voice}
        for attempt in range(3):
            try:
                response = self._client.post(
                    f"{self.base_url}/audio/speech",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=payload)
                if response.status_code >= 500:
                    last_error = f"http_{response.status_code}"
                    last_status = response.status_code
                    if attempt < 2:
                        self._sleep(2 if attempt == 0 else 6)
                        continue
                    break
                response.raise_for_status()
                return response.content
            except (httpx.HTTPError, ValueError) as exc:
                last_error = type(exc).__name__
                break
        raise TTSError(last_error or "tts_gagal", status=last_status)
