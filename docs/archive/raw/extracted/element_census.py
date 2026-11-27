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

def classify(px, area, w, h, fill, std):
    nc = len(np.unique((px // 32).astype(np.int16), axis=0))
    if area < 60 or w < 8 or h < 5:
        return "kecil"
    if std <= 8 and fill >= 0.55:
        return "datar"
    if std <= 22 and fill >= 0.45 and nc <= 48:
        return "gradien"
    if std > 22:
        return "foto"
    if fill < 0.35:
        return "bentuk-bebas"
    return "lain"

out = []
for i, r in enumerate(UI, 1):
    slug = next(x["slug"] for x in IDX if x["video"] == r["video"])
    d = f"/tmp/opencode/rawframes/{slug}"
    comps = []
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
            if area < 40 or w < 6 or h < 4:
                continue
            px = a[sl][m]
            std = float(px.std(0).max())
            fill = area / (h * w)
            kind = classify(px, area, w, h, fill, std)
            y0, y1 = max(0, sl[0].start - 16), min(a.shape[0], sl[0].stop + 16)
            x0, x1 = max(0, sl[1].start - 16), min(a.shape[1], sl[1].stop + 16)
            ring = a[y0:y1, x0:x1]
            rs = sat[y0:y1, x0:x1]
            neutral = ring[rs < 0.15]
            if len(neutral) < 30:
                neutral = a[sat < 0.1]
            bg = np.median(neutral, axis=0)
            item = {"kind": kind, "hex": hexs(np.median(px, 0)), "bg": hexs(bg),
                    "area": area, "fill": round(float(fill), 2), "std": round(std, 1)}
            if kind == "gradien":
                mu = px.mean(0)
                X = px - mu
                _, sv, vt = np.linalg.svd(X, full_matrices=False)
                proj = X @ vt[0]
                lo = px[proj <= np.percentile(proj, 10)].mean(0)
                hi = px[proj >= np.percentile(proj, 90)].mean(0)
                c1, c2 = ratio(lum(lo), lum(bg)), ratio(lum(hi), lum(bg))
                item.update({"hex2": hexs(lo), "hex3": hexs(hi),
                             "c_min": min(c1, c2), "c_max": max(c1, c2)})
            else:
                item["c_bg"] = ratio(lum(np.median(px, 0)), lum(bg))
            comps.append(item)
    from collections import Counter
    kinds = Counter(c["kind"] for c in comps)
    ui = [c for c in comps if c["kind"] in ("datar", "gradien")]
    cvals = [(c.get("c_min") if c["kind"] == "gradien" else c["c_bg"]) for c in ui]
    def p3(kind, key):
        v = [c[key] for c in comps if c["kind"] == kind and key in c]
        return int(sum(x >= 3 for x in v)), int(sum(x >= 4.5 for x in v))
    per = {"datar": p3("datar", "c_bg"),
           "gradien_min": p3("gradien", "c_min"),
           "gradien_max": p3("gradien", "c_max")}
    out.append({"video": r["video"], "name": r["name"], "cluster": r["cluster"],
                "kinds": dict(kinds), "ui": len(ui),
                "pass3": int(sum(x >= 3 for x in cvals)),
                "pass45": int(sum(x >= 4.5 for x in cvals)),
                "per": per,
                "samples": {"datar": [c for c in comps if c["kind"] == "datar"][:2],
                            "gradien": [c for c in comps if c["kind"] == "gradien"][:2],
                            "foto": [c for c in comps if c["kind"] == "foto"][:1]}})
    print(f"{i}/{len(UI)} {r['name']:14} {dict(kinds)} ui={len(ui)} pass45={out[-1]['pass45']}", flush=True)

json.dump(out, open(f"{ROOT}/docs/raw/extracted/element-census.json", "w"), indent=1)
from collections import Counter
tot = Counter()
for r in out:
    tot.update(r["kinds"])
print("TOTAL", dict(tot), "ui:", sum(r["ui"] for r in out),
      "pass3:", sum(r["pass3"] for r in out), "pass45:", sum(r["pass45"] for r in out))
