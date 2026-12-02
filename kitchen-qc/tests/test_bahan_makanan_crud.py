"""CRUD bahan baku + makanan + komposisi per kuadran (F05 lanjutan)."""
from fastapi.testclient import TestClient
from app import config
from app.api import create_app

def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}

def _bahan(c, kode="BRS-001", satuan="kg"):
    r = c.post("/v1/bahan", headers=_c(c),
               json={"kode": kode, "nama": f"Bahan {kode}", "satuan": satuan,
                     "konversi_ke_gram": 1000.0 if satuan == "kg" else 1.0})
    assert r.status_code == 201, r.text
    return r.json()["kode"]

def test_bahan_crud():
    c = TestClient(create_app())
    _bahan(c)
    r = c.get("/v1/bahan/BRS-001", headers=_c(c))
    assert r.status_code == 200 and r.json()["satuan"] == "kg"
    r = c.get("/v1/bahan/NOPE", headers=_c(c))
    assert r.status_code == 404
    r = c.post("/v1/bahan", headers=_c(c),
               json={"kode": "BRS-001", "nama": "Dobel", "satuan": "kg", "konversi_ke_gram": 1000.0})
    assert r.status_code == 409 and r.json()["detail"] == "kode_sudah_ada"
    r = c.post("/v1/bahan", headers=_c(c),
               json={"kode": "X", "nama": "X", "satuan": "karung", "konversi_ke_gram": 1.0})
    assert r.status_code == 422
    r = c.put("/v1/bahan/BRS-001", headers=_c(c), json={"harga_per_satuan": 12000})
    assert r.status_code == 200 and r.json()["harga_per_satuan"] == 12000
    r = c.delete("/v1/bahan/BRS-001", headers=_c(c))
    assert r.status_code == 200 and r.json()["deleted"] == "BRS-001"
    r = c.get("/v1/bahan", headers=_c(c))
    assert r.status_code == 200 and r.json()["items"] == []

def test_bahan_delete_guarded_by_komposisi():
    c = TestClient(create_app())
    _bahan(c, "AYM-001", "kg")
    _bahan(c, "TEL-001", "pcs")
    r = c.post("/v1/makanan", headers=_c(c),
               json={"nama": "Ayam goreng", "kuadran": "Q1",
                     "komposisi": [{"bahan_kode": "AYM-001", "qty": 0.15, "satuan": "kg"}]})
    assert r.status_code == 201, r.text
    r = c.delete("/v1/bahan/AYM-001", headers=_c(c))
    assert r.status_code == 409 and r.json()["detail"] == "has_komposisi"
    r = c.delete("/v1/bahan/TEL-001", headers=_c(c))
    assert r.status_code == 200

def test_makanan_crud_dan_filter_kuadran():
    c = TestClient(create_app())
    _bahan(c, "BRS-002", "kg")
    r = c.post("/v1/makanan", headers=_c(c),
               json={"nama": "Nasi", "kuadran": "Q1",
                     "komposisi": [{"bahan_kode": "BRS-002", "qty": 0.12, "satuan": "kg"}]})
    assert r.status_code == 201, r.text
    mid = r.json()["id"]
    assert r.json()["kuadran"] == "Q1"
    r = c.get(f"/v1/makanan/{mid}", headers=_c(c))
    assert r.status_code == 200 and r.json()["komposisi"] == [
        {"bahan_kode": "BRS-002", "qty": 0.12, "satuan": "kg"}]
    r = c.get("/v1/makanan", headers=_c(c), params={"kuadran": "Q1"})
    assert r.status_code == 200 and any(x["id"] == mid for x in r.json()["items"])
    r = c.get("/v1/makanan", headers=_c(c), params={"kuadran": "Q2"})
    assert r.status_code == 200 and all(x["id"] != mid for x in r.json()["items"])
    r = c.get("/v1/makanan", headers=_c(c), params={"kuadran": "Q9"})
    assert r.status_code == 422
    r = c.put(f"/v1/makanan/{mid}", headers=_c(c), json={"kuadran": "Q2"})
    assert r.status_code == 200 and r.json()["kuadran"] == "Q2"
    r = c.delete(f"/v1/makanan/{mid}", headers=_c(c))
    assert r.status_code == 200
    assert c.get(f"/v1/makanan/{mid}", headers=_c(c)).status_code == 404

def test_makanan_dari_kuadran_tanpa_komposisi_lalu_set():
    c = TestClient(create_app())
    _bahan(c, "SYR-001", "g")
    r = c.post("/v1/makanan", headers=_c(c), json={"nama": "Sayur", "kuadran": "Q3"})
    assert r.status_code == 201 and r.json()["komposisi"] == []
    mid = r.json()["id"]
    # bahan tidak ada -> 404; qty 0 -> 422
    r = c.put(f"/v1/makanan/{mid}/komposisi", headers=_c(c),
              json={"komposisi": [{"bahan_kode": "NOPE", "qty": 50, "satuan": "g"}]})
    assert r.status_code == 404
    r = c.put(f"/v1/makanan/{mid}/komposisi", headers=_c(c),
              json={"komposisi": [{"bahan_kode": "SYR-001", "qty": 50, "satuan": "g"}]})
    assert r.status_code == 200
    assert r.json()["komposisi"] == [{"bahan_kode": "SYR-001", "qty": 50.0, "satuan": "g"}]
    # makanan tidak ada -> 404
    r = c.put("/v1/makanan/NOPE/komposisi", headers=_c(c),
              json={"komposisi": [{"bahan_kode": "SYR-001", "qty": 50, "satuan": "g"}]})
    assert r.status_code == 404
