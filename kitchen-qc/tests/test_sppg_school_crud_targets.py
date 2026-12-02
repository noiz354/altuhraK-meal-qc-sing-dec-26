"""CRUD SPPG + sekolah per SPPG + target kuota/diet sekolah (F12/F13/F24)."""
from fastapi.testclient import TestClient
from app import config
from app.api import create_app

def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}

def _sppg(c, nama="SPPG A"):
    r = c.post("/v1/sppg", headers=_c(c),
               json={"nama": nama, "alamat": "Jl 1", "kapasitas_per_hari": 500})
    assert r.status_code == 201, r.text
    return r.json()["id"]

def _school(c, sppg_id, nama="SDN 09"):
    r = c.post("/v1/schools", headers=_c(c),
               json={"nama": nama, "sppg_id": sppg_id, "kuota_porsi_per_hari": 180})
    assert r.status_code == 201, r.text
    return r.json()["id"]

def test_sppg_crud():
    c = TestClient(create_app())
    sid = _sppg(c)
    r = c.get(f"/v1/sppg/{sid}", headers=_c(c))
    assert r.status_code == 200 and r.json()["nama"] == "SPPG A"
    r = c.get("/v1/sppg/NOPE", headers=_c(c))
    assert r.status_code == 404
    r = c.put(f"/v1/sppg/{sid}", headers=_c(c), json={"kapasitas_per_hari": 600})
    assert r.status_code == 200 and r.json()["kapasitas_per_hari"] == 600
    r = c.put(f"/v1/sppg/{sid}", headers=_c(c), json={"kapasitas_per_hari": 0})
    assert r.status_code == 422
    r = c.delete(f"/v1/sppg/{sid}", headers=_c(c))
    assert r.status_code == 200 and r.json()["deleted"] == sid
    r = c.get(f"/v1/sppg/{sid}", headers=_c(c))
    assert r.status_code == 404

def test_sppg_delete_guarded_by_schools():
    c = TestClient(create_app())
    sid = _sppg(c)
    _school(c, sid)
    r = c.delete(f"/v1/sppg/{sid}", headers=_c(c))
    assert r.status_code == 409 and r.json()["detail"] == "has_schools"

def test_school_crud_and_filter_per_sppg():
    c = TestClient(create_app())
    a, b = _sppg(c, "SPPG A"), _sppg(c, "SPPG B")
    s1, s2 = _school(c, a, "SDN 09"), _school(c, b, "SDN 10")
    r = c.get("/v1/schools", headers=_c(c), params={"sppg_id": a})
    assert r.status_code == 200
    ids = [x["id"] for x in r.json()["items"]]
    assert s1 in ids and s2 not in ids
    r = c.get(f"/v1/schools/{s1}", headers=_c(c))
    assert r.status_code == 200 and r.json()["sppg_id"] == a
    r = c.put(f"/v1/schools/{s1}", headers=_c(c), json={"kuota_porsi_per_hari": 200})
    assert r.status_code == 200 and r.json()["kuota_porsi_per_hari"] == 200
    r = c.put(f"/v1/schools/{s1}", headers=_c(c), json={"kuota_porsi_per_hari": 0})
    assert r.status_code == 422
    # sekolah tanpa batch bisa dihapus
    r = c.delete(f"/v1/schools/{s2}", headers=_c(c))
    assert r.status_code == 200
    r = c.get(f"/v1/schools/{s2}", headers=_c(c))
    assert r.status_code == 404

def test_school_delete_guarded_by_batches():
    c = TestClient(create_app())
    sid = _sppg(c)
    sch = _school(c, sid)
    r = c.post("/v1/batches", headers=_c(c),
               json={"sppg_id": sid, "school_id": sch, "tanggal": "2026-11-28", "porsi": 100})
    assert r.status_code == 201, r.text
    r = c.delete(f"/v1/schools/{sch}", headers=_c(c))
    assert r.status_code == 409 and r.json()["detail"] == "has_batches"

def _targets(sch, **kw):
    body = {"total_siswa": 320, "target_porsi_harian": 150, "halal_saja": True,
            "jumlah_non_halal": 0, "vegetarian": 6,
            "alergi": {"kacang": 12, "susu_sapi": 8}, "diet_lain": {},
            "catatan": ""}
    body.update(kw)
    return body

def test_school_targets_crud_and_rules():
    c = TestClient(create_app())
    sid = _sppg(c)
    sch = _school(c, sid)
    r = c.get(f"/v1/schools/{sch}/targets", headers=_c(c))
    assert r.status_code == 404  # belum ada + sekolah ada
    r = c.get("/v1/schools/NOPE/targets", headers=_c(c))
    assert r.status_code == 404  # sekolah tidak ada
    # target melebihi kuota -> 422
    r = c.put(f"/v1/schools/{sch}/targets", headers=_c(c), json=_targets(sch, target_porsi_harian=999))
    assert r.status_code == 422
    # halal_saja + non_halal>0 -> 422
    r = c.put(f"/v1/schools/{sch}/targets", headers=_c(c), json=_targets(sch, jumlah_non_halal=5))
    assert r.status_code == 422
    # alergi tak dikenal -> 422
    r = c.put(f"/v1/schools/{sch}/targets", headers=_c(c), json=_targets(sch, alergi={"sambal": 3}))
    assert r.status_code == 422
    # halal_saja=false tanpa catatan -> 422
    r = c.put(f"/v1/schools/{sch}/targets", headers=_c(c),
              json=_targets(sch, halal_saja=False, jumlah_non_halal=5, catatan=""))
    assert r.status_code == 422
    # happy path + upsert idempoten
    good = _targets(sch, halal_saja=False, jumlah_non_halal=5, catatan="pisah wadah")
    r = c.put(f"/v1/schools/{sch}/targets", headers=_c(c), json=good)
    assert r.status_code == 200 and r.json()["jumlah_non_halal"] == 5
    r = c.put(f"/v1/schools/{sch}/targets", headers=_c(c), json=good)
    assert r.status_code == 200
    r = c.get(f"/v1/schools/{sch}/targets", headers=_c(c))
    assert r.status_code == 200 and r.json()["school_id"] == sch

def test_school_diet_summary_advisory():
    c = TestClient(create_app())
    sid = _sppg(c)
    sch = _school(c, sid)
    c.put(f"/v1/schools/{sch}/targets", headers=_c(c), json=_targets(sch))
    r = c.get(f"/v1/schools/{sch}/diet-summary", headers=_c(c))
    assert r.status_code == 200
    body = r.json()
    assert body["gate"] == "needs_review"  # pantangan 0 < target
    assert any("kacang" in w for w in body["warning"])
    r = c.get("/v1/schools/NOPE/diet-summary", headers=_c(c))
    assert r.status_code == 404


def test_school_search_q_filters_by_nama_or_id():
    """Picker sekolah P0 #2: cari tanpa ketik ID persis (?q=, ILIKE id/nama)."""
    c = TestClient(create_app())
    sid = _sppg(c)
    s1 = _school(c, sid, "SDN Harapan 09")
    s2 = _school(c, sid, "SMP Pelita 10")
    r = c.get("/v1/schools", headers=_c(c), params={"q": "harapan"})
    assert r.status_code == 200
    ids = [x["id"] for x in r.json()["items"]]
    assert s1 in ids and s2 not in ids
    # cari per id parsial + kombinasi sppg_id
    r = c.get("/v1/schools", headers=_c(c), params={"q": s2[-4:], "sppg_id": sid})
    assert r.status_code == 200
    ids = [x["id"] for x in r.json()["items"]]
    assert s2 in ids
