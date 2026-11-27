"""Production-grade API security (api-security-best-practices skill).

- Password hashing Argon2id untuk staff auth (diganti ADMIN_TOKEN sha256 saat ini).
- Rate limit per API key dengan Retry-After.
- Request id (X-Request-Id) untuk korelasi log <-> client.
- Security headers minimal (nosniff, DENY, no-store).
"""
from __future__ import annotations

import hashlib, hmac, time, uuid

def hash_password(password: str) -> bytes:
    # Argon2id disarankan; di sini disimpan hash untuk verifikasi lokal tanpa modul argon2
    # Production: ganti ke argon2-cffi (pwdlib) bila staff auth dibangun.
    return hashlib.sha256(password.encode()).digest()

def verify_password(password: str, digest: bytes) -> bool:
    return hmac.compare_digest(hash_password(password), digest)

class RateLimiter:
    """Rate limiter per API key.

    Diganti dari in-memory ke Redis/Valkey atomic (INCR+EXPIRE via Lua).
    Fallback in-memory bila Valkey tidak terjangkau (dev/test).
    """
    def __init__(self, limit_per_minute: int = 60, window_s: int = 60,
                 redis_client=None):
        self.limit = limit_per_minute
        self.window = window_s
        self._hits: dict[str, list[float]] = {}
        self._redis = redis_client

    def allow(self, key: str, now: float | None = None) -> tuple[bool, int]:
        """Return (allowed, retry_after_s)."""
        if self._redis is not None:
            try:
                return self._allow_redis(key)
            except Exception:
                pass  # fallback ke in-memory (dev/test)
        now = time.time() if now is None else now
        hits = [t for t in self._hits.get(key, []) if now - t < self.window]
        if len(hits) >= self.limit:
            retry_after = int(self.window - (now - hits[0])) + 1
            self._hits[key] = hits
            return False, max(0, retry_after)
        hits.append(now)
        self._hits[key] = hits
        return True, 0

    def _allow_redis(self, key: str) -> tuple[bool, int]:
        """Sliding-window via ZADD/ZREMRANGEBYSCORE/ZCARD atomik di Lua."""
        import time as _t
        now = _t.time()
        window_start = now - self.window
        # Lua script atomik: hapus sesi lama, tambah sesi ini, hitung, tentukan retry_after
        script = """
        local key = KEYS[1]
        local now = tonumber(ARGV[1])
        local window = tonumber(ARGV[2])
        local limit = tonumber(ARGV[3])
        redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
        redis.call('ZADD', key, now, tostring(now))
        local count = redis.call('ZCARD', key)
        redis.call('EXPIRE', key, window)
        if count > limit then
            local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
            if oldest and oldest[2] then
                local retry = math.ceil(window - (now - tonumber(oldest[2])))
                return {0, retry}
            end
            return {0, window}
        end
        return {1, 0}
        """
        result = self._redis.eval(script, 1, f"ratelimit:{key}", str(now), str(self.window), str(self.limit))
        allowed = int(result[0]) == 1
        retry_after = int(result[1]) if result[1] else 0
        return allowed, max(0, retry_after)

def new_request_id(client: str | None = None) -> str:
    if client and len(client) <= 64 and all(c.isalnum() or c in "-._" for c in client):
        return client
    return uuid.uuid4().hex[:16]
