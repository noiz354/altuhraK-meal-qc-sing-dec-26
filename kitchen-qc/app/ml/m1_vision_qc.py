"""M1 — pre-gate foto (blur/gelap + dHash) dan adaptor vision QC.

Blur memakai fokus ternormalisasi kontras: energi gradien dibagi deviasi
kecerahan, sehingga foto dapur gelap tidak otomatis ditolak. Ambang berasal dari
kitchen-qc/tools/calibrate_blur.py (36 foto dapur vs 3 foto bokeh, 1024 px).
"""
from __future__ import annotations

import io
from typing import Protocol

import pillow_heif
from PIL import Image, ImageOps

from app import config
from app.ai_contract import AiResult

from app.ml.types import PrecheckResult

pillow_heif.register_heif_opener()

DARK_LUMA = 40.0        # OPEN-QUESTION (D2)
FOCUS_MIN = 1.545       # D2: blur-calibration.json (36 dapur min 2.457; 2 bokeh maks 0.971)
MAX_PIXELS = 25_000_000  # OPEN-QUESTION (D2): decode ditolak di atas ini
MAX_SIDE = 1024          # normalisasi agar metrik konsisten antar format


class VisionClient(Protocol):
    def classify(self, image_bytes: bytes, prompt_version: str) -> AiResult: ...


def _load_gray(data: bytes) -> tuple[int, int, list[int]]:
    """Pillow mendispatch PNG/JPEG/HEIC; HEIC aktif setelah register_heif_opener."""
    if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
        raise ValueError("file melebihi MAX_UPLOAD_MB")
    try:
        img = Image.open(io.BytesIO(data))
    except Exception as exc:
        raise ValueError("format gambar tidak didukung") from exc
    width, height = img.size
    if width * height > MAX_PIXELS:
        raise ValueError("piksel melebihi batas")
    img = ImageOps.exif_transpose(img)
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE))
    gray = img.convert("L")
    return gray.size[0], gray.size[1], list(gray.tobytes())


def _resize(gray: list[int], w: int, h: int, nw: int, nh: int) -> list[int]:
    return [gray[(y * h // nh) * w + (x * w // nw)] for y in range(nh) for x in range(nw)]


def dhash(gray: list[int], w: int, h: int) -> int:
    small = _resize(gray, w, h, 9, 8)
    bits = 0
    for y in range(8):
        for x in range(8):
            bits = (bits << 1) | int(small[y * 9 + x] > small[y * 9 + x + 1])
    return bits


def focus_score(gray: list[int], w: int, h: int, nw: int | None = None, nh: int | None = None) -> float:
    """E[|grad|^2] / (E|I-128| + 1): tinggi = tajam, rendah = blur/low-texture."""
    if nw is None or nh is None:
        nw, nh = w, h
    if nw < 3 or nh < 3:
        return 0.0
    src = gray if (nw, nh) == (w, h) else _resize(gray, w, h, nw, nh)
    energy = contrast = 0.0
    n = 0
    for y in range(1, nh - 1):
        for x in range(1, nw - 1):
            gx = src[y * nw + x + 1] - src[y * nw + x - 1]
            gy = src[(y + 1) * nw + x] - src[(y - 1) * nw + x]
            energy += gx * gx + gy * gy
            contrast += abs(src[y * nw + x] - 128)
            n += 1
    return energy / n / (contrast / n + 1e-9)


def _focus_at_norm(img, norm: int = MAX_SIDE) -> float:
    """Fokus pada sisi panjang `norm` px via perbesaran LANCZOS (FR-9/A11).

    Metrik tidak invariant-skala: bila dihitung pada sisi kecil, bokeh naik
    dan lolos threshold (bokeh 320 px -> 4,87). Perbesaran ke sisi kanonis
    membuat hasil sama untuk semua ukuran asli (bokeh -> 0,61-0,84).
    """
    gray = img.convert("L")
    w, h = gray.size
    side = max(w, h)
    nw, nh = w, h
    if side != norm:
        nw = max(3, round(w * norm / side))
        nh = max(3, round(h * norm / side))
    return focus_score(list(gray.tobytes()), w, h, nw, nh)


def precheck(image_bytes: bytes) -> PrecheckResult:
    w, h, gray = _load_gray(image_bytes)
    reasons = []
    if sum(gray) / len(gray) < DARK_LUMA:
        reasons.append("gelap")
    if _focus_at_norm(_from_gray(gray, w, h)) < FOCUS_MIN:
        reasons.append("blur")
    return PrecheckResult(ok=not reasons, reasons=tuple(reasons), dhash=dhash(gray, w, h))


def _from_gray(gray: list[int], w: int, h: int):
    return Image.frombytes("L", (w, h), bytes(gray))


def assess(client: VisionClient, image_bytes: bytes, *, prompt_version: str) -> AiResult:
    """Penilaian foto: VLM yang memutuskan; precheck hanya advisory (2026-12-04).

    Sebelumnya hasil precheck (blur/gelap) langsung menjadi verdict `retake`
    tanpa memanggil model, sehingga foto low-texture (wajah, latar polos) divonis
    tanpa pernah dinilai. Sekarang alasan precheck tidak dipakai untuk memvonis;
    pemanggil tetap bisa menampilkan `precheck().reasons` sebagai catatan.
    """
    return client.classify(image_bytes, prompt_version)
