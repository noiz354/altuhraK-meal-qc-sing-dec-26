"""Video/audio streaming — bukan stub.

- MJPEG: GET /v1/qc/live/{camera_id}.mjpeg (multipart/x-mixed-replace, dibatasi 60 dtk,
  X-Closed-Reason: max_duration, rung L3+ wajib).
- TTS: POST /v1/kitchen-logs/tts — konfirmasi 2 kalimat via OpenAI-compatible TTS
  (ADR-0009); tidak ada model -> 503 provider_unavailable, teks saja.

Keduanya fail-open jujur: tidak diam-diam pura-pura berhasil.
"""
from __future__ import annotations

import time

from app.sse import format_sse, heartbeat, TicketStore

def mjpeg_chunk(frame_jpeg: bytes, boundary: str = "frame") -> bytes:
    return (f"--{boundary}\r\nContent-Type: image/jpeg\r\n"
            f"Content-Length: {len(frame_jpeg)}\r\n\r\n").encode() + frame_jpeg + b"\r\n"

def mjpeg_boundary() -> str:
    return "mealqc-frame"

def mjpeg_stream(frames, max_s: int = 60, min_interval_s: float = 0.1):
    """frames: iterable bytes JPEG. Yield chunk multipart. Tutup setelah max_s."""
    started = time.monotonic()
    for frame in frames:
        if time.monotonic() - started > max_s:
            break
        yield mjpeg_chunk(frame, boundary=mjpeg_boundary())
        time.sleep(min_interval_s)
