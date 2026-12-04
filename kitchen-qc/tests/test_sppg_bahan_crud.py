"""Kebutuhan bahan per SPPG: manual + impor dari menu plan (F05 lanjutan + F12)."""
from fastapi.testclient import TestClient
from app import config
from app.api import create_app

def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}

def _sppg(c):
    r = c.post("/v1/sppg", headers=_c(c),
               json={"nama": "SPPG A", "alamat": "Jl 1", "kapasitas_per_hari": 500})
    assert r.status_code == 201, r.text
    return r.json()["id"]

def test_sppg_bahan_manual_crud():
    c = TestClient(create_app())
    sid = _sppg(c)
    r = c.get(f"/v1/sppg/{sid}/bahan", headers=_c(c))
    assert r.status_code == 200 and r.json()["items"] == []
    assert c.get("/v1/sppg/NOPE/bahan", headers=_c(c)).status_code == 404
    # satuan liar -> 422; qty negatif -> 422
    bad = {"items": [{"bahan_kode": "BRS", "qty": 10, "satuan": "karung"}]}
    assert c.put(f"/v1/sppg/{sid}/bahan", headers=_c(c), json=bad).status_code == 422
    bad = {"items": [{"bahan_kode": "BRS", "qty": -1, "satuan": "kg"}]}
    assert c.put(f"/v1/sppg/{sid}/bahan", headers=_c(c), json=bad).status_code == 422
    good = {"items": [{"bahan_kode": "BRS", "qty": 50, "satuan": "kg"},
                      {"bahan_kode": "TEL", "qty": 200, "satuan": "pcs"}]}
    r = c.put(f"/v1/sppg/{sid}/bahan", headers=_c(c), json=good)
    assert r.status_code == 200 and len(r.json()["items"]) == 2
    r = c.get(f"/v1/sppg/{sid}/bahan", headers=_c(c))
    assert r.status_code == 200 and {i["bahan_kode"] for i in r.json()["items"]} == {"BRS", "TEL"}

def test_sppg_bahan_manual_tidak_tertimpa_impor_plan():
    c = TestClient(create_app())
    sid = _sppg(c)
    # 1) manual dulu
    r = c.put(f"/v1/sppg/{sid}/bahan", headers=_c(c),
              json={"items": [{"bahan_kode": "BRS", "qty": 50, "satuan": "kg"}]})
    assert r.status_code == 200
    assert r.json()["items"][0]["sumber"] == "manual"
    # 2) buat plan untuk sppg ini tanpa LLM: tulis langsung via store.connect()
    # shopping: AYM terdaftar (kg) + KDL tak terdaftar -> warning gram
    import uuid
    from app import store
    plan_id = uuid.uuid4().hex
    conn = store.connect()
    try:
        assert store.get_sppg(conn, sid) is not None, "sppg hilang"
        store.save_menu_plan(conn, {"id": plan_id, "sppg_id": sid,
                                    "constraints": {}, "menu_plan": [],
                                    "shopping_list": [{"kode": "AYM", "nama": "Ayam", "total_g": 1500.0},
                                                      {"kode": "KDL", "nama": "Kedelai", "total_g": 800.0}],
                                    "basis": "hitung", "gate": "needs_review"})
    finally:
        try:
            conn.close()
        except Exception:
            pass
    # daftarkan AYM sebagai bahan kg (konversi 1000) -> impor jadi 1.5 kg
    r = c.post("/v1/bahan", headers=_c(c),
               json={"kode": "AYM", "nama": "Ayam", "satuan": "kg", "konversi_ke_gram": 1000.0})
    assert r.status_code == 201, r.text
    r = c.post(f"/v1/sppg/{sid}/bahan/import-plan", headers=_c(c), json={"plan_id": plan_id})
    assert r.status_code == 200, r.text
    items = {i["bahan_kode"]: i for i in r.json()["items"]}
    assert items["BRS"]["sumber"] == "manual" and items["BRS"]["qty"] == 50.0
    assert items["AYM"]["sumber"] == f"plan:{plan_id}"
    assert items["AYM"]["qty"] == 1.5 and items["AYM"]["satuan"] == "kg"
    assert items["KDL"]["satuan"] == "g" and items["KDL"]["qty"] == 800.0
    assert any("KDL" in w for w in r.json()["warnings"])
    # kode terdaftar tidak masuk warning
    assert not any("AYM" in w for w in r.json()["warnings"])
    # idempoten: impor ulang plan sama -> jumlah baris tetap
    r = c.post(f"/v1/sppg/{sid}/bahan/import-plan", headers=_c(c), json={"plan_id": plan_id})
    assert r.status_code == 200 and len(r.json()["items"]) == 3
    # plan beda sppg -> 422; plan tidak ada -> 404; sppg tidak ada -> 404
    sid2 = _sppg(c)
    r = c.post(f"/v1/sppg/{sid2}/bahan/import-plan", headers=_c(c), json={"plan_id": plan_id})
    assert r.status_code == 422 and r.json()["detail"] == "plan_beda_sppg"
    assert c.post(f"/v1/sppg/{sid}/bahan/import-plan", headers=_c(c),
                  json={"plan_id": "NOPE"}).status_code == 404
    assert c.post("/v1/sppg/NOPE/bahan/import-plan", headers=_c(c),
                  json={"plan_id": plan_id}).status_code == 404

def test_sppg_stok_butuh_pakai_sisa():
    c = TestClient(create_app())
    sid = _sppg(c)
    r = c.get(f"/v1/sppg/{sid}/stok", headers=_c(c))
    assert r.status_code == 200 and r.json()["items"] == []
    c.put(f"/v1/sppg/{sid}/bahan", headers=_c(c),
          json={"items": [{"bahan_kode": "BRS", "qty": 50, "satuan": "kg"}]})
    r = c.get(f"/v1/sppg/{sid}/stok", headers=_c(c))
    assert r.json()["items"] == [{"bahan_kode": "BRS", "satuan": "kg", "butuh": 50.0,
                                  "terpakai": 0.0, "sisa": 50.0, "status": "aman"}]
    # pakai sebagian -> sisa + status; pakai melebihi sisa -> 422
    r = c.post(f"/v1/sppg/{sid}/bahan/pakai", headers=_c(c),
               json={"items": [{"bahan_kode": "BRS", "qty": 45, "satuan": "kg"}]})
    assert r.status_code == 200
    assert r.json()["items"][0] == {"bahan_kode": "BRS", "satuan": "kg", "butuh": 50.0,
                                    "terpakai": 45.0, "sisa": 5.0, "status": "menipis"}
    r = c.post(f"/v1/sppg/{sid}/bahan/pakai", headers=_c(c),
               json={"items": [{"bahan_kode": "BRS", "qty": 6, "satuan": "kg"}]})
    assert r.status_code == 422
    r = c.post(f"/v1/sppg/{sid}/bahan/pakai", headers=_c(c),
               json={"items": [{"bahan_kode": "BRS", "qty": 5, "satuan": "kg"}]})
    assert r.status_code == 200 and r.json()["items"][0]["status"] == "habis"
    assert c.get("/v1/sppg/NOPE/stok", headers=_c(c)).status_code == 404
