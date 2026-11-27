from io import BytesIO
from pathlib import Path

import pytest
from PIL import Image

from app.ml.m1_vision_qc import _load_gray, precheck

FIXTURES = Path(__file__).parent / "fixtures"
HEIC_DIR = FIXTURES / "heic"


def _blocks(size: int = 64, block: int = 8) -> Image.Image:
    raw = bytes(255 if ((x // block) + (y // block)) % 2 else 0
                for y in range(size) for x in range(size))
    return Image.frombytes("L", (size, size), raw)


def _jpeg(img: Image.Image, **kwargs) -> bytes:
    buf = BytesIO()
    img.save(buf, format="JPEG", **kwargs)
    return buf.getvalue()


def test_real_heic_decodes_and_passes():
    data = (FIXTURES / "real.heic").read_bytes()
    w, h, gray = _load_gray(data)
    assert len(gray) == w * h
    assert max(w, h) <= 1024
    assert precheck(data).ok is True


def test_second_heic_sample_decodes_and_passes():
    data = (FIXTURES / "real2.heic").read_bytes()
    w, h, gray = _load_gray(data)
    assert len(gray) == w * h
    assert precheck(data).ok is True


def test_bokeh_photo_is_flagged_blur():
    pre = precheck((FIXTURES / "bokeh.jpg").read_bytes())
    assert pre.ok is False
    assert "blur" in pre.reasons


def test_real_kitchen_jpeg_decodes_and_passes():
    data = (FIXTURES / "real_kitchen.jpg").read_bytes()
    w, h, gray = _load_gray(data)
    assert len(gray) == w * h
    assert precheck(data).ok is True


def test_progressive_jpeg_decodes():
    data = _jpeg(_blocks(), quality=90, progressive=True)
    assert precheck(data).ok is True


def test_cmyk_jpeg_decodes():
    data = _jpeg(_blocks().convert("RGB").convert("CMYK"), quality=90)
    assert precheck(data).ok is True


def test_exif_orientation_is_applied():
    raw = bytes((x * 37 + y * 91) % 256 for y in range(20) for x in range(40))
    img = Image.frombytes("L", (40, 20), raw)
    exif = Image.Exif()
    exif[0x0112] = 6  # rotate 90 CW
    data = _jpeg(img, quality=90, exif=exif)
    w, h, _ = _load_gray(data)
    assert (w, h) == (20, 40)


@pytest.mark.parametrize("path", sorted(HEIC_DIR.glob("*.heic")))
def test_ingested_heic_folder_decodes(path):
    w, h, gray = _load_gray(path.read_bytes())
    assert len(gray) == w * h
