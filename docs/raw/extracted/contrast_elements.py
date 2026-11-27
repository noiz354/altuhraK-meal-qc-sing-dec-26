import json, os
from collections import defaultdict

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
ROWS = json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))
UI = [r for r in ROWS if r["cluster"] in ("galeri", "dash", "ecom")]

def lum_rgb(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return float(0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2])

def contrast(rgb1, rgb2):
    l1, l2 = lum_rgb(rgb1), lum_rgb(rgb2)
    hi, lo = max(l1, l2), min(l1, l2)
    return round((hi + 0.05) / (lo + 0.05), 2)

def hexs(rgb):
    return "#%02x%02x%02x" % tuple(int(round(x)) for x in rgb)

def analyze(path):
    im = Image.open(path).convert("RGB")
    a = np.asarray(im, dtype=np.float32)
    mx, mn = a.max(2), a.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    smask = (sat > 0.4) & (mx > 70)
    lab, _ = ndimage.label(smask)
    elems = []
    for sl in ndimage.find_objects(lab):
        if sl is None:
            continue
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        area = int(smask[sl].sum())
        if area < 40 or w < 6 or h < 4:
            continue
        px = a[sl][smask[sl]]
        elem = np.median(px, axis=0)
        y0, y1 = max(0, sl[0].start - 18), min(a.shape[0], sl[0].stop + 18)
        x0, x1 = max(0, sl[1].start - 18), min(a.shape[1], sl[1].stop + 18)
        ring = a[y0:y1, x0:x1]
        rsat = sat[y0:y1, x0:x1]
        neutral = ring[rsat < 0.2]
        if len(neutral) < 40:
            neutral = a[sat < 0.12]
        bg = np.median(neutral, axis=0)
        elems.append({"hex": hexs(elem), "bg": hexs(bg), "area": int(area),
                      "c_bg": contrast(elem, bg), "c_white": contrast([255, 255, 255], elem)})
    # text-ish contrast from word boxes
    g = np.asarray(im.convert("L"), dtype=np.int16)
    gx = np.abs(np.diff(g, axis=1))[:-1, :]
    gy = np.abs(np.diff(g, axis=0))[:, :-1]
    mask = (gx + gy) > 30
    mask = ndimage.binary_dilation(mask, np.ones((1, 5)))
    tl, _ = ndimage.label(mask)
    texts = []
    for sl in ndimage.find_objects(tl):
        if sl is None:
            continue
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if not (6 <= h <= 60 and w >= 12 and w / h >= 1.6):
            continue
        box = g[sl]
        lo, hi = np.percentile(box, [10, 90])
        if hi - lo < 60:
            continue
        texts.append(round((hi + 5) / (lo + 5), 2))
    return elems, texts

out = []
for i, r in enumerate(UI, 1):
    slug = next(x["slug"] for x in IDX if x["video"] == r["video"])
    d = f"/tmp/opencode/rawframes/{slug}"
    elems, texts = [], []
    for f in sorted(os.listdir(d))[::2]:
        e, t = analyze(f"{d}/{f}")
        elems.extend(e)
        texts.extend(t)
    c = [e["c_bg"] for e in elems]
    out.append({"video": r["video"], "name": r["name"], "cluster": r["cluster"],
                "elements": len(elems), "pass3": int(sum(x >= 3 for x in c)),
                "pass45": int(sum(x >= 4.5 for x in c)),
                "median_c": round(float(np.median(c)), 2) if c else None,
                "top": sorted(elems, key=lambda e: -e["area"])[:4],
                "text_n": len(texts),
                "text_median": round(float(np.median(texts)), 2) if texts else None,
                "text_pass45": int(sum(x >= 4.5 for x in texts))})
    print(f"{i}/{len(UI)} {r['name']:14} elems={len(elems):4} pass45={out[-1]['pass45']:4} "
          f"median={out[-1]['median_c']} text={out[-1]['text_median']}", flush=True)

json.dump(out, open(f"{ROOT}/docs/raw/extracted/contrast-elements.json", "w"), indent=1)
tot = sum(r["elements"] for r in out)
print("total elements:", tot, "pass3:", sum(r["pass3"] for r in out),
      "pass45:", sum(r["pass45"] for r in out))
