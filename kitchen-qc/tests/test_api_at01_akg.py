"""AT-01 — endpoint AKG + penilaian menu-plan (AC-1/AC-2/AC-3/AC-6).

AC-1: GET /v1/nutrition/akg identik fixture (selisih 0).
AC-2: POST /v1/batches/{id}/menu-plan dengan menu+golongan -> akg_status
      per zat (aktual, AKG, selisih, capaian; status null tanpa ambang).
AC-3: golongan tidak ada -> pesan, bukan 0.
AC-6: DB down -> pesan operasional, tidak seperti data kosong.
"""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _batch(client):
    r = client.post("/v1/batches", headers=_c(client), json={
        "sppg_id": "SPPG-001", "school_id": "SCH-001",
        "tanggal": "2026-11-30", "porsi": 310})
    assert r.status_code == 201, r.text
    return r.json()["batch_id"]


def test_akg_list_matches_fixture():
    c = TestClient(create_app())
    r = c.get("/v1/nutrition/akg", headers=_c(c))
    assert r.status_code == 200, r.text
    items = r.json()["items"]
    assert len(items) == 19
    g = next(i for i in items if i["jk"] == "semua" and i["usia_min"] == 7)
    assert g["zat"]["energi"] == 1650
    assert g["zat"]["protein"] == 40


def test_menu_plan_with_akg_status():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/menu-plan", headers=_c(c), json={
        "menu": [{"kode": "AP001", "berat_g": 150}],
        "jk": "semua", "usia_min": 7, "usia_max": 9, "waktu": "siang"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert "unverified" not in str(body).lower()
    assert body["akg_source"] != "unverified"
    rows = body["akg_status"]
    energi = next(x for x in rows if x["zat"] == "energi")
    assert abs(energi["capaian_pct"] - 16.4) < 0.2
    assert energi["status"] == "kurang"
    assert body["validasi_ambang"].startswith("final")


def test_menu_missing_golongan_returns_message():
    c = TestClient(create_app())
    bid = _batch(c)
    r = c.post(f"/v1/batches/{bid}/menu-plan", headers=_c(c), json={
        "menu": [{"kode": "AP001", "berat_g": 150}],
        "jk": "L", "usia_min": 99, "usia_max": 99})
    assert r.status_code == 404, r.text
    assert r.json()["detail"] == "data tidak tersedia untuk golongan ini"


def test_db_down_operational_message(monkeypatch):
    from app import store

    class _DeadConn:
        def cursor(self):
            raise psycopg.OperationalError("connection refused")

        def close(self):
            pass

    monkeypatch.setattr(store, "connect", lambda *a, **k: _DeadConn())
    app = create_app()
    client = TestClient(app, raise_server_exceptions=False)
    r = client.get("/v1/nutrition/akg", headers={"X-Api-Key": config.QC_API_KEY})
    assert r.status_code == 503, r.text
    assert "Layanan sementara tidak tersedia, data belum bisa ditampilkan" in r.text
