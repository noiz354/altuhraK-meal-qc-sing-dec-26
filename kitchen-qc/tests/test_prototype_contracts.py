"""Kontrak prototipe statis — fitur Labs yang tidak punya test JS sendiri.

Tujuannya menangkap regresi yang lolos `node --check`: flag tanpa toggle, modul
yang dimuat di top-level (melanggar "OFF = 0 byte"), encoder WAV yang berubah
header, dan pola `async` pada fungsi pabrik yang membuat cleanup() gagal.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
INSP = ROOT / "docs" / "inspiration"
HTML = (INSP / "index.html").read_text()
APP = (INSP / "app.js").read_text()
REGISTRY = (ROOT / "docs" / "FEATURE-FLAGS.md").read_text()


def _registry_flags() -> set[str]:
    """Flag yang wajib punya toggle: baris registry tanpa '—'/'belum' di kolom demo."""
    keys = set()
    for line in REGISTRY.splitlines():
        m = re.match(r"\| `([a-z_]+)` \|", line)
        if not m:
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        demo = cells[4] if len(cells) > 4 else ""
        if "LOCKED" in line or demo.startswith("—") or "belum" in demo.lower():
            continue
        keys.add(m.group(1))
    return keys


def _toggles() -> set[str]:
    return set(re.findall(r'data-flag-toggle="([a-z_]+)"', HTML))


def test_every_lab_flag_has_a_toggle():
    assert sorted(_registry_flags() - _toggles()) == []


def test_every_toggle_is_registered_and_in_defaults():
    assert sorted(_toggles() - _registry_flags()) == []
    block = re.search(r"const FLAG_DEFAULTS = \{(.*?)\};", APP, re.S).group(1)
    defaults = set(re.findall(r"([a-z_]+):\s*(?:true|false)", block))
    assert sorted(_toggles() - defaults) == []


@pytest.mark.parametrize("flag", ["kitchen3d", "voice_note", "incident_clip"])
def test_feature_modules_are_lazy_loaded(flag):
    # OFF = 0 byte: modul hanya boleh masuk lewat import() di dalam handler.
    assert f'<script src="kitchen-3d.js">' not in HTML
    assert f'<script src="media-capture.js">' not in HTML
    assert 'import("./kitchen-3d.js")' in APP
    assert 'import("./media-capture.js")' in APP
    assert re.search(rf'data-flag-toggle="{flag}"', HTML)


def test_3d_module_contract():
    js = (INSP / "kitchen-3d.js").read_text()
    assert "export function mount" in js
    assert "setAnimationLoop(null)" in js           # GPU tidak merender setelah ditutup
    assert "forceContextLoss" in js
    assert "controls.dispose()" in js
    assert "prefers-reduced-motion" in js           # Q4: hormati preferensi gerak
    assert "±6" not in js and "> 6" in js           # klik tidak boleh menangkap drag orbit
    # Zona tanpa data (tone none) dilarang diberi tag bracketed (bug 2026-11-30:
    # TONE_LABEL[none] fallback "[WARN]" membuat 5 zona abu tampil "[WARN]").
    assert 'toneKey === "none" ? null' in js, "zone none harus tanpa tag bracketed"
    assert 'TONE_LABEL[toneKey] || "[WARN]"' not in js, "fallback [WARN] melanggar zona none"
    # DESIGN.md §2.1 (2026-11-30 bedah): warna zona mengikuti token semantik
    for hx in ("34d399", "fbbf24", "f87171", "94a3b8"):
        assert hx in js.lower(), f"token DESIGN.md {hx} hilang dari kitchen-3d.js"
    for tag in ("[OK]", "[WARN]", "[ALERT]"):
        assert tag in js, f"label bracketed {tag} hilang dari kitchen-3d.js"
    assert "three/examples/jsm" not in js           # vendor lokal rata, bukan path example
    assert "from 'three'" not in js and 'from "three"' not in js  # tanpa bare specifier


def test_3d_label_tone_css():
    """Label .k3d-label berwarna per tone DESIGN.md (bedah 2026-11-30)."""
    css = (INSP / "styles.css").read_text()
    for hx in ("#34D399", "#FBBF24", "#F87171", "#94A3B8"):
        assert hx in css, f"{hx} hilang dari styles.css"
    assert '[data-tone="ok"]' in css and '[data-tone="warn"]' in css
    assert '[data-tone="danger"]' in css and '[data-tone="alert"]' in css


EMOJI_RE = re.compile(
    "[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]")


def test_3d_module_has_no_emoji():
    """Ikon prototipe wajib SVG (lucide-sprite); emoji di kitchen-3d.js = regresi."""
    js = (INSP / "kitchen-3d.js").read_text()
    assert not EMOJI_RE.search(js), "emoji ditemukan di kitchen-3d.js; pakai SVG inline"
    assert '<svg' in js, "kitchen-3d.js harus memakai ikon SVG (use href)"


def test_inspiration_k3d_status_all_zones_explicit():
    """K3D_STATUS menamai keenam zona eksplisit (bedah 2026-11-30).

    Lima zona tone none = abu/simulasi; hanya Pengiriman (kirim) warn dari
    data demo coldchain. Tanpa data nyata per zona, badge adalah simulasi.
    """
    for zid in ("terima", "simpan", "prep", "masak", "plating", "kirim"):
        assert f"{zid}: {{ tone:" in APP or f"{zid}:{{tone:" in APP.replace(" ", ""), \
            f"zona {zid} tidak eksplisit di K3D_STATUS"
    assert 'kirim: { tone: "warn"' in APP, "Pengiriman harus warn (data demo coldchain)"


def test_inspiration_k3d_loads_real_zones_from_api():
    """Dapur 3D mengambil status nyata dari GET /v1/qc/zones bila terjangkau (Q-k3d-1)."""
    assert "/v1/qc/zones" in APP, "app.js harus memanggil endpoint zones"
    assert "loadK3dStatus" in APP and "window.MealQC.getZones" in APP
    assert 'k3dMode = res.mode === "real"' in APP, "mode real/simulasi tidak dipetakan"
    assert "K3D_STATUS = await loadK3dStatus()" in APP, "mount harus memakai status hasil fetch"
    client = (INSP / "api-client.js").read_text()
    assert "async function getZones" in client and "getZones" in client
    assert '"/v1/qc/zones"' in client or "'/v1/qc/zones'" in client


def test_inspiration_clock_three_timezones():
    """Jam di topbar prototipe memakai peta zona Indonesia (bedah 2026-11-30).

    Sama seperti mockup + 4 PWA: IANA Asia/Jakarta, Asia/Pontianak -> WIB;
    Asia/Makassar -> WITA; Asia/Jayapura -> WIT; selain itu fallback UTC offset.
    """
    html = (INSP / "index.html").read_text()
    assert 'id="clock-time"' in html and 'id="clock-date"' in html and 'id="clock-tz"' in html
    assert "Intl.DateTimeFormat" in APP
    assert "Asia/Jakarta" in APP and "Asia/Pontianak" in APP
    assert "Asia/Makassar" in APP and "Asia/Jayapura" in APP
    for abbr in ("WIB", "WITA", "WIT"):
        assert abbr in APP, f"singkatan {abbr} hilang dari app.js"
    assert "getTimezoneOffset" in APP, "fallback UTC offset tidak ada di app.js"
    assert "Intl.DateTimeFormat().resolvedOptions().timeZone" in APP


def test_media_module_contract():
    js = (INSP / "media-capture.js").read_text()
    for name in ("export function mount", "export function wavBlob",
                 "export async function putClip", "export async function countClips"):
        assert name in js
    # Regresi: pabrik async membuat pemanggil menerima Promise, bukan fungsi cleanup.
    assert not re.search(r"^async function (audio|video)Recorder\(", js, re.M)
    assert "MAX_AUDIO_S = 120" in js
    assert "MAX_CLIP_MS = 30000" in js
    assert "video/webm" in js                       # format klip yang benar-benar bisa diputar Chrome


@pytest.mark.skipif(shutil.which("node") is None, reason="node tidak tersedia")
def test_wav_encoder_writes_valid_riff_header():
    script = (
        "import { wavBlob } from './docs/inspiration/media-capture.js';"
        "const b = wavBlob(new Float32Array([0, 0.5, -0.5, 1]), 16000);"
        "const u = new Uint8Array(await b.arrayBuffer());"
        "const d = new DataView(u.buffer);"
        "console.log(JSON.stringify({size: b.size, type: b.type,"
        "riff: String.fromCharCode(...u.slice(0,4)),"
        "rate: d.getUint32(24,true), ch: d.getUint16(22,true),"
        "bits: d.getUint16(34,true), dataLen: d.getUint32(40,true)}));"
    )
    out = subprocess.run(["node", "--input-type=module", "-e", script], cwd=ROOT,
                         capture_output=True, text=True, timeout=60)
    assert out.returncode == 0, out.stderr
    body = json.loads(out.stdout)
    assert body == {"size": 52, "type": "audio/wav", "riff": "RIFF", "rate": 16000,
                    "ch": 1, "bits": 16, "dataLen": 8}


def test_passkey_lock_contract():
    """P5 di yang-dilewati.md: regresi 'kunci tidak muncul / tidak bisa dibuka'."""
    assert 'id="dapur-lock"' in HTML
    assert 'id="biometric-btn"' in HTML and 'id="pin-unlock"' in HTML
    assert 'lock.hidden = !(flags.passkey_login && !passkeyUnlocked)' in APP
    assert 'passkey_login: false' in APP
    assert '$("#biometric-btn").addEventListener' in APP


def test_every_registry_row_names_its_test():
    """Aturan AGENTS.md §3A.6: fitur Lab tanpa nama test = klaim tanpa bukti."""
    missing = []
    for line in REGISTRY.splitlines():
        m = re.match(r"\| `([a-z_]+)` \|", line)
        if not m or "LOCKED" in line:
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 7 or not cells[6] or cells[6].startswith("—"):
            missing.append(m.group(1))
    assert missing == []


def test_wireframe_covers_every_screen_with_ac():
    """Kontrak wireframe: satu kartu per layar yang punya AC, tanpa layar karangan.

    Menangkap dua regresi: (a) layar baru ditulis di file AC tapi tidak digambar,
    (b) kartu layar dibuat tanpa AC (nomor layar yang terlihat resmi padahal usulan).
    """
    ac = (ROOT / "docs" / "design-system" / "01-FITUR-DAN-LAYAR.md").read_text()
    screens_with_ac = set(re.findall(r"^### ([A-Z]{1,2}\d{2}) — ", ac, re.M))
    html = (ROOT / "docs" / "design-system" / "wireframes.html").read_text()
    drawn = set(re.findall(r'<article class="card" id="([A-Z]{1,2}\d{2})"', html))
    assert screens_with_ac, "file AC tidak memuat heading layar"
    assert drawn == screens_with_ac, {
        "digambar_tapi_tanpa_ac": sorted(drawn - screens_with_ac),
        "punya_ac_tapi_belum_digambar": sorted(screens_with_ac - drawn),
    }
