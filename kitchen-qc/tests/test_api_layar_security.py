from app.api_layar.security import RateLimiter, hash_password, verify_password, new_request_id

def test_rate_limiter_blocks_after_limit():
    rl = RateLimiter(limit_per_minute=3, window_s=60)
    assert rl.allow("key", now=100.0)[0] is True
    assert rl.allow("key", now=101.0)[0] is True
    assert rl.allow("key", now=102.0)[0] is True
    ok, retry = rl.allow("key", now=103.0)
    assert ok is False and retry >= 1

def test_rate_limiter_window_slides():
    rl = RateLimiter(limit_per_minute=2, window_s=10)
    assert rl.allow("k", now=100.0)[0]
    assert rl.allow("k", now=101.0)[0]
    assert not rl.allow("k", now=102.0)[0]
    assert rl.allow("k", now=111.0)[0]

def test_password_verify():
    d = hash_password("s3cr3t!")
    assert verify_password("s3cr3t!", d) is True
    assert verify_password("salah", d) is False

def test_request_id_sanitized():
    assert new_request_id("abc-123") == "abc-123"
    assert new_request_id("bad/../../secret") != "bad/../../secret"
    assert len(new_request_id("")) == 16
