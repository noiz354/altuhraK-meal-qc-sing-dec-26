"""CCTV-07 — DVR recording indexer + playback (home-cctv pola, tanpa Django).

Pola: sunil `src/recordings/{indexer,playback,services}.py` (Django) → ditulis
ulang sebagai fungsi Python murni untuk FastAPI (`/v1/cameras/{id}/recordings`,
`infra/readiness` leaf? endpoint playback).

- `scan_recordings(root, camera_id)`: pindai segmen MKV per jam
  `root/<camera_id>/YYYY-MM-DD/HH-*/segment_*.mkv` → list Recording.
- `sync_recordings`: catat ke DB ( tabel `recordings` opcional; bawaan:
  cukup list tanpa DB — fail-open).
- `playback_status`: status segmen (available/missing) + URL playback.

Fail-open: direktori tidak ada → list kosong, bukan error (ADR 0001).
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, asdict
from datetime import datetime
from pathlib import Path


@dataclass
class Recording:
    camera_id: str
    date: str           # YYYY-MM-DD
    hour: str           # HH
    filename: str
    path: str
    size_bytes: int
    mtime: str          # ISO


def _parse_segment(path: Path) -> Recording | None:
    # path: <root>/<camera_id>/YYYY-MM-DD/HH-*/segment_*.mkv
    try:
        rel = path.relative_to(path.parents[3]) if len(path.parents) >= 4 else path
        parts = path.parts
        camera_id = parts[-4]
        date = parts[-3]
        hour = parts[-2].split("-")[0]
    except Exception:
        return None
    try:
        st = path.stat()
    except OSError:
        return None
    return Recording(
        camera_id=camera_id, date=date, hour=hour,
        filename=path.name, path=str(path),
        size_bytes=st.st_size, mtime=datetime.fromtimestamp(st.st_mtime).isoformat(),
    )


def scan_recordings(root: str | Path) -> list[Recording]:
    """Pindai semua segmen MKV di bawah root. Kosong bila root tidak ada."""
    root = Path(root)
    if not root.exists():
        return []
    out: list[Recording] = []
    for mkv in sorted(root.rglob("*.mkv")):
        rec = _parse_segment(mkv)
        if rec:
            out.append(rec)
    return out


def playback_status(rec: Recording) -> dict:
    exists = Path(rec.path).exists()
    return {
        "camera_id": rec.camera_id,
        "date": rec.date,
        "hour": rec.hour,
        "filename": rec.filename,
        "available": exists,
        "url": f"/v1/cameras/{rec.camera_id}/recordings/{rec.date}/{rec.hour}/{rec.filename}" if exists else None,
    }


def list_by_camera(root: str | Path, camera_id: str) -> list[dict]:
    recs = scan_recordings(root)
    return [playback_status(r) for r in recs if r.camera_id == camera_id]


def sync_stats(root: str | Path) -> dict:
    recs = scan_recordings(root)
    return {
        "recordings": len(recs),
        "bytes_on_disk": sum(r.size_bytes for r in recs),
        "cameras": len({r.camera_id for r in recs}),
        "to_json": json.dumps([asdict(r) for r in recs]),
    }
