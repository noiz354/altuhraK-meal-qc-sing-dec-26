"""Uji verdict nyata ke provider terdaftar (gateway kompatibel-OpenAI).

Marker `live_model`: otomatis SKIP bila env gateway tidak valid atau tidak
ada jaringan. Test ini TIDAK boleh dihitung lulus — hanya boleh lulus atau
dilewati. Lihat `AGENTS.md` §7.3: test yang tidak bisa dijalankan dicatat
"dilewati", bukan "lulus".
"""

import os

import pytest
from pathlib import Path

from app.adapters.llm_vision import GatewayVision

FIXTURE_KITCHEN = Path(__file__).parent / "fixtures" / "real_kitchen.jpg"


@pytest.fixture
def fixture_kitchen_jpg() -> bytes:
    return FIXTURE_KITCHEN.read_bytes()


def _gateway_ready() -> bool:
    base = os.environ.get("LLM_BASE_URL", "")
    key = os.environ.get("LLM_API_KEY", "")
    model = os.environ.get("VISION_MODEL", "")
    if not base or len(key) < 20 or not model:
        return False
    try:
        import urllib.request
        urllib.request.urlopen(
            urllib.request.Request(
                f"{base.rstrip('/')}/models",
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
    if not _gateway_ready():
        pytest.skip("LLM_BASE_URL/LLM_API_KEY/VISION_MODEL tidak valid / tidak ada jaringan — dilewati")
    vision = GatewayVision(api_key=os.environ["LLM_API_KEY"],
                           base_url=os.environ["LLM_BASE_URL"],
                           model=os.environ["VISION_MODEL"])
    result = vision.classify(fixture_kitchen_jpg, "f01-v0")
    assert result.verdict in ("PASS", "WARN", "FAIL")
    assert result.gate() == "auto"
    assert len(result.evidence) > 0
    assert result.model == os.environ["VISION_MODEL"]
