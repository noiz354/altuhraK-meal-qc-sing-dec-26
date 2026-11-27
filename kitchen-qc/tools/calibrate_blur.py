"""Kalibrasi ambang blur M1 dari folder berlabel — bukan angka pilihan.

Pemakaian:
    .venv/bin/python kitchen-qc/tools/calibrate_blur.py \
        --sharp assets/5-foto-foto-kafe-dapur-kota-desa \
        --blur assets/8-foto-blur-bokeh \
        --out kitchen-qc/tests/fixtures/blur-calibration.json
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.ml.m1_vision_qc import _load_gray, focus_score  # noqa: E402


def _scores(folder: str, exclude: tuple[str, ...] = ()) -> list[dict]:
    rows = []
    paths = sorted(glob.glob(os.path.join(folder, "*.jpg")) + glob.glob(os.path.join(folder, "*.jpeg")))
    for path in paths:
        if os.path.basename(path) in exclude:
            rows.append({"file": os.path.basename(path), "excluded": True})
            continue
        try:
            w, h, gray = _load_gray(open(path, "rb").read())
        except ValueError as exc:
            rows.append({"file": os.path.basename(path), "skipped": str(exc)})
            continue
        rows.append({"file": os.path.basename(path), "focus": round(focus_score(gray, w, h), 3)})
    return rows


def calibrate(sharp: str, blur: str, exclude: tuple[str, ...] = ()) -> dict:
    sharp_rows = _scores(sharp)
    blur_rows = _scores(blur, exclude)
    sharp_vals = [r["focus"] for r in sharp_rows if "focus" in r]
    blur_vals = [r["focus"] for r in blur_rows if "focus" in r]
    report = {
        "sharp": sharp_rows,
        "blur": blur_rows,
        "excluded": list(exclude),
        "sharp_min": min(sharp_vals) if sharp_vals else None,
        "blur_max": max(blur_vals) if blur_vals else None,
    }
    if sharp_vals and blur_vals and min(sharp_vals) > max(blur_vals):
        report["threshold"] = round((min(sharp_vals) * max(blur_vals)) ** 0.5, 3)
        report["margin"] = round(min(sharp_vals) / max(blur_vals), 2)
    else:
        report["threshold"] = None
        report["margin"] = None
        report["note"] = "kelas tidak terpisah; jangan menurunkan ambang tanpa data baru"
    return report


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sharp", required=True)
    parser.add_argument("--blur", required=True)
    parser.add_argument("--exclude", action="append", default=[],
                        help="nama file di folder blur yang dikecualikan (mis. scene tajam dengan subjek blur)")
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    report = calibrate(args.sharp, args.blur, tuple(args.exclude))
    with open(args.out, "w") as handle:
        json.dump(report, handle, indent=1)
    print(json.dumps({k: report[k] for k in ("sharp_min", "blur_max", "threshold", "margin")}, indent=1))


if __name__ == "__main__":
    main()
