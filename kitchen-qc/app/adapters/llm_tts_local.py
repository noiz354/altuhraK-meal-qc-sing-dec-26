"""TTS lokal Piper (offline, gratis) — adapter registry F03 FR-2.

Model: ``id_ID-news_tts-medium`` (ONNX 62 MB, Bahasa Indonesia).
Sintesis lokal via ``onnxruntime`` provider Piper (offline, tanpa jaringan/key).
Dipilih via ``TTS_MODEL=local:piper <path-to-onnx>`` (default di .env.example).
"""
from __future__ import annotations

import os
import wave as _wav
from pathlib import Path

from .llm_tts import TTSError

DEFAULT_MODEL = "/data/piper/id_ID-news_tts-medium.onnx"
SAMPLE_RATE = 16000


def _wav_bytes(pcm: bytes, sample_rate: int = 16000, channels: int = 1) -> bytes:
    import io
    buf = io.BytesIO()
    with _wav.open(buf, "wb") as w:
        w.setnchannels(channels)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm)
    return buf.getvalue()


class LocalPiperTTS:
    """Piper ONNX lokal -> WAV 16 kHz mono. Tanpa jaringan, tanpa key."""

    def __init__(self, model_path: str | None = None, length_scale: float = 1.0) -> None:
        self.model_path = model_path or os.environ.get("PIPER_MODEL_PATH", DEFAULT_MODEL)
        self.length_scale = length_scale
        self._voice = None

    def _load(self):
        if self._voice is not None:
            return self._voice
        if not Path(self.model_path).exists():
            raise TTSError(f"piper_model_not_found:{self.model_path}", status=404)
        try:
            from piper import PiperVoice
        except Exception as exc:
            raise TTSError(f"piper_import_failed:{type(exc).__name__}", status=500) from exc
        try:
            self._voice = PiperVoice.load(self.model_path, use_cuda=False)
        except Exception as exc:
            raise TTSError(f"piper_load_failed:{type(exc).__name__}", status=500) from exc
        return self._voice

    def speak(self, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
        """Sintesis teks -> WAV bytes (16 kHz mono). Gagal -> TTSError."""
        voice = self._load()
        try:
            # API Piper 1.3.0: AudioChunk.audio_int16_bytes (PCM16 little-endian)
            audio_chunks = list(voice.synthesize(text.strip()[:500]))
        except Exception as exc:
            raise TTSError(f"piper_synthesize_failed:{type(exc).__name__}", status=500) from exc
        pcm = b"".join(chunk.audio_int16_bytes for chunk in audio_chunks)
        if not pcm or len(pcm) < 100:
            raise TTSError("piper_empty_audio", status=502)
        return _wav_bytes(pcm, sample_rate=SAMPLE_RATE, channels=1)


def from_env() -> LocalPiperTTS:
    """Bangun dari env: PIPER_MODEL_PATH atau TTS_MODEL=local:piper <path>."""
    model_path = os.environ.get("PIPER_MODEL_PATH", "")
    tts_model = os.environ.get("TTS_MODEL", "")
    if not model_path and tts_model and tts_model.lower().startswith("local:"):
        parts = tts_model.replace("local:piper", "", 1).strip().strip(",").strip()
        model_path = parts or DEFAULT_MODEL
    return LocalPiperTTS(model_path=model_path or None)
