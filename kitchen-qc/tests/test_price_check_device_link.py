"""Cek harga bahan (acuan nota riil) + QR ikat perangkat sekali-pakai (P1/P0 2026-12-02)."""
from fastapi.testclient import TestClient
from app import config
from app.api import create_app


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _sppg(c):
    r = c.post("/v1/sppg", headers=_c(c),
               json={"nama": "SPPG Harga", "alamat": "Jl", "kapasitas_per_hari": 500})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _bahan(c, kode="BERAS", nama="Beras premium", harga=15000):
    r = c.post("/v1/bahan", headers=_c(c),
               json={"kode": kode, "nama": nama, "satuan": "kg",
                     "harga_per_satuan": harga, "konversi_ke_gram": 1000.0})
    assert r.status_code in (201, 409), r.text


def test_price_benchmark_tanpa_acuan_jujur():
    """Sampel < min → cukup_data False; UI wajib sembunyikan verdict (bukan menebak)."""
    c = TestClient(create_app())
    _bahan(c)
    r = c.get("/v1/prices/benchmark", headers=_c(c), params={"bahan_kode": "BERAS"})
    assert r.status_code == 200, r.text
    acuan = r.json()["acuan"]
    assert acuan["cukup_data"] is False
    assert acuan["median"] is None


def test_price_benchmark_bahan_tidak_ada_422():
    c = TestClient(create_app())
    r = c.get("/v1/prices/benchmark", headers=_c(c), params={"bahan_kode": "TIDAK-ADA"})
    assert r.status_code == 422 and r.json()["detail"] == "bahan_tidak_ditemukan"


def test_price_check_tanpa_acuan_verdict_jujur_dan_idempoten():
    c = TestClient(create_app())
    _bahan(c)
    body = {"bahan_kode": "BERAS", "harga_per_satuan": 16500, "pemasok_teks": "Toko Maju"}
    r1 = c.post("/v1/price-checks", headers={**_c(c), "Idempotency-Key": "pc-jujur-1"}, json=body)
    assert r1.status_code == 201, r1.text
    j = r1.json()
    assert j["verdict"] == "tidak_ada_acuan" and j["cukup_data"] is False
    # Retry key sama = respons sama (tanpa data ganda).
    r2 = c.post("/v1/price-checks", headers={**_c(c), "Idempotency-Key": "pc-jujur-1"}, json=body)
    assert r2.status_code == 201 and r2.json() == j


def test_price_check_bahan_tidak_ada_422():
    c = TestClient(create_app())
    r = c.post("/v1/price-checks", headers=_c(c),
               json={"bahan_kode": "TIDAK-ADA", "harga_per_satuan": 1000})
    assert r.status_code == 422 and r.json()["detail"] == "bahan_tidak_ditemukan"


def test_device_link_sekali_pakai_dan_tidak_bisa_ditebak():
    c = TestClient(create_app())
    sid = _sppg(c)
    r = c.post("/v1/schools", headers=_c(c),
               json={"nama": "SDN QR Test", "sppg_id": sid, "kuota_porsi_per_hari": 100})
    school_id = r.json()["id"]
    r = c.post("/v1/devices/link", headers=_c(c), json={"school_id": school_id})
    assert r.status_code == 201, r.text
    code = r.json()["code"]
    assert len(code) >= 32  # 128-bit, tidak bisa ditebak
    r = c.get(f"/v1/devices/link/{code}", headers=_c(c))
    assert r.status_code == 200 and r.json()["sekolah"]["id"] == school_id
    # Replay = 410 (tidak bisa dipakai dua HP).
    r = c.get(f"/v1/devices/link/{code}", headers=_c(c))
    assert r.status_code == 410
    # Kode ngasal = 410 juga (tidak bocorkan mana yang pernah ada).
    r = c.get("/v1/devices/link/ngasal-tidak-ada", headers=_c(c))
    assert r.status_code == 410
