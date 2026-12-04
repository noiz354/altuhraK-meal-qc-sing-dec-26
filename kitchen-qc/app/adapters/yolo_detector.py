"""Adapter YOLOv8 deteksi dapur (pola VisionTrack detector.py, ditulis ulang).

Kontrak: frame JPEG -> daftar deteksi {object, confidence, track_id, bbox, alert}.
Target: CPU only (device="cpu", imgsz 640, threads OMP terbatas).
Tanpa ultralytics terinstal -> raise RuntimeError jujur (bukan dummy).
Aturan dapur: person tanpa penutup kepala = peringatan (model PPE khusus
menyusul; kini label taksonomi saja, P4: advisory bukan vonis).
"""
from __future__ import annotations

import json
import os

os.environ.setdefault("OMP_NUM_THREADS", "4")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "4")

_MODEL = None


def _get_model():
    """Cache model 1x per proses; paksa CPU (target CPU, bukan CUDA)."""
    global _MODEL
    if _MODEL is not None:
        return _MODEL
    try:
        from ultralytics import YOLO
    except ImportError as exc:
        raise RuntimeError("ultralytics_belum_terinstal") from exc
    import torch
    torch.set_num_threads(int(os.environ.get("YOLO_THREADS", "4")))
    _MODEL = YOLO("yolov8n.pt")
    return _MODEL


def detect_frame(frame: bytes, conf: float = 0.5) -> dict:
    """Deteksi 1 frame JPEG CPU. Return {detections, performance}.

    Frame di-decode ke BGR dulu (kontrak VisionTrack: track terima gambar,
    bukan bytes 1D) baru di-track.
    """
    import cv2
    import numpy as np

    model = _get_model()
    img = cv2.imdecode(np.frombuffer(frame, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("frame_bukan_gambar")
    results = model.track(source=img, conf=conf, persist=True,
                          tracker="bytetrack.yaml", verbose=False,
                          device="cpu", imgsz=640)
    out = []
    for index, box in enumerate(results[0].boxes):
        class_id = int(box.cls[0])
        name = model.names[class_id]
        track_id = int(boxes.id[index]) if (boxes := results[0].boxes).id is not None else None
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
        alert = "PPE: cek penutup kepala" if name == "person" else None
        out.append({
            "object": name,
            "confidence": round(float(box.conf[0]), 2),
            "track_id": track_id,
            "bbox": json.dumps({"x1": x1, "y1": y1, "x2": x2, "y2": y2}),
            "alert": alert,
        })
    speed = results[0].speed
    return {"detections": out, "performance": {
        "preprocessing_ms": round(speed["preprocess"], 2),
        "inference_ms": round(speed["inference"], 2),
        "postprocessing_ms": round(speed["postprocess"], 2)}}
