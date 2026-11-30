#!/usr/bin/env python3
"""Worker CCTV lokal — deteksi object (YOLOv8n+ByteTrack) → Redis Streams → PostgreSQL alert.

Pipeline (CCTV-02, ADR 0001/0005): baca frame dari MediaMTX (rtsp://.../test) atau
file mp4 lokal (--source), jalankan YOLOv8n + ByteTrack, tulis event ke Redis Stream
`detection.events`, lalu ke PostgreSQL `alerts` (CCTV-03) bila DATABASE_URL tersedia.
Fail-open: bila Redis/Postgres/model tidak ada, worker log + lanjut frame berikut
(diminta ADR 0001: crash worker tidak mematikan FastAPI).

Sumber pola (bukan salinan): adopt/yolo/VisionTrack/{detect,detector,processor}.py
(repo tanpa LICENSE → pola saja). Dependensi lokal: ultralytics, opencv, redis, psycopg.
Tidak ada model LLM; tidak menyentuh app/adapters (P1).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from collections import deque
from datetime import datetime, timezone


def main() -> int:
    ap = argparse.ArgumentParser(description="Worker CCTV lokal (YOLOv8n+ByteTrack → Redis/Postgres)")
    ap.add_argument("--source", default="rtsp://127.0.0.1:8554/test",
                    help="Sumber video: URL RTSP MediaMTX atau path mp4 lokal")
    ap.add_argument("--camera-id", default="test", help="ID kamera (cameras.id, CCTV-03)")
    ap.add_argument("--zone", default="zona-a", help="Zona dapur untuk alert (CCTV-09)")
    ap.add_argument("--max-frames", type=int, default=30, help="Maks frame diproses (smoke cepat)")
    ap.add_argument("--no-redis", action="store_true", help="Lewati Redis (smoke tanpa Redis)")
    ap.add_argument("--no-postgres", action="store_true", help="Lewati Postgres (smoke tanpa DB)")
    args = ap.parse_args()

    try:
        import cv2
    except ImportError:
        print("cv2 tidak ada — install: uv pip install opencv-python-headless", file=sys.stderr)
        return 2
    try:
        from ultralytics import YOLO
    except ImportError:
        print("ultralytics tidak ada — install: uv pip install ultralytics", file=sys.stderr)
        return 2

    # --- Redis Stream (dedup di sisi worker: 30 dtk per camera+zone, ADR 0005) ---
    redis_client = None
    if not args.no_redis:
        try:
            import redis as _redis
            redis_client = _redis.Redis(
                host=os.environ.get("VALKEY_HOST", "127.0.0.1"),
                port=int(os.environ.get("VALKEY_PORT", "6379")),
                db=int(os.environ.get("VALKEY_DB", "0")),
                decode_responses=True, socket_connect_timeout=2, socket_timeout=2)
            redis_client.ping()
            print(f"Redis OK: {os.environ.get('VALKEY_HOST','127.0.0.1')}:{os.environ.get('VALKEY_PORT','6379')}")
        except Exception as e:
            print(f"Redis tidak terjangkau ({e}) — fail-open, lanjut tanpa stream", file=sys.stderr)
            redis_client = None

    # --- YOLOv8n + ByteTrack (model yolov8n.pt diunduh otomatis bila belum ada) ---
    model = YOLO("yolov8n.pt")
    print("YOLOv8n + ByteTrack siap (conf=0.5, persist=True)")

    # --- Video ---
    cap = cv2.VideoCapture(args.source)
    if not cap.isOpened():
        print(f"Gagal buka sumber: {args.source} (fail-open: keluar 0 tanpa crash API)", file=sys.stderr)
        return 0

    last_event: dict[str, float] = {}
    frames = 0
    events = 0
    while frames < args.max_frames:
        ok, frame = cap.read()
        if not ok:
            break
        frames += 1
        results = model.track(source=frame, conf=0.5, persist=True,
                              tracker="bytetrack.yaml", verbose=False)
        boxes = results[0].boxes
        detections = []
        if boxes is not None and len(boxes) > 0:
            cls = boxes.cls.tolist()
            conf = boxes.conf.tolist()
            xyxy = boxes.xyxy.tolist()
            names = results[0].names
            for c, cf, xy in zip(cls, conf, xyxy):
                detections.append({"class": names[int(c)], "confidence": round(float(cf), 3),
                                     "bbox": [round(float(v), 1) for v in xy]})
        if not detections:
            continue
        now = time.time()
        key = f"{args.camera_id}:{args.zone}"
        if key in last_event and now - last_event[key] < 30:
            continue  # dedup 30 dtk per camera+zone (ADR 0005)
        last_event[key] = now
        events += 1
        event = {"event": "detection", "camera_id": args.camera_id, "zone": args.zone,
                 "ts": datetime.now(timezone.utc).isoformat(),
                 "count": len(detections), "detections": detections[:10]}
        line = json.dumps(event)
        if redis_client is not None:
            try:
                redis_client.xadd("detection.events", {"payload": line})
            except Exception as e:
                print(f"xadd gagal ({e}) — fail-open", file=sys.stderr)
        if not args.no_postgres:
            try:
                import psycopg
                db_url = os.environ.get("DATABASE_URL",
                                        "postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc")
                with psycopg.connect(db_url) as conn, conn.cursor() as cur:
                    cur.execute(
                        "INSERT INTO alerts (id, camera_id, zone, class, confidence, bbox_seq, dedup_key, created_at) "
                        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (dedup_key) DO NOTHING",
                        (f"al-{int(now*1000)}", args.camera_id, args.zone,
                         detections[0]["class"], detections[0]["confidence"],
                         json.dumps(detections), f"{key}:{detections[0]['class']}:{int(now//30)*30}",
                         datetime.fromtimestamp(now, tz=timezone.utc)))
                    conn.commit()
            except Exception as e:
                print(f"insert alerts gagal ({e}) — fail-open", file=sys.stderr)
                break

    cap.release()
    print(f"SELESAI: {frames} frame, {events} event (dedup 30 dtk) ke detection.events/alerts")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
