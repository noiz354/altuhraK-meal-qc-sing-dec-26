"""Test pertama repo: HMAC webhook (P3), kontrak AI (A1/A2), secret fail-closed.

Jalankan: .venv/bin/python -m pytest kitchen-qc/tests -q
"""
import subprocess
import sys
import time

sys.path.insert(0, "kitchen-qc")

from app import config, security  # noqa: E402
from app.ai_contract import AiResult  # noqa: E402


def test_valid_signature_ok():
    sig, ts = security.sign("s3cret", b'{"a":1}')
    assert security.verify(b'{"a":1}', sig, str(ts), secret="s3cret") == "ok"


def test_tampered_body_rejected():
    sig, ts = security.sign("s3cret", b'{"a":1}')
    assert security.verify(b'{"a":2}', sig, str(ts), secret="s3cret") == "invalid_signature"


def test_replay_rejected():
    old = int(time.time()) - config.HMAC_TOLERANCE_S - 10
    sig, _ = security.sign("s3cret", b"{}", old)
    assert security.verify(b"{}", sig, str(old), secret="s3cret") == "replay"


def test_missing_headers_rejected():
    assert security.verify(b"{}", None, None, secret="s3cret") == "invalid_signature"


def test_ai_gate_needs_evidence_and_confidence():
    assert AiResult("PASS", 0.95, ("photo://1",)).gate() == "auto"
    assert AiResult("PASS", 0.95, ()).gate() == "needs_review"          # A2
    assert AiResult("PASS", 0.40, ("photo://1",)).gate() == "needs_review"  # A1


def test_production_fails_closed_without_secrets():
    r = subprocess.run([sys.executable, "-c", "import sys; sys.path.insert(0,'kitchen-qc'); import app.config"],
                       env={"KC_ENV": "production", "DATABASE_URL": "postgresql://u:p@127.0.0.1:5432/none", "PATH": "/usr/bin:/bin"},
                       capture_output=True, text=True, cwd=".")
    assert r.returncode != 0 and "missing/weak secrets" in r.stderr
