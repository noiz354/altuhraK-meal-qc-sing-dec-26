"""Konversi adopt -> TS hasil akhir (sumber Python boleh, hasil wajib TS).

Setiap modul TS di frontend/shared/packages/cctv/ adalah konversi pola
adopt/* (ditulis ulang, bukan salinan verbatim).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CCTV = ROOT / "frontend" / "shared" / "packages" / "cctv"
FILES = ["detector.ts", "processor.ts", "database.ts", "camera.ts",
         "visualTasks.ts", "mealWaste.ts"]


def test_ts_hasil_ada_dan_bukan_python():
    for f in FILES:
        src = (CCTV / f).read_text()
        assert len(src) > 500, f
        for py in ("from ultralytics import", "import cv2", "def detect_objects(",
                   "import psycopg", "subprocess.run", "argparse.ArgumentParser"):
            assert py not in src, f"{f} masih Python: {py}"
        assert ("export function" in src or "export const" in src or "export interface" in src), f


def test_detector_ts_kontrak():
    src = (CCTV / "detector.ts").read_text()
    for k in ("Detection", "dapurAlert", "normalizeDetection", "PPE: cek penutup kepala",
              "CONF_DEFAULT", "bytetrack"):
        assert k in src, k


def test_processor_ts_kontrak():
    src = (CCTV / "processor.ts").read_text()
    for k in ("createAnalytics", "updateAnalytics", "digestLine", "seen_objects"):
        assert k in src, k


def test_database_ts_kontrak():
    src = (CCTV / "database.ts").read_text()
    for k in ("dedupKey", "digestSession", "alertPayload", "DetectionSession"):
        assert k in src, k


def test_camera_ts_kontrak():
    src = (CCTV / "camera.ts").read_text()
    for k in ("streamUrls", "recordingName", "validCameraId", "8554", "8888"):
        assert k in src, k


def test_visualtasks_ts_kontrak():
    src = (CCTV / "visualTasks.ts").read_text()
    for k in ("bboxXyxyToYolo", "plateClassOf", "cropToDataUrl", "kakigori"):
        assert k in src, k


def test_mealwaste_ts_kontrak():
    src = (CCTV / "mealWaste.ts").read_text()
    for k in ("fetchMenuPlanner", "savePlateCount", "ringkasForecast", "mockAlerts"):
        assert k in src, k
