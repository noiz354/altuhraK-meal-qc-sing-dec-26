"""P2 — Sintesis teks-ke-suara konfirmasi (F03 FR-2, ADR-0009).

TTS lewat adapter OpenAI-compatible (OpenRouter/OpenAI). 2 kalimat konfirmasi
per batch ("Konfirmasi. Diterima, antrean …" — teks lengkap dari pemanggil).
Kegagalan provider -> TTSError (pemanggil fail-open ke teks saja, P6).
"""
from __future__ import annotations

from app.adapters.openai_tts import TTSError, OpenAITTS


def speak(text: str, prompt_version: str = "f03-tts-v1") -> bytes:
    """Sintesis satu teks konfirmasi; adapter di-inject agar bisa di-mock di test."""
    client = OpenAITTS.from_config()
    return client.speak(text, prompt_version)


def speak_with(client: OpenAITTS, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
    return client.speak(text, prompt_version)


__all__ = ["speak", "speak_with", "OpenAITTS", "TTSError"]
