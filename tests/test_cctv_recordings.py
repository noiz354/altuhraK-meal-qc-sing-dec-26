"""CCTV-07 — DVR indexer + playback (pola sunil home-cctv recordings/)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from infra.recordings.services import list_by_camera, scan_recordings, sync_stats


def _make_tree(tmp: Path):
    cam = tmp / "dapur-01-kamera-A" / "2026-11-30" / "14-00"
    cam.mkdir(parents=True)
    (cam / "segment_0001.mkv").write_bytes(b"x" * 1024)
    (cam / "segment_0002.mkv").write_bytes(b"y" * 2048)
    other = tmp / "dapur-01-kamera-B" / "2026-11-30" / "15-00"
    other.mkdir(parents=True)
    (other / "segment_0001.mkv").write_bytes(b"z" * 512)


def test_scan_finds_segments(tmp_path):
    _make_tree(tmp_path)
    recs = scan_recordings(tmp_path)
    assert len(recs) == 3
    assert {r.camera_id for r in recs} == {"dapur-01-kamera-A", "dapur-01-kamera-B"}
    assert {r.hour for r in recs} == {"14", "15"}


def test_scan_missing_root_empty(tmp_path):
    assert scan_recordings(tmp_path / "tidak-ada") == []


def test_list_by_camera_and_playback_url(tmp_path):
    _make_tree(tmp_path)
    items = list_by_camera(tmp_path, "dapur-01-kamera-A")
    assert len(items) == 2
    assert all(i["available"] for i in items)
    assert items[0]["url"].startswith("/v1/cameras/dapur-01-kamera-A/recordings/2026-11-30/14/")


def test_sync_stats_bytes(tmp_path):
    _make_tree(tmp_path)
    stats = sync_stats(tmp_path)
    assert stats["recordings"] == 3
    assert stats["bytes_on_disk"] == 1024 + 2048 + 512
    assert stats["cameras"] == 2
