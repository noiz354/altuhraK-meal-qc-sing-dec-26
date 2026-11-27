import json, os, statistics as st
from collections import Counter

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
OCR = json.load(open(f"{ROOT}/docs/raw/extracted/ocr-results.json"))
INV = {r["path"].split("/")[1]: r["w"]
       for r in json.load(open(f"{ROOT}/docs/raw/extracted/inventory.json")) if r["kind"] == "video"}

def cap_width(v):
    return INV[v]

rows = []
for r in OCR:
    w = cap_width(r["video"])
    scale = w / 390.0  # asumsi acuan iPhone 390 pt
    h = r["h_median"]
    font_px = h / 0.95  # box = ascender..descender ~0.95 em
    font_pt = font_px / scale
    rows.append({**{k: r[k] for k in ("video", "name", "cluster", "frames", "lines", "h_median", "h_p90")},
                 "width": w, "scale": round(scale, 2),
                 "font_px": round(font_px, 1), "font_pt390": round(font_pt, 1)})

json.dump(rows, open(f"{ROOT}/docs/raw/extracted/ocr-metrics.json", "w"), indent=1)

for cl in ("galeri", "dash", "ecom"):
    sel = [r for r in rows if r["cluster"] == cl]
    print(f"\n== {cl}: median h={st.median([r['h_median'] for r in sel])} "
          f"p90={st.median([r['h_p90'] for r in sel])} "
          f"font_pt390={st.median([r['font_pt390'] for r in sel])}")
    for r in sel:
        print(f"  {r['name']:14} w={r['width']:3} lines={r['lines']:4} h50={r['h_median']:5} "
              f"h90={r['h_p90']:5} font≈{r['font_px']:5}px / {r['font_pt390']:4}pt@390")

words = Counter()
for r in OCR:
    for it in r["items"]:
        for w in it["text"].split():
            if len(w) >= 4 and w.isascii():
                words[w.strip(".,:()").lower()] += 1
print("\ntop OCR words:", words.most_common(25))
