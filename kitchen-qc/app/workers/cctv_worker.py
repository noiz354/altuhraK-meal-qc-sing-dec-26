"""Worker CCTV YOLO (pola VisionTrack processor.py + database.py, ditulis ulang).

Jalan terpisah dari FastAPI (python -m app.workers.cctv_worker).
Loop: baca frame snapshot per kamera (QC_CAMERAS) -> YOLO detect ->
tulis alert dedup 30 dtk ke PostgreSQL alerts + sinyal batch terkait.
Fail-open: kamera mati / model hilang -> log + lanjut, tanpa crash.
"""
from __future__ import annotations

import json
import logging
import time

log = logging.getLogger(__name__)


def run_once(conn, camera_id: str, frame: bytes, batch_id: str | None = None) -> int:
    """Proses 1 frame -> tulis alert baru. Return jumlah alert ditulis."""
    from app.adapters import yolo_detector as det
    from app import store

    try:
        out = det.detect_frame(frame)
    except RuntimeError as exc:
        log.warning(json.dumps({"event": "yolo_tidak_tersedia", "camera_id": camera_id,
                                "reason": str(exc)[:80]}, separators=(",", ":")))
        return 0
    n = 0
    for d in out["detections"]:
        dedup = f"{camera_id}:{d['object']}:{d.get('track_id') or d['bbox'][:16]}"
        aid = store.save_cctv_alert(conn, camera_id=camera_id, zone="dapur",
                                    class_=d["object"], confidence=d["confidence"],
                                    bbox_seq=[d["bbox"]], dedup_key=dedup,
                                    alert=d.get("alert"))
        if aid:
            n += 1
            if batch_id:
                try:
                    store.create_signal(conn, batch_id, "dapur",
                                        f"CCTV {camera_id}: {d['object']} conf {d['confidence']}"
                                        + (f" — {d['alert']}" if d.get("alert") else ""))
                except Exception:
                    pass
    conn.commit()
    return n


def main() -> None:
    import os
    from app import config

    cams = getattr(config, "QC_CAMERAS", {}) or {}
    if not cams:
        print("QC_CAMERAS kosong — isi env JSON {camera_id:{url}} dulu.")
        return
    try:
        import cv2
    except ImportError:
        print("opencv (cv2) belum terinstal di backend — worker butuh cv2 untuk RTSP.")
        return
    from app import store as _store

    while True:
        for cid, spec in cams.items():
            url = spec if isinstance(spec, str) else spec.get("url", "")
            if not url:
                continue
            conn = _store.connect()
            try:
                cam = cv2.VideoCapture(url)
                ok, frame = cam.read() if cam.isOpened() else (False, None)
                cam.release()
                if not ok or frame is None:
                    log.warning(json.dumps({"event": "kamera_gagal", "camera": cid}, separators=(",", ":")))
                    continue
                import cv2 as _cv
                _, buf = _cv.imencode(".jpg", frame)
                n = run_once(conn, cid, buf.tobytes())
                log.info(json.dumps({"event": "cctv_frame", "camera": cid, "alert_baru": n}, separators=(",", ",")))
            except Exception as exc:
                log.warning(json.dumps({"event": "cctv_gagal", "camera": cid,
                                        "reason": type(exc).__name__}, separators=(",", ":")))
            finally:
                try:
                    conn.close()
                except Exception:
                    pass
        time.sleep(int(os.environ.get("CCTV_POLL_S", "10")))


if __name__ == "__main__":
    main()
