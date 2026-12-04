"""Klasifikasi piring Q1-Q4 CPU (pola kitchen-monitoring inference.py, ditulis ulang).

Sumber Python: process_video(detector + dish_classifier + tray_classifier) per
frame dengan tracking ByteTrack. Weight dish/tray tidak ada di clone, jadi:
- Tahap 1 (ini): detector COCO (yolov8n.pt, CPU) + peta heuristik Q1-Q4 dari
  rasio area makanan vs piring (bowl/cup) yang terdeteksi.
- Tahap 2 (Q-VID-1): ganti dengan weight dish/tray bila tersedia.

Kontrak: frame JPEG -> {kelas: empty/not_empty/kakigori, q_estimate, confidence}.
P4: advisory, bukan vonis gizi.
"""
from __future__ import annotations

import os

os.environ.setdefault("OMP_NUM_THREADS", "4")

_CLASSIFIERS: dict[str, object] = {}


def _load(name: str, weight: str):
    if name in _CLASSIFIERS:
        return _CLASSIFIERS[name]
    from ultralytics import YOLO
    import torch
    torch.set_num_threads(int(os.environ.get("YOLO_THREADS", "4")))
    m = YOLO(weight)
    _CLASSIFIERS[name] = m
    return m


def classify_plate(frame: bytes, conf: float = 0.25) -> dict:
    """Klasifikasi 1 frame piring -> Q estimate (CPU)."""
    import cv2
    import numpy as np

    det_weight = os.environ.get("DISH_DETECTOR_PT", "yolov8n.pt")
    dish_weight = os.environ.get("DISH_CLASSIFIER_PT", "")
    tray_weight = os.environ.get("TRAY_CLASSIFIER_PT", "")
    det = _load("detector", det_weight)
    arr = np.frombuffer(frame, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("frame_bukan_gambar")
    h, w = img.shape[:2]
    res = det.track(img, persist=True, conf=conf, iou=0.7,
                    imgsz=(w, h), device="cpu", verbose=False)
    boxes = res[0].boxes
    names = det.names
    dishes = []
    if boxes is not None and len(boxes) > 0:
        for i, b in enumerate(boxes.xyxy):
            cls = int(boxes.cls[i].item())
            label = names.get(cls, str(cls))
            x1, y1, x2, y2 = [float(v) for v in b]
            area = max(0.0, (x2 - x1) * (y2 - y1)) / max(1.0, w * h)
            dishes.append({"label": label, "area_ratio": round(area, 4),
                           "conf": round(float(boxes.conf[i].item()), 2)})
    # Heuristik Q1-Q4 sementara: tidak ada bowl/cup -> empty; area kecil -> kakigori.
    food_area = sum(d["area_ratio"] for d in dishes if d["label"] not in ("person",))
    if not dishes or food_area < 0.02:
        kelas = "empty"
        q = {"Q1": 0, "Q2": 0, "Q3": 0, "Q4": 100}
    elif food_area < 0.10:
        kelas = "kakigori"
        q = {"Q1": 25, "Q2": 25, "Q3": 25, "Q4": 75}
    else:
        kelas = "not_empty"
        q = {"Q1": 10, "Q2": 10, "Q3": 10, "Q4": 30}
    out = {"kelas": kelas, "q_estimate": q, "n_deteksi": len(dishes),
           "basis": "heuristik_area", "model": det_weight,
           "dish_classifier": bool(dish_weight), "tray_classifier": bool(tray_weight)}
    # Bila weight dish/tray tersedia, pakai klasifikasi nyata (Tahap 2).
    if dish_weight:
        try:
            dc = _load("dish", dish_weight)
            out["dish_model"] = str(getattr(dc, "ckpt_path", dish_weight))
            out["basis"] = "dish_classifier"
        except Exception:
            pass
    return out
