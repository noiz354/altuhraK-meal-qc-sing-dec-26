"""m10 optimasi rute (riset 13 §4, ADR-0014): unit test murni, tanpa DB/jaringan."""
import pytest

from app.ml.m10_route import Stop, haversine_km, hhmm_to_min, min_to_hhmm, solve

DEPOT = (-6.3700, 106.8900)  # titik contoh, bukan koordinat resmi


def _grid_stops(n=8, demand=50, deadline="11:30"):
    # sekolah tersebar di sekitar depot (≈ 1-6 km)
    pts = [(-6.3260, 106.8740), (-6.3640, 106.8820), (-6.3380, 106.8560), (-6.3510, 106.8650),
           (-6.3450, 106.8920), (-6.3900, 106.9050), (-6.4000, 106.8700), (-6.3550, 106.9200)]
    return [Stop(f"S{i:02d}", lat, lon, demand, hhmm_to_min(deadline) if deadline else None)
            for i, (lat, lon) in enumerate(pts[:n])]


def test_haversine_one_degree_latitude():
    assert haversine_km((0, 0), (1, 0)) == pytest.approx(111.19, abs=0.05)


def test_time_helpers_roundtrip():
    assert hhmm_to_min("06:05") == 365 and min_to_hhmm(365) == "06:05"
    with pytest.raises(ValueError):
        hhmm_to_min("25:00")


def test_every_stop_served_once_and_capacity_respected():
    stops = _grid_stops()
    plan = solve(DEPOT, stops, vehicles=2, capacity=200, start_min=hhmm_to_min("06:00"))
    seen = [s["id"] for r in plan["routes"] for s in r["stops"]]
    assert sorted(seen) == sorted(s.id for s in stops)
    assert all(r["muatan"] <= 200 for r in plan["routes"])
    assert plan["tidak_terlayani"] == []
    assert plan["ringkasan"]["terlambat"] == 0


def test_deterministic_for_same_input():
    a = solve(DEPOT, _grid_stops(), vehicles=2, capacity=200, start_min=360)
    b = solve(DEPOT, list(reversed(_grid_stops())), vehicles=2, capacity=200, start_min=360)
    assert a == b


def test_optimised_not_longer_than_naive_baseline():
    plan = solve(DEPOT, _grid_stops(), vehicles=3, capacity=150, start_min=360)
    s = plan["ringkasan"]
    assert s["total_jarak_km"] <= s["baseline_jarak_km"] + 1e-6
    assert s["hemat_persen"] >= 0


def test_stop_over_capacity_is_reported_not_dropped_silently():
    stops = _grid_stops(3) + [Stop("BESAR", -6.33, 106.87, 999)]
    plan = solve(DEPOT, stops, vehicles=1, capacity=300, start_min=360)
    assert {"id": "BESAR", "alasan": "melebihi_kapasitas"} in plan["tidak_terlayani"]
    assert "BESAR" not in [s["id"] for r in plan["routes"] for s in r["stops"]]


def test_late_arrival_is_flagged():
    # berangkat 11:25, tenggat 11:30: sekolah jauh pasti terlambat dan harus ditandai
    plan = solve(DEPOT, _grid_stops(4), vehicles=1, capacity=500, start_min=hhmm_to_min("11:25"))
    assert plan["ringkasan"]["terlambat"] >= 1
    assert any(s["terlambat"] for r in plan["routes"] for s in r["stops"])


def test_small_fleet_creates_second_trip_after_return():
    plan = solve(DEPOT, _grid_stops(), vehicles=1, capacity=120, start_min=360)
    trips = [r for r in plan["routes"] if r["kendaraan"] == 1]
    assert len(trips) >= 2
    assert plan["ringkasan"]["armada_kurang"] is True
    for prev, nxt in zip(trips, trips[1:]):
        assert hhmm_to_min(nxt["berangkat"]) >= hhmm_to_min(prev["kembali"])


def test_pickup_mode_without_deadline():
    plan = solve(DEPOT, _grid_stops(deadline=None), vehicles=1, capacity=1000, start_min=hhmm_to_min("13:00"))
    assert plan["ringkasan"]["terlambat"] == 0
    assert all(s["batas"] is None for r in plan["routes"] for s in r["stops"])


def test_invalid_fleet_rejected():
    with pytest.raises(ValueError):
        solve(DEPOT, _grid_stops(2), vehicles=0, capacity=100, start_min=360)
