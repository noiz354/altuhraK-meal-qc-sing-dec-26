import json, os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
ROWS = json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))
UI = [r for r in ROWS if r["cluster"] in ("galeri", "dash", "ecom")]

def lum(a):
    c = np.asarray(a, dtype=np.float64) / 255.0
    c = np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return float(0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2])

def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return round((hi + 0.05) / (lo + 0.05), 2)

def hexs(rgb):
    return "#%02x%02x%02x" % tuple(int(round(x)) for x in rgb)

out = []
for i, r in enumerate(UI, 1):
    slug = next(x["slug"] for x in IDX if x["video"] == r["video"])
    d = f"/tmp/opencode/rawframes/{slug}"
    elems, photo = [], 0
    for f in sorted(os.listdir(d))[::2]:
        a = np.asarray(Image.open(f"{d}/{f}").convert("RGB"), dtype=np.float32)
        mx, mn = a.max(2), a.min(2)
        sat = (mx - mn) / np.maximum(mx, 1)
        smask = (sat > 0.4) & (mx > 70)
        lab, _ = ndimage.label(smask)
        for sl in ndimage.find_objects(lab):
            if sl is None:
                continue
            h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            m = smask[sl]
            area = int(m.sum())
            if area < 60 or w < 8 or h < 5:
                continue
            px = a[sl][m]
            std = float(px.std(0).max())
            fill = area / (h * w)
            if std > 10 or fill < 0.55:
                photo += 1
                continue
            elem = np.median(px, axis=0)
            y0, y1 = max(0, sl[0].start - 16), min(a.shape[0], sl[0].stop + 16)
            x0, x1 = max(0, sl[1].start - 16), min(a.shape[1], sl[1].stop + 16)
            ring = a[y0:y1, x0:x1]
            rs = sat[y0:y1, x0:x1]
            neutral = ring[rs < 0.15]
            if len(neutral) < 30:
                neutral = a[sat < 0.1]
            bg = np.median(neutral, axis=0)
            elems.append({"hex": hexs(elem), "bg": hexs(bg), "area": area,
                          "fill": round(float(fill), 2), "std": round(std, 1),
                          "c_bg": ratio(lum(elem), lum(bg)),
                          "c_white": ratio(1.0, lum(elem))})
    c = [e["c_bg"] for e in elems]
    out.append({"video": r["video"], "name": r["name"], "cluster": r["cluster"],
                "ui_elements": len(elems), "photo_excluded": photo,
                "pass3": int(sum(x >= 3 for x in c)), "pass45": int(sum(x >= 4.5 for x in c)),
                "median": round(float(np.median(c)), 2) if c else None,
                "top": sorted(elems, key=lambda e: -e["area"])[:3]})
    print(f"{i}/{len(UI)} {r['name']:14} ui={len(elems):4} excluded={photo:5} "
          f"pass45={out[-1]['pass45']:4}", flush=True)

json.dump(out, open(f"{ROOT}/docs/raw/extracted/contrast-ui-elements.json", "w"), indent=1)
tot = sum(r["ui_elements"] for r in out)
print("UI elements:", tot, "pass3:", sum(r["pass3"] for r in out),
      "pass45:", sum(r["pass45"] for r in out), "photo excluded:", sum(r["photo_excluded"] for r in out))
