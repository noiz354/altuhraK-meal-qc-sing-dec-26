import json, os
from rapidocr_onnxruntime import RapidOCR

ROOT = os.path.expanduser("~/ai-builder-cup-26-hackathon")
IDX = json.load(open("/tmp/opencode/rawframes-index.json"))
rows = {r["name"]: r for r in json.load(open(f"{ROOT}/docs/raw/extracted/video-metrics.json"))}
UI = [r for r in rows.values() if r["cluster"] in ("galeri", "dash", "ecom")]
ocr = RapidOCR()
out = []
for r in UI:
    slug = next(x["slug"] for x in IDX if x["video"] == r["video"])
    d = f"/tmp/opencode/rawframes/{slug}"
    frames = sorted(os.listdir(d))
    picks = [frames[int(len(frames) * p)] for p in (0.1, 0.5, 0.9)]
    for f in picks:
        res, _ = ocr(f"{d}/{f}")
        for box, text, conf in res or []:
            if conf >= 0.5 and len(text.strip()) >= 2:
                out.append({"video": r["video"], "name": r["name"], "cluster": r["cluster"],
                            "frame": f, "text": text.strip(), "conf": round(float(conf), 2),
                            "box": [[round(float(x), 1), round(float(y), 1)] for x, y in box]})
    print(r["name"], "ok", flush=True)
json.dump(out, open(f"{ROOT}/docs/raw/extracted/ocr-boxes.json", "w"), indent=1, ensure_ascii=False)
print("items", len(out))
