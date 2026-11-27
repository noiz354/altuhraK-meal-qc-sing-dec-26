import json, os
from collections import Counter, defaultdict

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
TRANS = {r["video"]: r for r in json.load(open(f"{ROOT}/docs/raw/extracted/transcripts.json"))}
OUT = f"{ROOT}/docs/raw/extracted"
SHEETS = f"{OUT}/sheets/states-1fps"
os.makedirs(SHEETS, exist_ok=True)

CLUSTER = {
    "8.36.05": "galeri", "8.36.06 (1)": "galeri", "8.36.06 (2)": "galeri", "8.36.06": "galeri",
    "8.36.11": "galeri", "8.36.12 (1)": "galeri", "8.36.12 (2)": "galeri", "8.36.12": "galeri",
    "8.32.44": "ecom", "8.32.59": "ecom", "8.34.34 (1)": "ecom", "8.34.34": "ecom",
    "8.34.35": "ecom", "8.36.14": "ecom",
    "8.35.13": "dash", "8.35.38": "dash", "8.35.39 (1)": "dash", "8.35.39": "dash",
    "8.36.13": "dash", "8.36.32 (1)": "dash", "8.36.32 (2)": "dash", "8.37.21": "dash",
    "8.31.32": "landing", "8.36.15": "landing", "8.36.21": "landing", "8.36.31 (1)": "landing",
    "8.36.31": "landing", "8.36.32": "landing", "8.36.49": "landing", "8.37.18": "landing",
    "8.37.19": "landing",
    "8.34.39": "motion", "8.35.32": "motion",
    "8.35.05": "prinsip", "8.37.00": "resource", "8.35.42": "buang", "8.37.11": "buang",
}

def name(v):
    return v.split(" at ")[1][:-4]

def word_heights(im, thresh=30):
    g = np.asarray(im.convert("L"), dtype=np.int16)
    gx = np.abs(np.diff(g, axis=1))[:-1, :]
    gy = np.abs(np.diff(g, axis=0))[:, :-1]
    mask = (gx + gy) > thresh
    mask = ndimage.binary_dilation(mask, np.ones((1, 5)))
    lab, _ = ndimage.label(mask)
    out = []
    for sl in ndimage.find_objects(lab):
        if sl is None:
            continue
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if 6 <= h <= 90 and w >= 12 and w / h >= 1.6:
            out.append(h)
    return out

def palette(im, k=6):
    small = im.convert("RGB").resize((160, int(160 * im.height / im.width)), Image.BILINEAR)
    q = small.quantize(colors=k, method=Image.MEDIANCUT)
    pal = q.getpalette()
    buckets = defaultdict(lambda: [0, 0, 0, 0])
    for idx, cnt in Counter(q.getdata()).items():
        r, g, b = pal[3 * idx: 3 * idx + 3]
        bk = buckets[(r // 12, g // 12, b // 12)]
        bk[0] += r * cnt; bk[1] += g * cnt; bk[2] += b * cnt; bk[3] += cnt
    return [(tuple(round(x / bk[3]) for x in bk[:3]), bk[3]) for bk in
            sorted(buckets.values(), key=lambda b: -b[3])]

rows = []
for row in IDX:
    slug, n = row["slug"], name(row["video"])
    files = sorted(os.listdir(f"/tmp/opencode/rawframes/{slug}"))
    heights, colors = [], defaultdict(int)
    for f in files:
        im = Image.open(f"/tmp/opencode/rawframes/{slug}/{f}")
        heights.extend(word_heights(im))
        for rgb, cnt in palette(im):
            colors[rgb] += cnt
    total = sum(colors.values())
    top = sorted(colors.items(), key=lambda kv: -kv[1])[:6]
    hs = np.array(heights) if heights else np.array([0])
    SPEECH = {"8.32.59 PM", "8.35.05 PM", "8.36.15 PM", "8.36.21 PM", "8.36.31 PM",
              "8.36.32 PM", "8.36.49 PM", "8.37.00 PM", "8.37.11 PM", "8.37.19 PM"}
    rows.append({
        "video": row["video"], "name": n, "cluster": CLUSTER[n.replace(" PM", "")],
        "duration": row["duration"], "frames_2fps": row["frames"],
        "silent": n not in SPEECH,
        "palette": [{"hex": "#%02x%02x%02x" % k, "share": round(v / total * 100, 1)} for k, v in top],
        "text_p50": round(float(np.percentile(hs, 50)), 1),
        "text_p90": round(float(np.percentile(hs, 90)), 1),
        "peaks": [h for h, _ in Counter(heights).most_common(4)],
    })

json.dump(rows, open(f"{OUT}/video-metrics.json", "w"), indent=1, ensure_ascii=False)

# cluster palette (only full-UI clusters)
clusters = defaultdict(lambda: defaultdict(float))
for r in rows:
    if r["cluster"] in ("galeri", "dash"):
        for p in r["palette"]:
            clusters[r["cluster"]][p["hex"]] += p["share"]
print("cluster palettes:")
for c, d in clusters.items():
    tot = sum(d.values())
    print(c, [(h, round(s / tot * 100, 1)) for h, s in sorted(d.items(), key=lambda kv: -kv[1])[:5]])

# 1fps sheets for silent videos
TW = 145
silent = [r for r in rows if r["silent"]]
print("silent:", len(silent))
pages, page, d, y, per_row, rows_per_page = [], None, None, 0, 8, 6
idx = 0
for r in silent:
    slug = next(x["slug"] for x in IDX if x["video"] == r["video"])
    files = sorted(os.listdir(f"/tmp/opencode/rawframes/{slug}"))
    frames = files[::2]  # 1 fps
    for start in range(0, len(frames), per_row):
        chunk = frames[start:start + per_row]
        if page is None:
            page = Image.new("RGB", (TW * per_row + 8, rows_per_page * (int(TW * 1.9) + 18)), "white")
            d = ImageDraw.Draw(page); y = 0
        for k, f in enumerate(chunk):
            im = Image.open(f"/tmp/opencode/rawframes/{slug}/{f}")
            im.thumbnail((TW, int(TW * 1.9)))
            page.paste(im, (k * TW, y))
        d.text((4, y + int(TW * 1.55)), f"{r['name']}  {start}s-{start + len(chunk)}s", fill="black")
        y += int(TW * 1.9) + 18
        if y + int(TW * 1.9) + 18 > page.height:
            idx += 1
            page.save(f"{SHEETS}/page-{idx:02d}.jpg", quality=80)
            page = None; y = 0
            print("page", idx, "last:", r["name"])
if page is not None:
    idx += 1
    page.save(f"{SHEETS}/page-{idx:02d}.jpg", quality=80)
    print("page", idx, "last:", silent[-1]["name"])
print("pages:", idx)
