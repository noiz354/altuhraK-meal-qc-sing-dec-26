"""Nav dapur: bottom nav 5 slot (audit 2026-12-02 P0-1).

Dulu: grid 3 kolom berisi 11 tombol di atas layar (±200 px = 22% viewport).
Sekarang: 5 slot di bawah (jangkauan ibu jari) + baris chip untuk slot berisi >1
layar. Semua 11 layar tetap terjangkau, dan `?tab=` dihormati saat reload.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = (ROOT / "frontend" / "dapur" / "src" / "App.tsx").read_text()
CSS = (ROOT / "frontend" / "dapur" / "src" / "index.css").read_text()


def test_bottom_nav_lima_slot():
    assert 'aria-label="Navigasi dapur"' in APP
    assert "bottom-nav" in APP
    for slot in ("Unggah", "Pantau", "Catat", "Lacak", "Lainnya"):
        assert f'["{slot}"' in APP, slot
    # Grid 3 kolom lama tidak boleh kembali.
    assert 'gridTemplateColumns: "repeat(3, 1fr)"' not in APP


def test_semua_sebelas_layar_terjangkau():
    for tab in ("unggah", "nota", "live", "kamera", "suhu", "video", "apd",
                "lacak", "zona", "tanya", "labs"):
        assert f"{tab}:" in APP, tab
    for label in ("Unggah", "Nota", "Pantau", "Kamera", "Suhu", "Klip",
                  "APD", "Lacak", "Zona", "Tanya SOP", "Labs"):
        assert f'"{label}"' in APP, label


def test_nav_aksesibel_dan_target_cukup():
    assert "aria-current" in APP
    assert 'role="group"' in APP
    # Slot ≥ 56 px, chip ≥ 44 px (target sentuh), dan slot di bawah layar.
    assert ".nav-slot {" in CSS
    assert "min-height: 56px" in CSS
    assert "min-height: 44px" in CSS
    assert "position: sticky" in CSS


def test_deep_link_dan_tombol_back():
    # ?tab= dibaca saat mount dan popstate mengembalikan tab sebelumnya.
    assert "function tabDariUrl()" in APP
    assert "useState<Tab>(tabDariUrl)" in APP
    assert 'addEventListener("popstate"' in APP
    assert "pushState" in APP
