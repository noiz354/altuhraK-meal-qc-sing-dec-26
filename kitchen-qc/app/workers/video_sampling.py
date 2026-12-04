"""Durasi klip untuk validasi upload (POST /v1/qc/videos).

Hanya membaca header MP4 (`moov/mvhd`) tanpa dependensi. WebM/format lain tidak
dibaca di sini: kembalikan None, dan worker (compliance_job) yang menolak bila
durasi melebihi batas. Kontrak: None = tidak diketahui, bukan 0.
"""

_MP4_MAGIC = (b"ftyp", b"moov", b"mdat")


def _find(data: bytes, tag: bytes, start: int = 0, end: int | None = None) -> int:
    return data.find(tag, start, len(data) if end is None else end)


def video_duration(data: bytes) -> float | None:
    """Detik (float) bila terbaca dari mvhd; None bila bukan MP4 atau header rusak."""
    if len(data) < 32 or not any(data[4:8] == m for m in _MP4_MAGIC):
        return None
    # `mvhd` bukan box top-level: cari saja di seluruh header (aman, 4 byte unik).
    i = _find(data, b"mvhd")
    if i < 0:
        return None
    body = i + 4
    try:
        version = data[body]
        if version == 0:
            timescale = int.from_bytes(data[body + 12:body + 16], "big")
            duration = int.from_bytes(data[body + 16:body + 20], "big")
        elif version == 1:
            timescale = int.from_bytes(data[body + 20:body + 24], "big")
            duration = int.from_bytes(data[body + 24:body + 32], "big")
        else:
            return None
    except (IndexError, ValueError):
        return None
    if not timescale or duration in (0, 0xFFFFFFFF):
        return None
    return duration / timescale
