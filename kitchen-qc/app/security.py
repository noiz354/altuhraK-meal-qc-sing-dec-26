"""P3: HMAC-SHA256 + anti-replay 300 dtk untuk semua webhook masuk/keluar."""
import hashlib
import hmac
import time

import httpx

from . import config


def sign(secret: str, raw_body: bytes, ts: int | None = None) -> tuple[str, int]:
    ts = int(time.time()) if ts is None else ts
    mac = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return f"sha256={mac}", ts


def verify(raw_body: bytes, signature: str | None, timestamp: str | None,
           secret: str | None = None, now: float | None = None) -> str:
    """Kembalikan 'ok' | 'invalid_signature' | 'replay'."""
    secret = secret or config.WEBHOOK_SECRET
    if not signature or not timestamp:
        return "invalid_signature"
    try:
        ts = int(timestamp)
    except ValueError:
        return "invalid_signature"
    now = time.time() if now is None else now
    if abs(now - ts) > config.HMAC_TOLERANCE_S:
        return "replay"
    expect, _ = sign(secret, raw_body, ts)
    if not hmac.compare_digest(expect, signature):
        return "invalid_signature"
    return "ok"


def send_webhook(payload: bytes, url: str | None = None, secret: str | None = None,
                 attempts: int = 3) -> bool:
    """Kirim webhook bertanda tangan (P3); retry 3x (P6) lalu False = antre manual."""
    url = url or config.WEBHOOK_OUT_URL
    if not url:
        return False
    sig, ts = sign(secret or config.WEBHOOK_SECRET, payload, None)
    headers = {"X-Signature": sig, "X-Timestamp": str(ts), "Content-Type": "application/json"}
    for _ in range(attempts):
        try:
            r = httpx.post(url, content=payload, headers=headers, timeout=10.0)
            if r.status_code < 300:
                return True
        except httpx.HTTPError:
            pass
    return False
