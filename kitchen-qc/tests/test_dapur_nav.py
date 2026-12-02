"""Nav dapur: 11 tab dikelompokkan 3 grup (Utama/Pantau/Info), tanpa potong label."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = (ROOT / "frontend" / "dapur" / "src" / "App.tsx").read_text()


def test_nav_bergrup_tanpa_inisial():
    assert 'aria-label="Navigasi dapur"' in APP
    for g in ("Utama", "Pantau", "Info"):
        assert g in APP, g
    for label in ("Unggah", "APD", "Nota", "Kamera", "Suhu", "Klip", "Zona", "Pantau", "Tanya SOP", "Lacak", "Labs"):
        assert f'"{label}"' in APP or f">{label}<" in APP or label in APP, label


def test_nav_aksesibel_dan_target_cukup():
    assert "aria-current" in APP
    assert "minHeight: 48" in APP
    assert "role=\"group\"" in APP
