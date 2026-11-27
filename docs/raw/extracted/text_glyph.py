import json, os
from collections import Counter

import numpy as np
from PIL import Image

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
ITEMS = json.load(open(f"{ROOT}/docs/raw/extracted/ocr-boxes.json"))
MET = json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))
SLUG = {r["name"]: next(x["slug"] for x in IDX if x["video"] == r["video"]) for r in MET}
CACHE = {}

def frame(name, f):
    key = (name, f)
    if key not in CACHE:
        CACHE[key] = np.asarray(Image.open(f"/tmp/opencode/rawframes/{SLUG[name]}/{f}").convert("RGB"))
    return CACHE[key]

def lum(a):
    c = np.asarray(a, dtype=np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return float(0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2])

def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return round((hi + 0.05) / (lo + 0.05), 2)

rows = []
for it in ITEMS:
    a = frame(it["name"], it["frame"]).astype(np.float32)
    xs = [p[0] for p in it["box"]]; ys = [p[1] for p in it["box"]]
    x0, x1 = int(max(0, min(xs))), int(min(a.shape[1], max(xs) + 1))
    y0, y1 = int(max(0, min(ys))), int(min(a.shape[0], max(ys) + 1))
    if x1 - x0 < 5 or y1 - y0 < 5:
        continue
    px = a[y0:y1, x0:x1].reshape(-1, 3)
    if len(px) < 20:
        continue
    mu = px.mean(0); X = px - mu
    _, sv, vt = np.linalg.svd(X, full_matrices=False)
    proj = X @ vt[0]
    lo, hi = np.percentile(proj, [4, 96])
    if hi - lo < 12:
        continue
    alpha = np.clip((proj - lo) / (hi - lo), 0, 1)
    glyph = px[alpha >= 0.8]
    bg = px[alpha <= 0.2]
    if len(glyph) < 0.05 * len(px) or len(bg) < 0.05 * len(px):
        continue
    fg_c = np.median(glyph, 0); bg_c = np.median(bg, 0)
    mid = float(((alpha > 0.35) & (alpha < 0.65)).mean())
    bg_std = float(bg.std(0).max())
    r = ratio(lum(fg_c), lum(bg_c))
    rows.append({**{k: it[k] for k in ("video", "name", "cluster", "text", "conf", "frame")},
                 "fg": "#%02x%02x%02x" % tuple(int(round(v)) for v in fg_c),
                 "bg": "#%02x%02x%02x" % tuple(int(round(v)) for v in bg_c),
                 "contrast": r, "alpha_mid": round(mid, 2), "bg_std": round(bg_std, 1),
                 "noisy_bg": bg_std > 25, "weak_sep": mid > 0.5, "px": len(px)})

json.dump(rows, open(f"{ROOT}/docs/raw/extracted/text-glyph-contrast.json", "w"), indent=1)
for cl in ("galeri", "dash", "ecom"):
    sel = [r for r in rows if r["cluster"] == cl]
    clean = [r for r in sel if not r["noisy_bg"]]
    c = [r["contrast"] for r in clean]
    print(f"{cl}: n={len(sel)} bersih={len(clean)} median={round(float(np.median(c)),2)} "
          f">=3:{sum(x>=3 for x in c)} >=4.5:{sum(x>=4.5 for x in c)} "
          f"noisy={sum(r['noisy_bg'] for r in sel)} weak={sum(r['weak_sep'] for r in sel)}")
print("total", len(rows), "noisy", sum(r["noisy_bg"] for r in rows), "weak", sum(r["weak_sep"] for r in rows))
print("\ncontoh:")
for r in sorted(rows, key=lambda r: -r["contrast"])[:5] + sorted(rows, key=lambda r: r["contrast"])[:5]:
    print(f"{r['name']:14} {r['contrast']:6.2f} bg_std={r['bg_std']:5} mid={r['alpha_mid']:4} {r['text'][:30]}")
