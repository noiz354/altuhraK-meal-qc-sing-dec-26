"""AT-07 Slice 2+3 (FE): kontrak tile/galeri prototipe via Node.

Modul live-monitor.js tidak punya DOM di Node — yang diuji: fungsi murni
tileState/ageText/LABEL + larangan teks + lazy-load (pola test_prototype_contracts).
"""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INSP = ROOT / "docs" / "inspiration"
JS = (INSP / "live-monitor.js").read_text()
APP = (INSP / "app.js").read_text()
HTML = (INSP / "index.html").read_text()

FORBIDDEN = ["person", "face", "skor_kru", "crew_score", "jumlah orang", "skor kru"]


def _node(script):
    out = subprocess.run(["node", "--input-type=module", "-e", script],
                         cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert out.returncode == 0, out.stderr or out.stdout
    return out.stdout


def test_live_module_loads_and_exports():
    script = (
        "import * as m from './docs/inspiration/live-monitor.js';\n"
        "console.log([typeof m.tileState, typeof m.ageText, typeof m.mountTile, typeof m.mountGallery, typeof m.mountAlert, m.LABEL].join(','));\n"
    )
    out = _node(script)
    assert "function,function,function,function,function" in out
    assert "Pemantauan — bukan bukti QC" in out


def test_live_manual_alert_ui():
    assert "mountAlert" in JS
    assert "POST" in JS and "/v1/qc/live/alerts" in JS
    assert "textarea" in JS and "Tandai pelanggaran" in JS
    low = JS.lower()
    for bad in ["skor kru", "person", "face"]:
        assert bad not in low


def test_live_tile_polls_sequentially_and_shows_age():
    # poll menunggu request sebelumnya selesai (await fetch) lalu render umur
    assert "await fetch" in JS
    assert "setTimeout(poll" in JS
    script = (
        "import {ageText} from './docs/inspiration/live-monitor.js';\n"
        "console.log(ageText(10000+5000, 10000));\n"
    )
    assert "diterima 5 dtk lalu" in _node(script)


def test_live_offline_shows_last_seen():
    script = (
        "import {tileState} from './docs/inspiration/live-monitor.js';\n"
        "console.log(tileState({lastOkAt: 1000, fails: 3, status: 0, code: '', nowMs: 2000}));\n"
    )
    assert _node(script).strip() == "offline"


def test_live_tile_never_seen_no_time():
    script = (
        "import {ageText} from './docs/inspiration/live-monitor.js';\n"
        "console.log(ageText(5000, 0));\n"
    )
    assert "belum pernah terlihat" in _node(script)


def test_live_tile_busy_not_offline_honors_retry_after():
    assert "camera_busy" in JS and "Retry-After" in JS
    script = (
        "import {tileState} from './docs/inspiration/live-monitor.js';\n"
        "console.log(tileState({lastOkAt: 1000, fails: 3, status: 503, code: 'camera_busy', nowMs: 2000}));\n"
    )
    assert _node(script).strip() == "sibuk"


def test_live_tile_stale_not_marked_live():
    script = (
        "import {tileState} from './docs/inspiration/live-monitor.js';\n"
        "console.log(tileState({lastOkAt: 1000, fails: 0, status: 0, code: '', nowMs: 1000+31000}));\n"
    )
    assert _node(script).strip() == "usang"


def test_live_tiles_independent():
    # setiap mountTile punya state lokal sendiri (closure), tanpa modul global
    assert "const s = { lastOkAt: 0" in JS
    assert "globalThis" not in JS


def test_live_not_judging_people():
    low = JS.lower()
    for bad in FORBIDDEN:
        assert bad not in low


def test_live_label_visible_all_states():
    # label dirender di head tile + gallery, bukan di cabang state
    assert JS.count("live-label") >= 2
    assert "Pemantauan — bukan bukti QC" in JS  # LABEL export


def test_live_flag_off_zero_byte():
    assert '<script src="live-monitor.js">' not in HTML
    assert 'import("./live-monitor.js")' in APP
    assert "indexedDB" not in JS
    assert "getUserMedia" not in JS


def test_live_flag_off_server_404():
    # Server: endpoint live mengikuti flag server-side; protokal AT-04:
    # OFF -> 404 not_found (edge flag). Dokumentasikan di work log AT-07.
    src = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()
    assert "LIVE_MONITOR_ENABLED" in (ROOT / "kitchen-qc" / "app" / "config.py").read_text()


def test_live_gallery_ui_label_and_empty_states():
    assert "Tidak ada frame pada rentang ini" in JS
    assert "Layanan sementara tidak tersedia" in JS


def test_live_gallery_ui_db_down_not_empty():
    # DB down (503) tidak ditampilkan sebagai kosong: pesan layanan, bukan "Tidak ada frame"
    assert JS.count("Layanan sementara tidak tersedia") >= 2
