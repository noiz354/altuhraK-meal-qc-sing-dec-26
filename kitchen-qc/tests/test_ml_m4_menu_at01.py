"""AT-01 — penilaian menu 1 porsi terhadap AKG nyata.

AC-1 (Slice 1): daftar AKG identik fixture.
AC-2 (Slice 2): aktual/selisih/capaian per zat; status null tanpa ambang.
AC-3: golongan tidak ada -> pesan, bukan 0.
AC-4: status per zat "ambang_belum_diputuskan", F05 tetap PARTIAL.
Edge: gram porsi dari porsi_tkpi.csv; zat tidak diketahui bukan 0;
berat 0/negatif ditolak.
"""
import pytest

from app import nutrition
from app.ml.m4_menu import (
    AMBANG_BELUM_DIPUTUSKAN,
    GOLONGAN_TIDAK_TERSEDIA,
    gram_dari_porsi,
    nilai_menu,
)
from app.ml.m4_menu import TIDAK_DIKETAHUI, TIDAK_LENGKAP


def test_akg_list_matches_fixture():
    rows = nutrition.akg_rows()
    assert len(rows) == 19
    golongan_7_9 = nutrition.find_golongan("semua", 7, 9)
    assert golongan_7_9 is not None
    assert float(golongan_7_9["energi"]) == 1650
    assert float(golongan_7_9["protein"]) == 40
    # Semua baris punya nilai energi (tidak kosong).
    for r in rows:
        assert r["energi"].strip() != ""


def test_menu_missing_golongan_returns_message():
    result = nilai_menu([("AP001", 150.0)], "L", 99, 99)
    assert result["golongan_tidak_tersedia"] is True
    assert result["pesan"] == GOLONGAN_TIDAK_TERSEDIA
    assert result["akg_status"] == []


def test_ambang_null_when_undecided():
    result = nilai_menu([("AP001", 150.0)], "semua", 7, 9)
    rows = result["akg_status"]
    assert rows, "akg_status harus berisi per zat gizi"
    # Zat dengan ambang resmi (energi/protein/lemak/kh) sekarang terisi
    # status; zat lain tetap null + alasan ambang_belum_diputuskan.
    resmi = [r for r in rows if r["zat"] in ("energi", "protein", "lemak", "kh")]
    assert all(r["status"] in ("memenuhi", "kurang") for r in resmi)
    lainnya = [r for r in rows if r["zat"] not in ("energi", "protein", "lemak", "kh")]
    assert all(r["status"] is None and r["alasan_status_null"] == AMBANG_BELUM_DIPUTUSKAN for r in lainnya)


def test_ambang_sementara_status_memenuhi_kurang():
    # 150 g nasi, golongan 7-9, siang: capaian energi 16,4% < 30% -> kurang.
    result = nilai_menu([("AP001", 150.0)], "semua", 7, 9, waktu="siang")
    energi = next(r for r in result["akg_status"] if r["zat"] == "energi")
    assert energi["status"] == "kurang"
    assert energi["ambang"] == {"persen_min": 30.0, "persen_max": 35.0, "waktu": "siang"}
    assert "alasan_status_null" not in energi
    # Pagi (20-25%): 16,4% juga kurang.
    result_pagi = nilai_menu([("AP001", 150.0)], "semua", 7, 9, waktu="pagi")
    assert next(r for r in result_pagi["akg_status"] if r["zat"] == "energi")["status"] == "kurang"
    # Protein: 150 g nasi -> 4,5 g < batas bawah sd_1_3 (8,0) -> kurang.
    protein = next(r for r in result["akg_status"] if r["zat"] == "protein")
    assert protein["status"] == "kurang"
    assert protein["ambang"]["gram_min"] == 8.0
    # Zat tanpa ambang resmi (serat, vitamin, mineral) tetap null.
    serat = next(r for r in result["akg_status"] if r["zat"] == "serat")
    assert serat["status"] is None
    assert serat["alasan_status_null"] == AMBANG_BELUM_DIPUTUSKAN
    # Waktu tidak dikenal -> ValueError.
    with pytest.raises(ValueError):
        nilai_menu([("AP001", 150.0)], "semua", 7, 9, waktu="malam")


def test_menu_assessment_computes_capaian():
    # 150 g nasi (AP001): energi per 100 g = 180 -> aktual 270 kkal.
    result = nilai_menu([("AP001", 150.0)], "semua", 7, 9)
    energi = next(r for r in result["akg_status"] if r["zat"] == "energi")
    assert energi["aktual"] == pytest.approx(270.0, abs=0.1)
    assert energi["akg"] == 1650
    assert energi["selisih"] == pytest.approx(270.0 - 1650.0, abs=0.1)
    assert energi["capaian_pct"] == pytest.approx(270.0 / 1650.0 * 100, abs=0.1)
    # Ambang sementara: siang 30-35% -> 16,4% = kurang, bukan null.
    assert energi["status"] == "kurang"
    assert "unverified" not in str(result).lower()


def test_gram_conversion_per_porsi():
    gram = gram_dari_porsi("AP001")
    assert gram == 150.0
    # Hasil 150 g harus sama dengan pemakaian berat porsi dari porsi_tkpi.csv.
    result = nilai_menu([("AP001", gram)], "semua", 7, 9)
    energi = next(r for r in result["akg_status"] if r["zat"] == "energi")
    assert energi["aktual"] == pytest.approx(180.0 * 150.0 / 100.0, abs=0.1)
    assert gram_dari_porsi("XX999") is None


def test_unknown_nutrient_not_zero():
    # Bahan dengan sel zat kosong di tkpi.csv -> "Tidak diketahui", bukan 0.
    # AP059 (kerupuk) punya riboflavin kosong di CSV.
    result = nilai_menu([("AP059", 10.0)], "semua", 7, 9)
    row = next(r for r in result["akg_status"] if r["zat"] == "riboflavin")
    assert row["aktual"] is None
    assert row.get("label") == TIDAK_DIKETAHUI
    assert result["tidak_lengkap"] is True
    assert TIDAK_LENGKAP == "tidak lengkap"


def test_invalid_weight_rejected():
    with pytest.raises(ValueError):
        nilai_menu([("AP001", 0.0)], "semua", 7, 9)
    with pytest.raises(ValueError):
        nilai_menu([("AP001", -10.0)], "semua", 7, 9)
