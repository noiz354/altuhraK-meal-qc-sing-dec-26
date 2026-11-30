"""F11 live pantau: helper kamera dan frame (AT-07 Slice 1).

Satu pintu untuk: membaca QC_CAMERAS (sudah diparse di config), validasi
id kamera, dan klasifikasi frame (JPEG magic bytes, batas ukuran). Tanpa
inferensi: modul ini tidak mengimpor pustaka deteksi/penilaian orang
(AC-6/AC-14). Masking tidak ada di AT-07 (defer/konfirmasi F40).
"""
from __future__ import annotations

import io
import os
import re

from PIL import Image, ImageDraw

from app import config

_CAM_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$")


def camera_specs() -> dict:
    """{camera_id: spec-asli} dari config.QC_CAMERAS (dict atau string URL)."""
    data = getattr(config, "QC_CAMERAS", {}) or {}
    return data if isinstance(data, dict) else {}


def camera_urls() -> dict[str, str]:
    """{camera_id: url} — hanya URL string dari konfigurasi (anti-SSRF)."""
    out: dict[str, str] = {}
    for cid, spec in camera_specs().items():
        if isinstance(spec, str):
            out[cid] = spec
        elif isinstance(spec, dict) and isinstance(spec.get("url"), str):
            out[cid] = spec["url"]
    return out


def valid_camera_id(camera_id: str) -> bool:
    """Id kamera aman: tanpa traversal, tanpa pemisah path, tidak terlalu panjang."""
    return bool(_CAM_ID_RE.match(camera_id or ""))


def camera_mask(camera_id: str, w: int, h: int) -> list[tuple[int, int, int, int]]:
    """DEPRECATED/DEFER (F40): masking tidak diputuskan di AT-07.

    Kembali kosong supaya pemanggil lama tidak pecah; jangan diandalkan.
    Keputusan: masking adalah ranah F40 yang tidak disentuh AT-07.
    """
    return []


def apply_mask(jpeg_bytes: bytes, camera_id: str, quality: int = 70) -> tuple[bytes, int, int]:
    """Passthrough tanpa masking (defer F40). Hanya resize/re-encode."""
    with Image.open(io.BytesIO(jpeg_bytes)) as img:
        img = img.convert("RGB")
        w, h = img.size
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=quality)
        return buf.getvalue(), w, h


def resize_jpeg(jpeg_bytes: bytes, w: int, q: int) -> tuple[bytes, int, int]:
    """Perkecil sisi panjang ke `w` (kelipatan 16 sudah divalidasi pemanggil)."""
    with Image.open(io.BytesIO(jpeg_bytes)) as img:
        img.thumbnail((w, w))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=q)
        return buf.getvalue(), img.size[0], img.size[1]


def is_jpeg(data: bytes) -> bool:
    """Magic bytes JPEG (FFD8FF … FFD9): Content-Type kamera tidak dipercaya."""
    return data[:3] == b"\xff\xd8\xff" and data[-2:] == b"\xff\xd9"


def frame_too_large(data: bytes) -> bool:
    return len(data) > config.LIVE_FRAME_MAX_KB * 1024


def storage_path(frame_id: str) -> str:
    """Path berkas penyimpanan frame (per-tenant: di bawah LIVE_MEDIA_DIR)."""
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    root = os.environ.get("LIVE_MEDIA_DIR") or os.path.join(base, "..", "data", "live-frames")
    root = os.path.normpath(root)
    path = os.path.normpath(os.path.join(root, f"{frame_id}.jpg"))
    if os.path.dirname(path) != root:
        raise ValueError("frame_id tidak valid")
    return path


__all__ = [
    "apply_mask", "camera_mask", "camera_specs", "camera_urls",
    "frame_too_large", "is_jpeg", "resize_jpeg", "storage_path", "valid_camera_id",
]
