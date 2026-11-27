#!/usr/bin/env python3
"""Ukur ukuran JPEG per rung F11 dari foto fixture nyata, lalu cek anggaran.

Golden set F11 (bukan verdict): satu kasus = satu (foto, rung). Yang diuji adalah
`est_bytes <= budget_bytes`, dengan `est_bytes` = **maksimum terukur**, bukan median —
satu frame kebesaran = satu 413 + satu penurunan rung.

Usage:
    .venv/bin/python scripts/measure_live_frame_sizes.py          # tulis JSON
    .venv/bin/python scripts/measure_live_frame_sizes.py --check  # gagal bila ada rung melebihi anggaran
"""
from __future__ import annotations

import io
import json
import statistics
import sys
from pathlib import Path

from PIL import Image, ImageOps

try:  # HEIC fixture butuh opener; sudah dipanggil m1 di aplikasi
    import pillow_heif

    pillow_heif.register_heif_opener()
except ImportError:  # pragma: no cover
    pass

# (id, min_kbps, interval_s, long_edge, quality) — sumber tunggal angka kebijakan
RUNGS = [
    ("L4", 800, 5, 960, 60),
    ("L3", 256, 10, 640, 75),
    ("L2", 128, 20, 640, 70),
    ("L1", 64, 20, 480, 60),
    ("L0a", 32, 20, 320, 55),
]
FIXTURES = [
    "kitchen-qc/tests/fixtures/real_kitchen.jpg",
    "kitchen-qc/tests/fixtures/real.heic",
    "kitchen-qc/tests/fixtures/real2.heic",
    "kitchen-qc/tests/fixtures/bokeh.jpg",
]
OUT = Path("docs/research/data/live-frame-sizes.json")
BUDGET_RATIO = 0.30


def budget_bytes(min_kbps: int, interval_s: int) -> int:
    """Ruang per frame: 30% uplink × interval. Sama dengan F11-CLIENT-ADAPTATION §1."""
    return int(BUDGET_RATIO * (min_kbps * 1000 / 8) * interval_s)


def encode(img: Image.Image, edge: int, quality: int) -> tuple[int, tuple[int, int]]:
    small = img.copy()
    small.thumbnail((edge, edge))
    buf = io.BytesIO()
    small.save(buf, "JPEG", quality=quality, optimize=True)
    return len(buf.getvalue()), small.size


def main() -> int:
    rows = []
    for path in FIXTURES:
        img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        for rid, _kbps, _iv, edge, quality in RUNGS:
            size, px = encode(img, edge, quality)
            rows.append({"src": path, "src_px": list(img.size), "rung": rid,
                         "long_edge": edge, "quality": quality,
                         "bytes": size, "px": list(px)})

    summary, failed = [], 0
    for rid, kbps, iv, edge, quality in RUNGS:
        vals = [r["bytes"] for r in rows if r["rung"] == rid]
        est, budget = max(vals), budget_bytes(kbps, iv)
        ok = est <= budget
        failed += 0 if ok else 1
        summary.append({"rung": rid, "min_kbps": kbps, "interval_s": iv,
                        "long_edge": edge, "quality": quality,
                        "est_bytes": est, "median_bytes": int(statistics.median(vals)),
                        "budget_bytes": budget,
                        "pct_of_budget": round(100 * est / budget),
                        "ok": ok})
        print(f"{rid:4s} {edge:4d}px q{quality} median={int(statistics.median(vals)):6d} "
              f"max={est:6d} budget={budget:6d} {round(100 * est / budget):3d}% "
              f"{'OK' if ok else 'BUST'}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "method": "Pillow JPEG optimize=True, thumbnail(long_edge), exif_transpose",
        "fixtures": FIXTURES, "cases": len(rows),
        "note": "4 foto fixture (2 dapur, 1 potret, 1 bokeh) — bukan foto SPPG lapangan",
        "l0b": {"long_edge": 320, "quality": 55, "est_bytes": max(
                    r["bytes"] for r in rows if r["rung"] == "L0a"),
                "interval_s": 0, "note": "tidak ada capture otomatis; hanya antrean"},
        "summary": summary, "rows": rows,
    }, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"\n{len(rows)} kasus -> {OUT}")
    if failed:
        print(f"GAGAL: {failed} rung melebihi anggaran", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
