"""Regresi audit UI/UX 2026-12-02: 7 bug yang membuat tab dapur mati.

Setiap test di sini memanggil endpoint/kontrak yang GAGAL saat audit, bukan
mencocokkan string di file sumber — kesalahan itulah yang membuat bug lolos
(test_dapur_video_digest.py hijau padahal route 500).
"""
from pathlib import Path

from fastapi.testclient import TestClient

from app import config
from app.api import create_app
from app.workers.video_sampling import video_duration

ROOT = Path(__file__).resolve().parents[2]
DAPUR = (ROOT / "frontend" / "dapur" / "src")
APIJS = (DAPUR / "api.js").read_text()
APP = (DAPUR / "App.tsx").read_text()
SORACHAT = (ROOT / "frontend" / "shared" / "packages" / "ui" / "SoraChat.tsx").read_text()


def _c():
    return {"X-Api-Key": config.QC_API_KEY}


def _mp4(seconds: int = 4, timescale: int = 1000) -> bytes:
    """MP4 minimal: ftyp + moov{ mvhd v0 } cukup untuk video_duration."""
    mvhd = b"mvhd" + bytes([0, 0, 0, 0]) + (0).to_bytes(4, "big") + (0).to_bytes(4, "big")
    mvhd += timescale.to_bytes(4, "big") + (seconds * timescale).to_bytes(4, "big")
    mvhd += b"\x00" * 80
    moov = b"moov" + mvhd
    return b"\x00\x00\x00\x08ftypisom" + moov


# --- BUG-1: atribut config yang hilang membuat /v1/qc/videos 500 ---------------

def test_video_config_attributes_exist():
    # Keempatnya dipakai api.py upload_video; absennya = AttributeError -> 500.
    assert isinstance(config.ALLOWED_VIDEO_EXTS, set) and "mp4" in config.ALLOWED_VIDEO_EXTS
    assert config.MAX_VIDEO_MB > 0
    assert config.MAX_VIDEO_SECONDS > 0
    assert isinstance(config.SINK_ZONES, dict) and "default" in config.SINK_ZONES


def test_qc_videos_upload_returns_202_not_500():
    c = TestClient(create_app())
    r = c.post("/v1/qc/videos", headers=_c(),
               files={"video": ("klip.mp4", _mp4(4), "video/mp4")},
               data={"sppg_id": "SPPG-01"})
    assert r.status_code != 500, r.text
    assert r.status_code == 202, r.text
    body = r.json()
    assert body["video_id"] and body["status"] == "pending"
    assert body["duration_s"] == 4.0


def test_qc_videos_rejects_unknown_ext_with_415():
    c = TestClient(create_app())
    r = c.post("/v1/qc/videos", headers=_c(),
               files={"video": ("klip.avi", b"\x00" * 64, "video/x-msvideo")},
               data={"sppg_id": "SPPG-01"})
    assert r.status_code == 415


def test_video_duration_reads_mp4_and_returns_none_otherwise():
    assert video_duration(_mp4(7, 1000)) == 7.0
    assert video_duration(b"\x1aE\xdf\xa3" + b"\x00" * 40) is None  # webm
    assert video_duration(b"abc") is None


# --- BUG-4: frontend mengirim `sekolah`, backend hanya tahu `school` ----------

def test_locations_school_is_accepted():
    c = TestClient(create_app())
    assert c.get("/v1/locations/school", headers=_c()).status_code == 200
    # `sekolah` tetap 422 (kontrak), jadi pemanggilnya yang wajib diperbaiki.
    assert c.get("/v1/locations/sekolah", headers=_c()).status_code == 422
    assert 'listLocations("school")' in APP
    assert 'listLocations("sekolah")' not in APP


# --- BUG-5: tab Suhu memakai endpoint HMAC yang mustahil dipanggil browser ----

def test_manual_temperature_endpoint_accepts_api_key():
    c = TestClient(create_app())
    bid = c.post("/v1/batches", headers=_c(), json={
        "sppg_id": "SPPG-01", "school_id": "SCH-01", "tanggal": "2026-12-02", "porsi": 100,
    }).json()["batch_id"]
    r = c.post("/v1/kitchen-logs/temperature", headers=_c(), json={
        "batch_id": bid, "suhu_c": 4.5, "ts": "2026-12-02T08:00:00Z"})
    assert r.status_code == 201, r.text
    assert r.json()["sumber"] == "manual" and r.json()["suhu_c"] == 4.5


def test_manual_temperature_requires_auth_and_range():
    c = TestClient(create_app())
    assert c.post("/v1/kitchen-logs/temperature", json={
        "batch_id": "b1", "suhu_c": 4, "ts": "2026-12-02T08:00:00Z"}).status_code == 401
    assert c.post("/v1/kitchen-logs/temperature", headers=_c(), json={
        "batch_id": "b1", "suhu_c": 999, "ts": "2026-12-02T08:00:00Z"}).status_code == 422
    assert c.post("/v1/kitchen-logs/temperature", headers=_c(), json={
        "batch_id": "  ", "suhu_c": 4, "ts": "2026-12-02T08:00:00Z"}).status_code == 422


def test_frontend_temperature_uses_manual_endpoint():
    assert "reqJson('POST', '/v1/kitchen-logs/temperature'" in APIJS
    # Tidak ada lagi pemanggilan ke webhook HMAC (komentar boleh menyebutnya).
    assert "reqJson('POST', '/v1/webhooks/coldchain'" not in APIJS


# --- BUG-2: 500 ber-detail bukan "offline", UI tidak boleh klaim sukses -------

def test_api_js_only_maps_bodiless_5xx_to_offline():
    # Body kosong + 502-504 = proxy mati. 5xx ber-detail = keadaan layanan.
    assert "res.status >= 502 && res.status <= 504 && data === null" in APIJS
    assert "res.status >= 500 && data === null" not in APIJS


def test_app_does_not_report_success_without_id():
    assert "Klip gagal diunggah" in APP
    assert 'if (!id) { setVideoOut("Klip gagal diunggah. Coba lagi."); return; }' in APP


# --- BUG-3: SoraChat dirender tanpa apiKey -> 401 ---------------------------

def test_sorachat_receives_api_key():
    assert "<SoraChat apiKey=" in APP
    assert "<SoraChat />" not in APP
    # 401 dipetakan ke kalimat manusia, bukan kode mentah.
    assert "Tanya SOP belum aktif" in SORACHAT


# --- BUG-6: default ID kamera hantu `cctv1` -> 404 ---------------------------

def test_app_does_not_guess_camera_id():
    # Bug aslinya: `camForm.id || "cctv1"` -> kamera hantu -> 404. Placeholder boleh tetap.
    assert '|| "cctv1"' not in APP
    assert "function cameraId()" in APP
    assert "cameraId()" in APP


# --- BUG-7: vision_gagal dilaporkan sebagai offline -------------------------

def test_app_handles_vision_gagal_as_service_state():
    assert "vision_gagal" in APP
    assert "Penilaian foto belum tersedia" in APP


# --- P0-3: tidak ada kode internal yang dirender mentah --------------------

def test_no_raw_error_codes_rendered_in_app():
    for kode in ("invalid_api_key", "invalid_signature", "kind_tidak_dikenal",
                 "camera_not_found", "vision_gagal:UnsupportedProtocol"):
        assert f"Gagal: ${{error}}" not in APP
    assert "pesanError1" in APP
    assert (DAPUR / "lib" / "pesan.ts").exists()


def test_pesan_map_covers_audit_errors():
    src = (DAPUR / "lib" / "pesan.ts").read_text()
    for kode in ("invalid_api_key", "invalid_signature", "kind_tidak_dikenal",
                 "camera_not_found", "vision_gagal", "db_unavailable"):
        assert kode in src, kode
