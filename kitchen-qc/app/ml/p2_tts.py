"""P2 — Sintesis teks-ke-suara konfirmasi (F03 FR-2).

TTS lewat provider TTS terdaftar (kompatibel-OpenAI). 2 kalimat konfirmasi
per batch ("Konfirmasi. Diterima, antrean …" — teks lengkap dari pemanggil).
Kegagalan provider -> TTSError (pemanggil fail-open ke teks saja, P6).
"""
from __future__ import annotations

from app.adapters.llm_tts import TTSError, GatewayTTS


def speak(conn, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
    """Sintesis satu teks konfirmasi lewat provider TTS terdaftar."""
    client = GatewayTTS.from_provider(conn)
    return client.speak(text, prompt_version)


def speak_with(client: GatewayTTS, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
    return client.speak(text, prompt_version)


__all__ = ["speak", "speak_with", "GatewayTTS", "TTSError"]
