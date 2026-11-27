"""Pola E — verifikasi HMAC webhook cold chain."""
from __future__ import annotations

import hashlib, hmac, time

def sign(secret: str, raw: bytes) -> str:
    return "sha256=" + hmac.new(secret.encode(), raw, hashlib.sha256).hexdigest()

def verify(secret: str, raw: bytes, signature: str, timestamp: int,
           now: int | None = None, tolerance: int = 300) -> bool:
    if now is None:
        now = int(time.time())
    if abs(now - timestamp) > tolerance:
        return False
    expected = sign(secret, raw)
    return hmac.compare_digest(expected, signature)

def suhu_pelanggaran(suhu_c: float, dingin_max: float = 8.0, hangat_min: float = 60.0) -> bool:
    return suhu_c > dingin_max or suhu_c < hangat_min
