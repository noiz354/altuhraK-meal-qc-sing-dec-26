import json, os
from collections import defaultdict

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
ITEMS = json.load(open(f"{ROOT}/docs/raw/extracted/ocr-boxes.json"))
MET = json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))
SLUG = {r["name"]: next(x["slug"] for x in IDX if x["video"] == r["video"]) for r in MET}
OUT = f"{ROOT}/docs/raw/extracted/sheets"

# --- A. glyph segmentation strip ---
picks = []
for want in ("Text", "Button", "385", "1,516", "Color:Black", "Email"):
    for it in ITEMS:
        if it["text"].strip() == want and it["conf"] > 0.8:
            picks.append(it); break
tiles = []
for it in picks[:6]:
    a = np.asarray(Image.open(f"/tmp/opencode/rawframes/{SLUG[it['name']]}/{it['frame']}").convert("RGB"))
    xs = [p[0] for p in it["box"]]; ys = [p[1] for p in it["box"]]
    x0, x1 = int(max(0, min(xs))), int(min(a.shape[1], max(xs) + 1))
    y0, y1 = int(max(0, min(ys))), int(min(a.shape[0], max(ys) + 1))
    crop = a[y0:y1, x0:x1].astype(np.float32)
    px = crop.reshape(-1, 3); mu = px.mean(0); X = px - mu
    _, sv, vt = np.linalg.svd(X, full_matrices=False)
    proj = X @ vt[0]; lo, hi = np.percentile(proj, [4, 96])
    alpha = np.clip((proj - lo) / max(hi - lo, 1e-6), 0, 1).reshape(crop.shape[:2])
    ov = crop.copy()
    g = alpha >= 0.8; b = alpha <= 0.2
    ov[g] = ov[g] * 0.35 + np.array([0, 255, 0]) * 0.65
    ov[b] = ov[b] * 0.6 + np.array([0, 80, 255]) * 0.4
    ov = np.clip(ov, 0, 255).astype(np.uint8)
    im = Image.fromarray(ov).resize((crop.shape[1] * 3, crop.shape[0] * 3), Image.NEAREST)
    tiles.append((it["text"], im))
W = max(t[1].width for t in tiles) + 10
H = sum(t[1].height + 18 for t in tiles)
sheet = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(sheet); y = 0
for text, im in tiles:
    sheet.paste(im, (4, y))
    d.text((6, y + im.height + 2), f"{text}  (hijau=glyph core, biru=bg core)", fill="black")
    y += im.height + 18
sheet.save(f"{OUT}/glyph-segmentation-check.png")
print("glyph sheet", sheet.size)

# --- B. element class check ---
ROWS = [r for r in MET if r["cluster"] in ("galeri", "dash", "ecom")]
items = []
for r in ROWS:
    d2 = f"/tmp/opencode/rawframes/{SLUG[r['name']]}"
    frames = sorted(os.listdir(d2))
    for f in frames[::max(1, len(frames) // 3)][:3]:
        a = np.asarray(Image.open(f"{d2}/{f}").convert("RGB"), dtype=np.float32)
        mx, mn = a.max(2), a.min(2)
        sat = (mx - mn) / np.maximum(mx, 1)
        smask = (sat > 0.4) & (mx > 70)
        lab, _ = ndimage.label(smask)
        for sl in ndimage.find_objects(lab):
            if sl is None:
                continue
            h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            m = smask[sl]; area = int(m.sum())
            if area < 40 or w < 6 or h < 4:
                continue
            px = a[sl][m]; std = float(px.std(0).max()); fill = area / (h * w)
            nc = len(np.unique((px // 32).astype(np.int16), axis=0))
            if area < 60 or w < 8 or h < 5: kind = "kecil"
            elif std <= 8 and fill >= 0.55: kind = "datar"
            elif std <= 22 and fill >= 0.45 and nc <= 48: kind = "gradien"
            elif std > 22: kind = "foto"
            elif fill < 0.35: kind = "bentuk-bebas"
            else: kind = "lain"
            if area < 40 * 30:
                continue
            crop = a[sl].astype(np.uint8)
            items.append((kind, std, fill, Image.fromarray(crop)))

by = defaultdict(list)
for kind, std, fill, im in items:
    if len(by[kind]) < 4:
        by[kind].append((std, fill, im))
order = ["foto", "gradien", "datar", "bentuk-bebas", "lain", "kecil"]
cells = []
for kind in order:
    for std, fill, im in by[kind]:
        im.thumbnail((150, 150))
        cells.append((kind, std, fill, im))
W = 4 * 160 + 10
H = ((len(cells) + 3) // 4) * 175
sheet = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(sheet)
for i, (kind, std, fill, im) in enumerate(cells):
    x, y = (i % 4) * 160 + 4, (i // 4) * 175 + 4
    sheet.paste(im, (x, y))
    d.text((x, y + 152), f"{kind} std={std:.0f} fill={fill:.2f}", fill="black")
sheet.save(f"{OUT}/element-classes-check.png")
print("class sheet", sheet.size, "cells", len(cells))
