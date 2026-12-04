"""Kontrak Kelola owner (2026-12-04): kumpulan kartu -> klik -> satu alur.

Kelola tidak lagi satu halaman panjang berisi JSON mentah. Tiap kartu membuka
komponen di frontend/owner/src/kelola/ yang memuat datanya sendiri dan menampilkan
error sebagai kalimat awam.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "frontend" / "owner" / "src"
APP = (SRC / "App.tsx").read_text(encoding="utf-8")
KEL = {p.name: p.read_text(encoding="utf-8") for p in (SRC / "kelola").glob("*.tsx")}


def test_kelola_is_card_hub_not_navbar_tabs():
    ids = re.findall(r'\{ id: "(\w+)", label:', APP.split("const KELOLA_CARDS")[1].split("];")[0])
    assert ids == ["nota", "bayar", "kiriman", "sisa", "rute", "jadwal", "stok", "supplier", "sistem"]
    assert 'className="kl-hub-card"' in APP and "Semua menu kelola" in APP
    # Navbar owner tidak bertambah: kartu hanya di dalam halaman Kelola.
    topbar = (SRC / "Topbar.tsx").read_text(encoding="utf-8")
    assert "Bayar supplier" not in topbar and "Rute antar" not in topbar


def test_no_raw_json_on_screen():
    assert "JSON.stringify" not in APP
    for name, src in KEL.items():
        assert "JSON.stringify" not in src, name
    for gone in ("predAliasOut", "routeOut", "aggOut", "incidentsOut", "panelO01Out", "menuPlanOut", "function SupplierPanel"):
        assert gone not in APP, gone


def test_qr_sekolah_renders_image_lazily():
    k = KEL["KirimanTab.tsx"]
    assert 'import("qrcode")' in k  # lazy-load (AGENTS §3A)
    assert 'from "qrcode"' not in k
    assert "createDeviceLink" in k and "kedaluwarsa" in k


def test_bayar_supplier_preview_before_pay():
    b = KEL["BayarSupplierTab.tsx"]
    assert "Tinjau pembayaran" in b and "<Dialog" in b
    # paySupplier hanya dipanggil dari konfirmasi dialog, bukan dari input ID nota mentah.
    assert b.index("Tinjau pembayaran") < b.rindex("Catat lunas")
    assert "ID nota" not in b


def test_lokasi_kind_matches_backend():
    s = KEL["SistemTab.tsx"]
    assert '"school" | "sppg"' in s
    assert 'kind: "sekolah"' not in APP and "<option>supplier</option>" not in APP


def test_jadwal_and_rute_readable():
    assert "listSchedules" in KEL["JadwalTab.tsx"] and 'className="kl-cal"' in KEL["JadwalTab.tsx"]
    r = KEL["RuteTab.tsx"]
    assert "optimizeRoute" in r and "tidak_terlayani" in r and "kl-stops" in r


def test_errors_are_plain_sentences():
    ui = KEL["ui.tsx"]
    for code in ("invalid_api_key", "db_unavailable", "depot_tanpa_koordinat", "kode_kedaluwarsa_atau_terpakai"):
        assert code in ui
    assert "Coba lagi" in ui


def test_demo_mode_is_lazy_and_labelled():
    main = (SRC / "main.tsx").read_text(encoding="utf-8")
    assert 'import("./demo/mockApi.ts")' in main and '=== "demo"' in main
    assert 'from "./demo/mockApi' not in main  # build biasa tidak membawa mock
    mock = (SRC / "demo" / "mockApi.ts").read_text(encoding="utf-8")
    assert "data simulasi" in mock  # P4: data simulasi wajib berlabel
    pkg = (ROOT / "frontend" / "owner" / "package.json").read_text(encoding="utf-8")
    assert '"build:demo"' in pkg and "--mode demo" in pkg


def test_linktree_brand_lang_footer():
    html = (ROOT / "frontend" / "linktree" / "index.html").read_text(encoding="utf-8")
    assert "<title>Meal QC · Linktree</title>" in html
    assert "logo-mark.png" in html and "Team altuhraK" in html
    assert 'data-lang="id"' in html and 'data-lang="en"' in html
    assert "asia-southeast2" not in html and "Proyek" not in html
    assert "unpkg.com" not in html and "—" not in html
