"""Endpoint optimasi rute (riset 13 §4, ADR-0014).

Butuh Postgres. Jalankan ke database TERPISAH (conftest menghapus semua tabel):
    DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc_test \\
      .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_api_route_optimize.py -q
"""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app

H = {"X-Api-Key": config.QC_API_KEY}
SPPG = "SPPG-RUTE-TEST"
TGL = "2026-12-01"
SCHOOLS = {  # titik contoh di sekitar depot, bukan koordinat resmi
    "SDN Uji 01": (-6.3260, 106.8740, 120),
    "SDN Uji 02": (-6.3640, 106.8820, 90),
    "SDN Uji 03": (-6.3380, 106.8560, 150),
    "SDN Uji 04": (-6.3510, 106.8650, 60),
}


def _seed(c, with_depot=True, skip_coord=None):
    if with_depot:
        assert c.put(f"/v1/locations/sppg/{SPPG}", headers=H, json={"lat": -6.37, "lon": 106.89}).status_code == 200
    ids = {}
    for name, (lat, lon, porsi) in SCHOOLS.items():
        if name != skip_coord:
            r = c.put(f"/v1/locations/school/{name}", headers=H, json={"lat": lat, "lon": lon, "jam_makan": "11:30"})
            assert r.status_code == 200, r.text
        r = c.post("/v1/batches", headers=H, json={"sppg_id": SPPG, "school_id": name, "tanggal": TGL, "porsi": porsi})
        assert r.status_code == 201, r.text
        ids[name] = r.json()["batch_id"]
    return ids


def test_optimize_from_batches_saves_plan_and_links_batches():
    c = TestClient(create_app())
    ids = _seed(c)
    r = c.post(f"/v1/routes/{SPPG}/optimize", headers=H, json={"tanggal": TGL, "kendaraan": 2, "kapasitas": 250})
    assert r.status_code == 200, r.text
    plan = r.json()
    stops = [s for rt in plan["routes"] for s in rt["stops"]]
    assert sorted(s["id"] for s in stops) == sorted(SCHOOLS)
    assert all(s["batch_id"] == ids[s["id"]] for s in stops)
    assert all(rt["muatan"] <= 250 for rt in plan["routes"])
    assert plan["sumber"] == "batches" and plan["mode"] == "antar" and "advisory" in plan
    got = c.get(f"/v1/routes/{SPPG}/plan", headers=H, params={"tanggal": TGL, "mode": "antar"})
    assert got.status_code == 200 and got.json()["routes"] == plan["routes"]


def test_school_without_coordinates_is_reported():
    c = TestClient(create_app())
    _seed(c, skip_coord="SDN Uji 04")
    plan = c.post(f"/v1/routes/{SPPG}/optimize", headers=H,
                  json={"tanggal": TGL, "kapasitas": 1000, "simpan": False}).json()
    assert any(t["id"] == "SDN Uji 04" and t["alasan"] == "tanpa_koordinat" for t in plan["tidak_terlayani"])
    assert c.get(f"/v1/routes/{SPPG}/plan", headers=H, params={"tanggal": TGL}).status_code == 404


def test_missing_depot_is_422():
    c = TestClient(create_app())
    _seed(c, with_depot=False)
    r = c.post(f"/v1/routes/{SPPG}/optimize", headers=H, json={"tanggal": TGL, "kapasitas": 500})
    assert r.status_code == 422 and r.json()["detail"] == "depot_tanpa_koordinat"


def test_pickup_mode_uses_counted_batches_without_deadline():
    c = TestClient(create_app())
    ids = _seed(c)
    for i, bid in enumerate(ids.values()):
        for to, jumlah in (("diterima", 50), ("dihitung", None)):
            body = {"to": to, "idempotency_key": f"idem-rute-{i}-{to}"}
            if jumlah is not None:
                body["jumlah"] = jumlah
            r = c.post(f"/v1/batches/{bid}/transitions", headers={**H, "Idempotency-Key": body["idempotency_key"]}, json=body)
            assert r.status_code == 200, r.text
    plan = c.post(f"/v1/routes/{SPPG}/optimize", headers=H,
                  json={"tanggal": TGL, "mode": "jemput", "kapasitas": 400}).json()
    stops = [s for rt in plan["routes"] for s in rt["stops"]]
    assert len(stops) == 4 and all(s["batas"] is None and s["muatan"] == 50 for s in stops)


def test_explicit_stops_and_validation():
    c = TestClient(create_app())
    body = {"tanggal": TGL, "kapasitas": 300, "simpan": False, "depot": {"lat": -6.37, "lon": 106.89},
            "stops": [{"id": "A", "lat": -6.33, "lon": 106.87, "muatan": 100, "batas": "10:00"},
                      {"id": "B", "lat": -6.35, "lon": 106.86, "muatan": 100}]}
    r = c.post(f"/v1/routes/{SPPG}/optimize", headers=H, json=body)
    assert r.status_code == 200 and r.json()["sumber"] == "input"
    bad = c.post(f"/v1/routes/{SPPG}/optimize", headers=H, json={**body, "berangkat": "25:00"})
    assert bad.status_code == 422
    assert c.put("/v1/locations/gudang/X", headers=H, json={"lat": 0, "lon": 0}).status_code == 422
    assert c.post(f"/v1/routes/{SPPG}/optimize", json=body).status_code == 401
