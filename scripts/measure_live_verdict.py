#!/usr/bin/env python3
"""Golden set F11: apakah frame hasil rung masih bisa dinilai (bukan hanya diangkut)?

Dua metrik, satu berkas data:

M1 (deterministik, tanpa API, default)
    Keputusan `precheck()` pada frame rung harus SAMA dengan keputusan pada resolusi penuh.
    Diukur dua kali: `raw` (precheck sekarang) dan `canon` (fokus dihitung pada 1024 px sisi
    panjang). Selisih keduanya adalah bukti bahwa ambang blur tidak invariant-skala.

M2 (opsional, `--with-vision`, memakai vision gateway terdaftar/P1 berbayar)
    Verdict + confidence pada frame rung dibandingkan dengan verdict resolusi penuh.

Usage:
    .venv/bin/python scripts/measure_live_verdict.py                 # M1 saja, tulis JSON
    .venv/bin/python scripts/measure_live_verdict.py --with-vision    # M1 + M2 (API nyata)
    .venv/bin/python scripts/measure_live_verdict.py --check          # exit 1 bila gate gagal
"""
from __future__ import annotations

import io
import json
import os
import statistics
import sys
from pathlib import Path

from PIL import Image, ImageOps

sys.path.insert(0, str(Path("kitchen-qc")))
from app.ml.m1_vision_qc import FOCUS_MIN, focus_score, precheck  # noqa: E402

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except ImportError:  # pragma: no cover
    pass

SOURCES = [
    "kitchen-qc/tests/fixtures/real_kitchen.jpg",
    "kitchen-qc/tests/fixtures/real.heic",
    "kitchen-qc/tests/fixtures/real2.heic",
    "kitchen-qc/tests/fixtures/bokeh.jpg",
]
CONDITIONS = [("full", None, None), ("L4", 960, 60), ("L3", 640, 75),
              ("L2", 640, 70), ("L1", 480, 60), ("L0a", 320, 55)]
CANON_PX = 1024
# Gate: pada rung yang boleh memberi verdict, tiap sumber harus
# (a) sama keputusannya dengan resolusi penuh, dan (b) punya margin >= 2x FOCUS_MIN.
MIN_MARGIN = 2.0
VERDICT_RUNGS = ("L4", "L3", "L2", "L1")   # L0a di luar: frame terlalu kecil
OUT = Path("docs/research/data/live-verdict-golden.json")


def encode(img: Image.Image, edge: int | None, quality: int | None) -> bytes:
    small = img.copy()
    if edge:
        small.thumbnail((edge, edge))
    buf = io.BytesIO()
    small.save(buf, "JPEG", quality=quality or 95, optimize=True)
    return buf.getvalue()


def focus_at_canon(img: Image.Image) -> float:
    w, h = img.size
    scale = CANON_PX / max(w, h)
    resized = img.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    gray = resized.convert("L")
    data = gray.get_flattened_data() if hasattr(gray, "get_flattened_data") else gray.getdata()
    return focus_score(list(data), *gray.size)


def main() -> int:
    with_vision = "--with-vision" in sys.argv
    vision = None
    if with_vision:
        from app.adapters.llm_vision import GatewayVision
        from app import store

        conn = store.connect()
        try:
            vision = GatewayVision.from_provider(conn)
        except Exception as exc:
            print(f"provider vision belum terdaftar/terkonfigurasi: {exc}", file=sys.stderr)
            return 2

    cases, baseline = [], {}
    for src in SOURCES:
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        for cond, edge, quality in CONDITIONS:
            raw = encode(img, edge, quality)
            frame = Image.open(io.BytesIO(raw)).convert("RGB")
            pre_raw = precheck(raw)
            canon_focus = focus_at_canon(frame)
            gray_raw = Image.open(io.BytesIO(raw)).convert("L")
            data_raw = gray_raw.get_flattened_data() if hasattr(gray_raw, "get_flattened_data") \
                else gray_raw.getdata()
            row = {"src": src, "cond": cond, "px": list(frame.size), "bytes": len(raw),
                   "focus_raw": round(focus_score(list(data_raw), *gray_raw.size), 3),
                   "precheck_raw_ok": pre_raw.ok,
                   "reasons_raw": list(pre_raw.reasons),
                   "focus_canon": round(canon_focus, 3),
                   "precheck_canon_ok": canon_focus >= FOCUS_MIN}
            cases.append(row)
            if cond == "full":
                baseline[src] = row
                if vision is not None and pre_raw.ok:
                    r = vision.classify(raw, "f11-golden")
                    row["verdict"], row["confidence"] = r.verdict, r.confidence
            elif vision is not None and pre_raw.ok and baseline[src].get("verdict"):
                r = vision.classify(raw, "f11-golden")
                row["verdict"], row["confidence"] = r.verdict, r.confidence

    # ---- M1: paritas keputusan vs resolusi penuh
    fails_raw, fails_canon, margins = [], [], []
    for row in cases:
        base = baseline[row["src"]]
        if row["precheck_raw_ok"] != base["precheck_raw_ok"]:
            fails_raw.append(f"{Path(row['src']).name}/{row['cond']}")
        if row["precheck_canon_ok"] != base["precheck_canon_ok"]:
            fails_canon.append(f"{Path(row['src']).name}/{row['cond']}")
        if row["cond"] in VERDICT_RUNGS and row["precheck_canon_ok"]:
            margins.append((row["src"], row["cond"], round(row["focus_canon"] / FOCUS_MIN, 2)))
    thin = [m for m in margins if m[2] < MIN_MARGIN]

    # ---- M2: stabilitas verdict
    pairs = []
    for row in cases:
        base = baseline[row["src"]]
        if row["cond"] != "full" and row.get("verdict") and base.get("verdict"):
            pairs.append((row["src"], row["cond"], base["verdict"], row["verdict"],
                          base["confidence"], row["confidence"]))
    same = [p for p in pairs if p[2] == p[3]]
    ratio = ([p[5] / p[4] for p in pairs if p[4]] or [0])

    print(f"FOCUS_MIN={FOCUS_MIN} · kanonik={CANON_PX}px · margin minimum={MIN_MARGIN}x\n")
    print(f"{'src':18s} {'cond':5s} {'focus_raw':>9s} {'focus_canon':>11s} {'raw':>5s} {'canon':>5s}")
    for row in cases:
        print(f"{Path(row['src']).name:18s} {row['cond']:5s} {str(row['focus_raw'] or '-'):>9s} "
              f"{row['focus_canon']:11.3f} {'PASS' if row['precheck_raw_ok'] else 'REJ':>5s} "
              f"{'PASS' if row['precheck_canon_ok'] else 'REJ':>5s}")
    print(f"\nM1 raw   : {len(fails_raw)} kasus menyimpang dari resolusi penuh "
          f"{fails_raw if fails_raw else ''}")
    print(f"M1 canon : {len(fails_canon)} kasus menyimpang {fails_canon if fails_canon else ''}")
    print(f"margin <{MIN_MARGIN}x di rung verdict: {len(thin)} {thin if thin else ''}")
    if pairs:
        print(f"M2 verdict: {len(same)}/{len(pairs)} sama · confidence ratio median "
              f"{statistics.median(ratio):.2f}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "method": "thumbnail(long_edge) -> JPEG optimize=True; focus via Laplacian "
                  "(raw) dan pada 1024 px sisi panjang (canon)",
        "focus_min": FOCUS_MIN, "canon_px": CANON_PX, "verdict_rungs": list(VERDICT_RUNGS),
        "sources": SOURCES, "cases": len(cases),
        "m1_raw_mismatch": fails_raw, "m1_canon_mismatch": fails_canon,
        "m1_thin_margin": thin,
        "m2_pairs": len(pairs), "m2_same_verdict": len(same),
        "m2_confidence_ratio_median": round(statistics.median(ratio), 3) if pairs else None,
        "rows": cases,
    }, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"\n{len(cases)} kasus -> {OUT}")

    ok = not fails_canon and not thin
    if pairs:
        ok = ok and len(same) == len(pairs)
    print("GATE:", "LULUS" if ok else "GAGAL")
    return 0 if ok or "--check" not in sys.argv else 1


if __name__ == "__main__":
    sys.exit(main())
