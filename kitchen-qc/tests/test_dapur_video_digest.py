"""Record + digest klip dapur: rekam MediaRecorder, upload qc/videos, digest 1 layar.

Kontrak: tab video dapur punya Rekam/Stop/Unggah hasil + digest;
backend GET /v1/qc/videos/{id}/digest 200 dengan durasi/status/temuan.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DAPUR = (ROOT / "frontend" / "dapur" / "src" / "App.tsx").read_text()
APIJS = (ROOT / "frontend" / "dapur" / "src" / "api.js").read_text()
APITS = (ROOT / "frontend" / "dapur" / "src" / "api.ts").read_text()
API = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()


def test_dapur_record_and_digest_wired():
    assert "Rekam klip" in DAPUR
    assert "Unggah hasil rekaman" in DAPUR
    assert "Lihat digest" in DAPUR
    assert "MediaRecorder" in DAPUR
    assert "getVideoDigest" in DAPUR
    assert "getVideoDigest" in APIJS and "getVideoDigest" in APITS


def test_digest_endpoint_registered():
    assert '"/v1/qc/videos/{video_id}/digest"' in API
    assert "def get_video_digest" in API
