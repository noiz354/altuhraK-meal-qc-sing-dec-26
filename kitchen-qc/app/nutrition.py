"""Akses tabel AKG/TKPI fixture (AT-01, Slice 1).

Data resmi (D4/D11 RESOLVED 2026-11-30) di ``app/data/``:
- ``akg.csv`` — AKG per golongan (jk x usia_min..usia_max) x zat gizi.
- ``tkpi.csv`` — zat gizi per 100 g per kode bahan (TKPI 2017).
- ``porsi_tkpi.csv`` — gram per 1 porsi per kode (konversi porsi).
"""
from __future__ import annotations

import csv
from pathlib import Path

_DATA_DIR = Path(__file__).resolve().parent / "data"

# Zat gizi yang bersamaan ada di akg.csv dan tkpi.csv (nama kolom identik).
ZAT_BERSAMA = ("energi", "protein", "lemak", "kh", "serat", "kalsium", "fosfor",
               "besi", "natrium", "kalium", "tembaga", "seng", "thiamin",
               "riboflavin", "niasin", "vitc")

_MSG_UNAVAILABLE = "data tidak tersedia untuk golongan ini"
_MSG_TIDAK_DIKETAHUI = "Tidak diketahui"
_MSG_TIDAK_LENGKAP = "tidak lengkap"
_MSG_AMBANG = "ambang_belum_diputuskan"


# --- Ambang kepatuhan per porsi (FINAL; 2026-11-30) ---
#
# Sumber resmi, diverifikasi ke PDF resmi:
# - Peraturan BGN No. 5/2026 tentang Standar Gizi MBG, Pasal 5 ayat (3)
#   (PDF: peraturan.bpk.go.id/Download/414688/...; Pasal 4: AKG mengacu
#   ke menteri kesehatan = Permenkes 28/2019; Pasal 3 ayat (2): cakupan
#   energi, protein, lemak, karbohidrat, serat, air, vitamin, mineral).
#   Isi ayat (3): pagi 20-25% kecukupan energi, siang 30-35%.
# - Keputusan Kepala BGN No. 401.1/2025 (Juknis TA 2026), Lampiran I
#   Bab 1 §3.4(e) "Standar Gizi MBG", Tabel 2 "Rujukan AKG Satu Kali MBG"
#   (PDF: cdn-web.bgn.go.id/juknis/01KFZQGR85YKY1HRMNDK4RRM1P.pdf,
#   status "Berlaku" di bgn.go.id/juknis). Tabela memuat rentang energi,
#   protein, lemak, karbohidrat per kelompok sasaran.
# Nilai di bawah SENGAJA di sini sebagai konstanta terpisah agar mudah
# diubah tanpa menyentuh logika. Serat/vitamin/mineral/air TIDAK punya
# ambang resmi per porsi di dokumen ini; status zat itu tetap null
# (alasan: ambang_belum_diputuskan).
AMBANG_SATUAN = "% AKG"

AMBANG_PAGI_MIN, AMBANG_PAGI_MAX = 20.0, 25.0
AMBANG_SIANG_MIN, AMBANG_SIANG_MAX = 30.0, 35.0
AMBANG_SATUAN = "% AKG"

# Batas bawah gram per porsi per kelompok (Juknis 401.1 Tabel 2).
# Dibedakan per kelompok karena angka absolutnya berbeda; persentase
# energi tetap sama untuk semua kelompok (lihat fungsi ambang_ok).
AMBANG_GRAM_PER_KELOMPOK: dict[str, dict[str, float]] = {
    "sd_1_3": {"protein": 8.0, "lemak": 11.0, "kh": 50.0},
    "sd_4_6": {"protein": 15.8, "lemak": 19.5, "kh": 87.0},
    "smp": {"protein": 20.3, "lemak": 22.5, "kh": 97.5},
    "sma": {"protein": 21.0, "lemak": 22.5, "kh": 105.0},
    "balita": {"protein": 6.0, "lemak": 13.5, "kh": 64.5},
    "hamil": {"protein": 22.1, "lemak": 20.2, "kh": 118.5},
    "menyusui": {"protein": 26.3, "lemak": 20.2, "kh": 123.0},
}


def _read_csv(name: str) -> list[dict]:
    with (_DATA_DIR / name).open(newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


_AKG: list[dict] | None = None
_TKPI: dict[str, dict] | None = None
_PORSI: dict[str, dict] | None = None


def akg_rows() -> list[dict]:
    global _AKG
    if _AKG is None:
        _AKG = _read_csv("akg.csv")
    return _AKG


def tkpi() -> dict[str, dict]:
    global _TKPI
    if _TKPI is None:
        _TKPI = {r["kode"]: r for r in _read_csv("tkpi.csv")}
    return _TKPI


def porsi() -> dict[str, dict]:
    global _PORSI
    if _PORSI is None:
        _PORSI = {r["kode"]: r for r in _read_csv("porsi_tkpi.csv")}
    return _PORSI


def find_golongan(jk: str, usia_min: int, usia_max: int) -> dict | None:
    """Baris AKG untuk golongan eksak (jk, usia_min, usia_max).

    ``jk``: ``semua`` (anak <10 th), ``L``, atau ``P``. Tidak ditemukan
    -> ``None`` (pemanggil menampilkan pesan, bukan 0).
    """
    for row in akg_rows():
        if (row.get("jk") == jk and int(row["usia_min"]) == usia_min
                and int(row["usia_max"]) == usia_max):
            return row
    return None


def nilai(row: dict, zat: str) -> float | None:
    v = (row.get(zat) or "").strip()
    if not v:
        return None
    try:
        return float(v)
    except ValueError:
        return None
