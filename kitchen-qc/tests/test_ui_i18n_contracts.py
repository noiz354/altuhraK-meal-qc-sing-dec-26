"""Kontrak teks UI & bahasa (mockup + 4 PWA).

Hanya membaca file (tanpa DB). Jalankan terpisah dengan `--noconftest` agar fixture
penghapus tabel di conftest.py tidak menyentuh database bersama:

    .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py -q --noconftest
"""
from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
MOCKUP = ROOT / "mockup"
APPS = ["owner", "dapur", "sekolah", "sopir"]


def _read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def test_pwa_i18n_engine_copies_identical():
    """Tiap PWA di-build sendiri (Dockerfile.frontend), jadi mesin i18n disalin; salinan wajib identik."""
    texts = {a: _read(ROOT / "frontend" / a / "src" / "i18n.js") for a in APPS}
    assert len(set(texts.values())) == 1, "src/i18n.js berbeda antar aplikasi; salin ulang dari sopir"


@pytest.mark.parametrize("app", APPS)
def test_pwa_lang_switch_wired(app):
    src = ROOT / "frontend" / app / "src"
    engine = _read(src / "i18n.js")
    assert "'en' : 'en'" not in engine
    assert re.search(r"=== 'id' \? 'id' : 'en'", engine), "bahasa bawaan harus EN"
    main = _read(src / "main.tsx")
    assert "startI18n(DICT, RULES)" in main and main.index("startI18n(") < main.index("createRoot("), \
        "startI18n wajib dipanggil sebelum React merender"
    assert "<LangSwitch" in _read(src / "App.tsx"), "pemilih bahasa tidak dipasang"
    lang = _read(src / "lang.js")
    assert "export const DICT" in lang and "export const RULES" in lang


def test_mockup_lang_switch_present():
    html = _read(MOCKUP / "index.html")
    assert 'data-lang="en"' in html and 'data-lang="id"' in html
    assert html.index('src="app.js"') < html.index('src="i18n.js"'), "i18n.js harus dimuat setelah app.js"
    engine = _read(MOCKUP / "i18n.js")
    assert 'var lang = "en";' in engine, "bahasa bawaan mockup harus EN"


UI_FILES = [MOCKUP / "index.html", MOCKUP / "app.js", MOCKUP / "demo-data.js", MOCKUP / "api-client.js"] + [
    p for a in APPS for p in (ROOT / "frontend" / a / "src").glob("*.js*")
] + [ROOT / "frontend" / a / "index.html" for a in APPS]


@pytest.mark.parametrize("path", UI_FILES, ids=lambda p: str(p.relative_to(ROOT)))
def test_ui_text_has_no_em_or_en_dash(path):
    """Permintaan user 2026-11-30: tanpa em-dash/en-dash di teks antarmuka."""
    bad = [i + 1 for i, line in enumerate(_read(path).splitlines()) if "—" in line or "–" in line]
    assert not bad, f"em/en-dash di baris {bad[:5]}"


TECH_TERMS = re.compile(r"localStorage\)|\bSPEC_ONLY\b|OPEN-QUESTION|\bsiswa_ref\b|Choose File|Retake|Settings<|School ID|Siswa ref|\bOnboard\b")


@pytest.mark.parametrize("path", [MOCKUP / "index.html"] + [ROOT / "frontend" / a / "src" / "App.tsx" for a in APPS],
                         ids=lambda p: str(p.relative_to(ROOT)))
def test_ui_text_has_no_developer_terms(path):
    """Teks yang tampil tidak memakai istilah pemrograman/kode internal (pengguna umum)."""
    text = re.sub(r"<!--.*?-->", "", _read(path), flags=re.S)
    text = re.sub(r"(?m)^\s*//.*$", "", text)
    hits = sorted(set(TECH_TERMS.findall(text)))
    assert not hits, f"istilah teknis tampil: {hits}"


def test_sekolah_returns_trays_with_backend_status():
    """Tidak ada status salah eja 'dibalikin'; jemput ompreng (dibalikkan) milik Sopir (custody PR #11,
    flow PDF 05 3.1-3.2), jadi Sekolah hanya menerima (diterima) atau menolak (tidak_diterima)."""
    for app in ("sekolah", "sopir"):
        src = _read(ROOT / "frontend" / app / "src" / "App.tsx")
        assert "dibalikin" not in src.replace("dibalikkan", ""), app
    sekolah = _read(ROOT / "frontend" / "sekolah" / "src" / "App.tsx")
    assert 'to: "dibalikkan"' not in sekolah and "to: 'dibalikkan'" not in sekolah
    assert 'to: "diterima"' in sekolah and 'to: "tidak_diterima"' in sekolah
    assert "actor = 'sekolah'" in _read(ROOT / "frontend" / "sekolah" / "src" / "api.js")


def test_mockup_mobile_drawer_and_hamburger():
    """HP/tablet (<= 980px): hamburger + logo di navbar, menu jadi laci dari kiri (bukan baris di atas)."""
    html = _read(MOCKUP / "index.html")
    for needle in ('id="menu-btn"', 'aria-controls="sidebar"', 'aria-expanded="false"', 'id="sidebar"',
                   'id="nav-scrim"', 'id="drawer-close"', 'class="topbar-brand"', 'assets/brand/logo-mark.png'):
        assert needle in html, needle
    css = _read(MOCKUP / "styles.css")
    block = css[css.index("@media(max-width:980px){\n  .shell{display:block}\n  /* menu jadi laci dari kiri */"):]
    assert ".sidebar.open{transform:none" in block and "translateX(-105%)" in block
    assert "overflow-x:auto;scroll-snap-type:x proximity" not in css, "menu satu baris lama masih ada"
    app = _read(MOCKUP / "app.js")
    assert 'matchMedia("(max-width:980px)")' in app and "function setOpen(o)" in app


def test_mockup_realtime_clock_and_footer():
    html = _read(MOCKUP / "index.html")
    assert 'id="clock-time"' in html and 'id="clock-date"' in html and 'id="clock-tz"' in html
    app = _read(MOCKUP / "app.js")
    assert '"Asia/Jakarta":"WIB"' in app and '"Asia/Makassar":"WITA"' in app and '"Asia/Jayapura":"WIT"' in app
    assert "setInterval(tick,1000)" in app
    footer = html[html.index('<footer class="app-footer">'):html.index("</footer>")]
    for needle in ("Team altuhraK", "Google Cloud AI Builder Cup 2026", "Indonesia", 'class="flag-id"'):
        assert needle in footer, needle


def test_pwa_shared_modules_in_sync():
    """Modul bersama PWA (i18n.js, shell.js) disalin dari frontend/sopir/src; harus identik (satu sumber)."""
    import subprocess
    import sys
    r = subprocess.run([sys.executable, str(ROOT / "scripts" / "sync_pwa_shared.py"), "--check"],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr


@pytest.mark.parametrize("app", APPS)
def test_pwa_clock_and_footer_used(app):
    src = _read(ROOT / "frontend" / app / "src" / "App.tsx")
    assert "<Clock" in src and "<AppFooter" in src
    assert "<span>9:41</span>" not in src, "jam status bar masih angka statis"


def test_footer_text_same_in_mockup_and_pwa():
    """Footer mockup dan PWA sama isinya; status peringkat lomba tidak ditampilkan (permintaan user)."""
    html = _read(MOCKUP / "index.html")
    footer = html[html.index('<footer class="app-footer">'):html.index("</footer>")]
    shell = _read(ROOT / "frontend" / "sopir" / "src" / "shell.js")
    for needle in ("Team altuhraK", "Google Cloud AI Builder Cup 2026", "Dibangun dengan ekosistem Google Cloud", "Indonesia"):
        assert needle in footer and needle in shell, needle
    assert "Top 50" not in footer and "Top 50" not in shell


@pytest.mark.parametrize("app", ["owner", "dapur", "sekolah", "sopir", "admin", "medis", "public"])
def test_pwa_loads_design_tokens(app):
    # Migrasi TSX (PR #9) sempat menghapus import ini di 7 main.tsx -> warna DESIGN.md hilang tanpa error.
    main = _read(ROOT / "frontend" / app / "src" / "main.tsx")
    assert "./design-tokens.css" in main, f"{app}/src/main.tsx tidak memuat design-tokens.css"
