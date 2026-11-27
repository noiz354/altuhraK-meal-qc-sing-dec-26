"""Test cache Valkey + rate limiter Redis — tanpa jaringan.

Semua test pakai fake redis atau tanpa Valkey (fallback in-memory).
"""
from app.cache import ValkeyCache
from app.api_layar.security import RateLimiter

class FakeRedis:
    def __init__(self):
        self.store = {}
    def get(self, key):
        return self.store.get(key)
    def setex(self, key, ttl, value):
        self.store[key] = value
        return True
    def eval(self, script, numkeys, *args):
        # Simulasi sliding-window sederhana
        key = args[0]
        count = self.store.get(key, "0")
        try:
            c = int(count)
        except Exception:
            c = 0
        c += 1
        self.store[key] = str(c)
        return [1, 0] if c <= 2 else [0, 5]

def test_cache_roundtrip():
    fake = FakeRedis()
    cache = ValkeyCache()
    cache._client = fake
    cache.set_json("k1", {"a": 1}, ttl=30)
    assert cache.get_json("k1") == {"a": 1}
    assert cache.get_json("missing") is None

def test_cache_failopen_without_redis():
    cache = ValkeyCache()
    cache._client = False
    assert cache.get_json("any") is None
    cache.set_json("any", {"x": 1})  # tidak crash

def test_limiter_redis_allow():
    fake = FakeRedis()
    limiter = RateLimiter(limit_per_minute=2, window_s=60, redis_client=fake)
    allowed, retry = limiter.allow("key1")
    assert allowed is True

def test_limiter_inmemory_fallback():
    limiter = RateLimiter(limit_per_minute=2, window_s=60, redis_client=None)
    a1, _ = limiter.allow("k2")
    a2, _ = limiter.allow("k2")
    a3, retry = limiter.allow("k2")
    assert a1 and a2 and not a3 and retry >= 0
