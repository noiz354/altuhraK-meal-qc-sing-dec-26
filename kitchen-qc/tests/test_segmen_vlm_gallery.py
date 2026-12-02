"""Gallery segmen + analisa VLM lintas peran (owner/admin/medis).

Kontrak: endpoint segmen/analyze/snapshot terdaftar; worker simpan snapshot
per segmen; SegmentGallery dipakai owner+admin+medis (lazy, tanpa HLS ganda).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()
TASKS = (ROOT / "kitchen-qc" / "app" / "workers" / "tasks.py").read_text()
GAL = (ROOT / "frontend" / "shared" / "packages" / "cctv" / "SegmentGallery.tsx").read_text()
OWNER = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()
MEDIS = (ROOT / "frontend" / "medis" / "src" / "App.tsx").read_text()
ADMIN = (ROOT / "frontend" / "admin" / "src" / "App.tsx").read_text()


def test_segmen_analyze_snapshot_registered():
    assert "/v1/qc/videos/{video_id}/segments" in API
    assert "/v1/qc/videos/{video_id}/analyze" in API
    assert "/v1/qc/videos/{video_id}/segmen/{segmen}/snapshot" in API
    assert "def create_video_segments" in API
    assert "def analyze_video_vlm" in API
    assert "def get_seg_snapshot" in API


def test_worker_simpan_snapshot_per_segmen():
    assert "segmen_n" in TASKS and "snapshot" in TASKS
    assert "CAP_PROP_POS_MSEC" in TASKS


def test_gallery_lintas_peran():
    assert "SegmentGallery" in GAL
    assert "Analisa VLM" in GAL
    assert "Potong per 10 dtk" in GAL
    for src, name in ((OWNER, "owner"), (MEDIS, "medis"), (ADMIN, "admin")):
        assert "SegmentGallery" in src, name
