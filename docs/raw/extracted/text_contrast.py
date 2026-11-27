import json, os
from collections import defaultdict

import numpy as np
from PIL import Image

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
ITEMS = json.load(open(f"{ROOT}/docs/raw/extracted/ocr-boxes.json"))
SLUG = {r["name"]: next(x["slug"] for x in IDX if x["video"] == r["video"])
        for r in json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))}
CACHE = {}

def frame(name, f):
    key = (name, f)
    if key not in CACHE:
        CACHE[key] = np.asarray(Image.open(f"/tmp/opencode/rawframes/{SLUG[name]}/{f}").convert("RGB"))
    return CACHE[key]

def lum(a):
    c = a.astype(np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]

def ratio(l1, l2):
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)

def hexs(a):
    return "#%02x%02x%02x" % tuple(int(round(x)) for x in a)

rows = []
for it in ITEMS:
    a = frame(it["name"], it["frame"]).astype(np.float32)
    xs = [p[0] for p in it["box"]]; ys = [p[1] for p in it["box"]]
    x0, x1 = int(max(0, min(xs) - 1)), int(min(a.shape[1], max(xs) + 2))
    y0, y1 = int(max(0, min(ys) - 1)), int(min(a.shape[0], max(ys) + 2))
    if x1 - x0 < 5 or y1 - y0 < 5:
        continue
    px = a[y0:y1, x0:x1].reshape(-1, 3)
    if len(px) < 20:
        continue
    mu = px.mean(0)
    X = px - mu
    try:
        _, sv, vt = np.linalg.svd(X, full_matrices=False)
    except np.linalg.LinAlgError:
        continue
    if sv[0] ** 2 / max((sv ** 2).sum(), 1e-6) < 0.35:
        continue
    proj = X @ vt[0]
    lo, hi = np.percentile(proj, [4, 96])
    if hi - lo < 12:
        continue
    c_lo = px[proj <= lo].mean(0)
    c_hi = px[proj >= hi].mean(0)
    bg, fg = (c_lo, c_hi) if lum(c_lo.reshape(1, 3))[0] >= lum(c_hi.reshape(1, 3))[0] else (c_hi, c_lo)
    r = ratio(float(lum(fg.reshape(1, 3))[0]), float(lum(bg.reshape(1, 3))[0]))
    rows.append({**{k: it[k] for k in ("video", "name", "cluster", "text", "conf", "frame")},
                 "fg": hexs(fg), "bg": hexs(bg), "contrast": round(r, 2)})

json.dump(rows, open(f"{ROOT}/docs/raw/extracted/text-contrast.json", "w"), indent=1)
for cl in ("galeri", "dash", "ecom"):
    sel = [r for r in rows if r["cluster"] == cl]
    c = [r["contrast"] for r in sel]
    print(f"{cl}: n={len(sel)} median={round(float(np.median(c)),2)} "
          f">=3:{sum(x>=3 for x in c)} >=4.5:{sum(x>=4.5 for x in c)}")
print("\ncontoh:")
for r in sorted(rows, key=lambda r: -r["contrast"])[:8] + sorted(rows, key=lambda r: r["contrast"])[:8]:
    print(f"{r['name']:14} {r['contrast']:6.2f}  {r['text'][:34]:34} fg={r['fg']} bg={r['bg']}")
