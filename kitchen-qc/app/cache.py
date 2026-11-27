"""Cache Valkey — pengganti cache in-memory per proses (EV-2?).

Satu klien redis sync; dipakai untuk:
- Cache GET /v1/qc/live/policy (TTL 60s) & /v1/batches/{id} (TTL 30s)
- Cache flag /vu? Tidak — flag klien saja.

Semua operasi fail-open: bila Valkey tidak dapat dijangkau, cache miss.
"""
from __future__ import annotations

import json
import os
import time

class ValkeyCache:
    def __init__(self, host: str | None = None, port: int | None = None, db: int = 1):
        self.host = host or os.environ.get("VALKEY_HOST", "localhost")
        self.port = port or int(os.environ.get("VALKEY_PORT", "6379"))
        self.db = db
        self._client = None

    def _get_client(self):
        if self._client is None:
            try:
                import redis
                self._client = redis.Redis(host=self.host, port=self.port, db=self.db,
                                           socket_connect_timeout=0.2, socket_timeout=0.2,
                                           decode_responses=True)
            except Exception:
                self._client = False
        return self._client if self._client else None

    def get_json(self, key: str):
        c = self._get_client()
        if c is None:
            return None
        try:
            raw = c.get(key)
            return json.loads(raw) if raw else None
        except Exception:
            return None

    def set_json(self, key: str, value, ttl: int = 30) -> None:
        c = self._get_client()
        if c is None:
            return
        try:
            c.setex(key, ttl, json.dumps(value))
        except Exception:
            pass

# Singleton di level modul.
_cache: ValkeyCache | None = None

def get_cache() -> ValkeyCache:
    global _cache
    if _cache is None:
        _cache = ValkeyCache()
    return _cache
