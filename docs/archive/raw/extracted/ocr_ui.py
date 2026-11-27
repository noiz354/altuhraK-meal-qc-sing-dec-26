import json, os, time
from collections import Counter, defaultdict

from rapidocr_onnxruntime import RapidOCR

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
rows = {r["name"]: r for r in json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))}
UI = [r for r in rows.values() if r["cluster"] in ("galeri", "dash", "ecom")]

ocr = RapidOCR()
out = []
for i, r in enumerate(UI, 1):
    slug = next(x["slug"] for x in IDX if x["video"] == r["video"])
    d = f"/tmp/opencode/rawframes/{slug}"
    frames = sorted(os.listdir(d))[::2]  # 1 fps
    items = []
    for f in frames:
        res, _ = ocr(f"{d}/{f}")
        for box, text, conf in res or []:
            h = max(p[1] for p in box) - min(p[1] for p in box)
            if conf >= 0.5 and len(text.strip()) >= 2:
                items.append({"t": round(int(f[1:5]) / 2), "text": text.strip(),
                              "conf": round(float(conf), 2), "h": round(float(h), 1)})
    hs = [x["h"] for x in items]
    out.append({"video": r["video"], "name": r["name"], "cluster": r["cluster"],
                "width": None, "frames": len(frames), "lines": len(items),
                "h_median": round(sorted(hs)[len(hs) // 2], 1) if hs else 0,
                "h_p90": round(sorted(hs)[int(len(hs) * 0.9)], 1) if hs else 0,
                "items": items})
    print(f"{i}/{len(UI)} {r['name']:14} frames={len(frames)} lines={len(items)}", flush=True)

json.dump(out, open(f"{ROOT}/docs/raw/extracted/ocr-results.json", "w"), indent=1, ensure_ascii=False)
print("done")
