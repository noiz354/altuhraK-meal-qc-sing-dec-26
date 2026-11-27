"""Uji verdict nyata ke penyedia (aivokey).

Marker `live_model`: otomatis SKIP bila API key tidak valid atau tidak ada jaringan.
Test ini TIDAK boleh dihitung lulus — hanya boleh lulus atau dilewati. Lihat
`AGENTS.md` §7.3: test yang tidak bisa dijalankan dicatat "dilewati", bukan "lulus".
"""

import os

import pytest
from pathlib import Path

from app.adapters.aivokey_vision import AivokeyVision

FIXTURE_KITCHEN = Path(__file__).parent / "fixtures" / "real_kitchen.jpg"


@pytest.fixture
def fixture_kitchen_jpg() -> bytes:
    return FIXTURE_KITCHEN.read_bytes()


def _key_valid() -> bool:
    key = os.environ.get("AIVOKEY_API_KEY", "")
    if len(key) < 20:
        return False
    try:
        import urllib.request
        urllib.request.urlopen(
            urllib.request.Request(
                "https://api.aivokey.dev/v1/models",
                headers={"Authorization": f"Bearer {key}"},
            ),
            timeout=10,
        )
        return True
    except Exception:
        return False


@pytest.mark.live_model
def test_vision_nyata_memberi_verdict(fixture_kitchen_jpg):
    """Foto dapur nyata → model harus mengembalikan verdict + evidence."""
    if not _key_valid():
        pytest.skip("AIVOKEY_API_KEY tidak valid / tidak ada jaringan — dilewati")
    vision = AivokeyVision(api_key=os.environ["AIVOKEY_API_KEY"])
    result = vision.classify(fixture_kitchen_jpg, "f01-v0")
    assert result.verdict in ("PASS", "WARN", "FAIL")
    assert result.gate() == "auto"
    assert len(result.evidence) > 0
    assert result.model == "deepseek-v4.1-flash-1017"
