import io

import pytest
from PIL import Image

from app.ai_contract import AiResult
from app.ml import m1_vision_qc as m1
from app.ml.m1_vision_qc import assess, dhash, precheck


def _encode(img: Image.Image, fmt: str, **kwargs) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format=fmt, **kwargs)
    return buf.getvalue()


def _flat(value: int = 128, size: int = 32) -> bytes:
    return _encode(Image.new("L", (size, size), value), "PNG")


def _texture(size: int = 32) -> bytes:
    raw = bytes((x * 37 + y * 91) % 256 for y in range(size) for x in range(size))
    return _encode(Image.frombytes("L", (size, size), raw), "PNG")


def _blocks(size: int = 64, block: int = 8) -> Image.Image:
    raw = bytes(255 if ((x // block) + (y // block)) % 2 else 0
                for y in range(size) for x in range(size))
    return Image.frombytes("L", (size, size), raw)


class FakeVision:
    def __init__(self, result: AiResult):
        self.result = result

    def classify(self, image_bytes: bytes, prompt_version: str) -> AiResult:
        return self.result


def test_uniform_gray_is_flagged_blur():
    pre = precheck(_flat(128))
    assert pre.ok is False
    assert pre.reasons == ("blur",)


def test_dark_image_is_flagged():
    pre = precheck(_flat(10))
    assert pre.ok is False
    assert "gelap" in pre.reasons


def test_texture_png_passes_precheck():
    assert precheck(_texture()).ok is True


def test_jpeg_is_accepted():
    assert precheck(_encode(_blocks(), "JPEG", quality=90)).ok is True


def test_heic_is_accepted():
    assert precheck(_encode(_blocks(), "HEIF", quality=90)).ok is True


def test_dhash_stable_under_resize():
    raw64 = bytes((x * 4) % 256 for _y in range(64) for x in range(64))
    raw32 = bytes((x * 8) % 256 for _y in range(32) for x in range(32))
    big = _encode(Image.frombytes("L", (64, 64), raw64), "PNG")
    small = _encode(Image.frombytes("L", (32, 32), raw32), "PNG")
    w1, h1, g1 = m1._load_gray(big)
    w2, h2, g2 = m1._load_gray(small)
    assert dhash(g1, w1, h1) == dhash(g2, w2, h2)


def test_pixel_limit_is_enforced(monkeypatch):
    monkeypatch.setattr(m1, "MAX_PIXELS", 100)
    with pytest.raises(ValueError, match="piksel"):
        precheck(_texture(32))


def test_unknown_format_is_rejected():
    with pytest.raises(ValueError, match="tidak didukung"):
        precheck(b"bukan gambar sama sekali")
        precheck(b"bukan gambar sama sekali")


def test_assess_short_circuits_bad_photo():
    result = assess(FakeVision(AiResult("PASS", 0.99, ("img:1",), "m", "v1")),
                    _flat(128), prompt_version="v1")
    assert result.verdict == "retake"
    assert result.evidence == ()
    assert result.gate() == "needs_review"


def test_assess_passes_through_when_ok():
    inner = AiResult("PASS", 0.90, ("img:1",), "deepseek-v4.1-flash-1017", "v1")
    result = assess(FakeVision(inner), _texture(), prompt_version="v1")
    assert result == inner
    assert result.gate() == "auto"
