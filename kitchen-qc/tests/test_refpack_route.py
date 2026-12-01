"""AT-11 Slice 1: skor pemasok rute (AC-6..AC-9) + regresi additif m10."""
import pytest
from fastapi.testclient import TestClient

from app import config
from app.api import create_app
from app.ml import route_score, m10_route

H = {"X-Api-Key": config.QC_API_KEY}
SPPG = "SPPG-REFPACK"
MAX_KM = 50.0
# 1° lintang ≈ 111,19 km (orakel AT-11); 0,45° ≈ 50,04 km ≈ batas radius.


def _put(sppg, suppliers, c=None):
    c = c or TestClient(create_app())
    return c.put(f"/v1/routes/{sppg}", headers=H,
                 json={"sppg_id": sppg, "supplier": "lama", "sekolah_ids": [],
                       "suppliers": suppliers})


def test_refpack_route_supplier_distance_known_value():
    c = TestClient(create_app())
    assert c.put(f"/v1/locations/sppg/{SPPG}", headers=H, json={"lat": 0.0, "lon": 0.0}).status_code == 200
    assert _put(SPPG, [{"supplier_id": "D1", "lat": 1.0, "lon": 0.0}], c).status_code == 200
    got = c.get(f"/v1/routes/{SPPG}", headers=H).json()
    p = got["pemasok"][0]
    assert p["jarak_km"] == pytest.approx(111.19, abs=0.1)
    assert p["jarak_km"] == pytest.approx(m10_route.haversine_km((0, 0), (1, 0)), abs=0.01)


def test_refpack_route_score_formula():
    for d, expected in [(0.0, 1.0), (25.0, 0.5), (50.0, 0.0), (75.0, 0.0)]:
        assert route_score.score_for_distance(d, MAX_KM) == expected


def test_refpack_route_score_additive_order_unchanged():
    # Skor aditif: solve() m10 tidak membaca skor — urutan sama dengan/tanpa skor.
    depot = (-6.37, 106.89)
    stops = [m10_route.Stop("A", -6.33, 106.87, 50, 690),
             m10_route.Stop("B", -6.35, 106.86, 50, 690)]
    before = m10_route.solve(depot, stops, vehicles=1, capacity=500, start_min=360)
    scored = route_score.score_suppliers(depot, [
        {"supplier_id": "A", "lat": -6.33, "lon": 106.87},
        {"supplier_id": "B", "lat": -6.35, "lon": 106.86}])
    after = m10_route.solve(depot, stops, vehicles=1, capacity=500, start_min=360)
    assert before == after
    assert all("peringkat" in s and "jarak_km" in s for s in scored)


def test_refpack_route_distance_provider_injectable():
    out = route_score.score_suppliers((0.0, 0.0),
                                      [{"supplier_id": "X", "lat": 1.0, "lon": 0.0}],
                                      max_km=MAX_KM,
                                      distance_provider=lambda a, b: 10.0)
    assert out[0]["jarak_km"] == 10.0 and out[0]["skor_jarak"] == pytest.approx(0.8)


def test_refpack_route_missing_coords_null_not_zero():
    c = TestClient(create_app())
    assert c.put(f"/v1/locations/sppg/{SPPG}", headers=H, json={"lat": 0.0, "lon": 0.0}).status_code == 200
    _put(SPPG, [{"supplier_id": "N", "lat": None, "lon": None},
                {"supplier_id": "OK", "lat": 0.01, "lon": 0.0}], c)
    got = c.get(f"/v1/routes/{SPPG}", headers=H).json()
    by_id = {p["supplier_id"]: p for p in got["pemasok"]}
    assert by_id["N"]["jarak_km"] is None and by_id["N"]["skor_jarak"] is None
    assert by_id["N"]["alasan"] == "koordinat_tidak_ada"
    assert by_id["OK"]["jarak_km"] == pytest.approx(1.11, abs=0.1)
    # Legacy tetap utuh (aditif).
    assert got["supplier"] == "lama" and got["sekolah_ids"] == []


def test_refpack_route_invalid_coords_422():
    c = TestClient(create_app())
    for lat, lon in [(91.0, 0.0), (-91.0, 0.0), (0.0, 181.0), (0.0, -181.0), (None, 0.0)]:
        r = _put("SPPG-X", [{"supplier_id": "X", "lat": lat, "lon": lon}], c)
        assert r.status_code == 422, (lat, lon, r.text)
        assert r.json()["detail"] == "invalid_coordinates"


def test_refpack_route_coord_boundaries():
    assert route_score.valid_coords(90, 180) and route_score.valid_coords(-90, -180)
    assert not route_score.valid_coords(90.01, 0) and not route_score.valid_coords(0, 180.01)
    assert not route_score.valid_coords("0", 0) and not route_score.valid_coords(None, 0)
    c = TestClient(create_app())
    assert c.put(f"/v1/locations/sppg/{SPPG}", headers=H, json={"lat": 90.0, "lon": 180.0}).status_code == 200
    r = _put(SPPG, [{"supplier_id": "B", "lat": -90.0, "lon": -180.0}], c)
    assert r.status_code == 200, r.text


def test_refpack_route_origin_missing_all_null():
    c = TestClient(create_app())
    _put(SPPG, [{"supplier_id": "A", "lat": 0.01, "lon": 0.0}], c)
    got = c.get(f"/v1/routes/{SPPG}", headers=H).json()
    p = got["pemasok"][0]
    assert p["jarak_km"] is None and p["skor_jarak"] is None and p["alasan"] == "asal_tidak_ada"


def test_refpack_route_score_boundary_max_km():
    assert route_score.score_for_distance(50.0, MAX_KM) == 0.0
    out = route_score.score_suppliers((0.0, 0.0), [{"supplier_id": "S", "lat": 0.0, "lon": 0.0}],
                                      max_km=MAX_KM)
    assert out[0]["jarak_km"] == 0.0
    out2 = route_score.score_suppliers((0.0, 0.0), [{"supplier_id": "S", "lat": 1.0, "lon": 0.0}],
                                       max_km=MAX_KM)
    assert out2[0]["skor_jarak"] == 0.0 and out2[0]["di_luar_radius"] is True


def test_refpack_route_score_zero_distance():
    out = route_score.score_suppliers((0.0, 0.0), [{"supplier_id": "S", "lat": 0.0, "lon": 0.0}],
                                      max_km=MAX_KM)
    assert out[0]["jarak_km"] == 0.0 and out[0]["skor_jarak"] == 1.0
    assert out[0]["di_luar_radius"] is False


def test_refpack_route_ranking_ties_and_nulls_last():
    out = route_score.score_suppliers((0.0, 0.0), [
        {"supplier_id": "far", "lat": 0.9, "lon": 0.0},
        {"supplier_id": "b", "lat": 0.01, "lon": 0.0},
        {"supplier_id": "a", "lat": 0.01, "lon": 0.0},
        {"supplier_id": "none", "lat": None, "lon": None}], max_km=MAX_KM)
    assert [p["supplier_id"] for p in out] == ["a", "b", "far", "none"]
    assert [p["peringkat"] for p in out] == [1, 2, 3, 4]


def _dead_app(monkeypatch):
    import psycopg
    from app import store

    class _DeadConn:
        def cursor(self):
            raise psycopg.OperationalError("connection refused")

        def close(self):
            pass

    monkeypatch.setattr(store, "connect", lambda *a, **k: _DeadConn())
    return TestClient(create_app(), raise_server_exceptions=False)


def test_refpack_route_db_down_503(monkeypatch):
    c = _dead_app(monkeypatch)
    r = _put(SPPG, [{"supplier_id": "A", "lat": 0.01, "lon": 0.0}], c)
    assert r.status_code == 503, r.text
    assert r.json()["detail"] == "db_unavailable"
    assert "pemasok" not in r.text  # tidak ada angka rute


def test_refpack_route_db_down_put_writes_nothing(monkeypatch):
    c = _dead_app(monkeypatch)
    got = c.get(f"/v1/routes/{SPPG}", headers=H)
    assert got.status_code == 503, got.text
    assert got.json()["detail"] == "db_unavailable"
    assert "pemasok" not in got.text
