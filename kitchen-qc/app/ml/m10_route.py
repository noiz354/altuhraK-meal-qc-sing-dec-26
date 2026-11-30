"""m10 — optimasi rute antar makanan & jemput ompreng (riset 13 §4, ADR-0014).

Masalah: vehicle routing dengan kapasitas + tenggat bersama (semua sekolah menerima sebelum
jam makan). Fase 2 (jemput ompreng kosong) memakai solver yang sama tanpa tenggat.

Metode (Python murni, deterministik, tanpa dependensi baru):
  1. Matriks waktu tempuh: haversine × faktor jalan ÷ kecepatan rata-rata (MVP riset §4;
     nanti bisa diganti matriks OSRM/Google Routes tanpa mengubah antarmuka).
  2. Clarke-Wright savings: gabungkan rute bila kapasitas cukup dan tidak menambah
     keterlambatan.
  3. 2-opt per rute: perpendek rute selama tidak menambah keterlambatan.
  4. Rute dibagi ke kendaraan (trip berikutnya berangkat setelah kendaraan kembali).

Ini OPTIMASI, bukan inferensi model: tidak terikat registry provider (P1). Hasilnya
advisory: usulan urutan rute, dispatcher/sopir tetap memutuskan.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

EARTH_KM = 6371.0
DEFAULT_SPEED_KMH = 25.0      # rata-rata kota padat; OPEN-QUESTION Q-RUTE1 (kalibrasi lapangan)
DEFAULT_ROAD_FACTOR = 1.3     # jarak jalan ≈ 1.3 × garis lurus (riset 13 §4, MVP)
DEFAULT_SERVICE_MIN = 10      # bongkar/muat per sekolah; OPEN-QUESTION Q-RUTE1

METHOD = "clarke-wright+2opt"


@dataclass(frozen=True)
class Stop:
    id: str
    lat: float
    lon: float
    demand: int                      # porsi (antar) atau ompreng (jemput)
    deadline_min: int | None = None  # menit sejak 00:00; None = tanpa tenggat
    service_min: int = DEFAULT_SERVICE_MIN


@dataclass
class _Route:
    stops: list[int] = field(default_factory=list)   # indeks ke daftar stop (1..n), depot = 0


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * EARTH_KM * math.asin(min(1.0, math.sqrt(h)))


def hhmm_to_min(s: str) -> int:
    h, m = s.strip().split(":")
    hh, mm = int(h), int(m)
    if not (0 <= hh < 24 and 0 <= mm < 60):
        raise ValueError(f"jam tidak valid: {s!r}")
    return hh * 60 + mm


def min_to_hhmm(m: float) -> str:
    m = int(round(m))
    return f"{(m // 60) % 24:02d}:{m % 60:02d}"


class _Matrix:
    """Jarak (km jalan) dan waktu (menit) antar titik; indeks 0 = depot."""

    def __init__(self, points: list[tuple[float, float]], speed_kmh: float, road_factor: float):
        n = len(points)
        self.km = [[0.0] * n for _ in range(n)]
        self.minutes = [[0.0] * n for _ in range(n)]
        for i in range(n):
            for j in range(i + 1, n):
                km = haversine_km(points[i], points[j]) * road_factor
                t = km / speed_kmh * 60.0
                self.km[i][j] = self.km[j][i] = km
                self.minutes[i][j] = self.minutes[j][i] = t


def _simulate(seq: list[int], stops: list[Stop], mx: _Matrix, start_min: float):
    """Jalankan satu trip depot→seq→depot. Kembalikan (detail per stop, waktu kembali, km, jumlah terlambat, menit terlambat)."""
    t = start_min
    prev = 0
    km = 0.0
    late_n = 0
    late_min = 0.0
    out = []
    for idx in seq:
        s = stops[idx - 1]
        t += mx.minutes[prev][idx]
        km += mx.km[prev][idx]
        arrive = t
        late = s.deadline_min is not None and arrive > s.deadline_min + 1e-9
        if late:
            late_n += 1
            late_min += arrive - s.deadline_min
        out.append((idx, arrive, mx.km[prev][idx], late))
        t += s.service_min
        prev = idx
    t += mx.minutes[prev][0]
    km += mx.km[prev][0]
    return out, t, km, late_n, late_min


def _cost(seq, stops, mx, start_min):
    _, end, km, late_n, late_min = _simulate(seq, stops, mx, start_min)
    return late_n, late_min, end - start_min, km


def _two_opt(seq: list[int], stops: list[Stop], mx: _Matrix, start_min: float) -> list[int]:
    best = list(seq)
    best_cost = _cost(best, stops, mx, start_min)
    improved = True
    while improved:
        improved = False
        for i in range(len(best) - 1):
            for j in range(i + 1, len(best)):
                cand = best[:i] + best[i:j + 1][::-1] + best[j + 1:]
                c = _cost(cand, stops, mx, start_min)
                # terima bila keterlambatan tidak bertambah dan waktu tempuh lebih singkat
                if (c[0], c[1]) <= (best_cost[0], best_cost[1]) and c[2] < best_cost[2] - 1e-9:
                    best, best_cost, improved = cand, c, True
    return best


def solve(depot: tuple[float, float], stops: list[Stop], *, vehicles: int, capacity: int,
          start_min: int, speed_kmh: float = DEFAULT_SPEED_KMH,
          road_factor: float = DEFAULT_ROAD_FACTOR) -> dict:
    """Usulan rute. Deterministik untuk masukan yang sama."""
    if vehicles < 1 or capacity < 1:
        raise ValueError("kendaraan dan kapasitas minimal 1")
    if speed_kmh <= 0 or road_factor < 1:
        raise ValueError("kecepatan > 0 dan faktor jalan >= 1")

    unserved = []
    usable: list[Stop] = []
    seen = set()
    for s in sorted(stops, key=lambda x: x.id):
        if s.id in seen:
            unserved.append({"id": s.id, "alasan": "duplikat"})
            continue
        seen.add(s.id)
        if s.demand < 0:
            unserved.append({"id": s.id, "alasan": "muatan_negatif"})
        elif s.demand > capacity:
            unserved.append({"id": s.id, "alasan": "melebihi_kapasitas"})
        else:
            usable.append(s)

    mx = _Matrix([depot] + [(s.lat, s.lon) for s in usable], speed_kmh, road_factor)
    n = len(usable)

    # --- Clarke-Wright savings (paralel) ---
    routes: dict[int, _Route] = {i: _Route([i]) for i in range(1, n + 1)}
    owner = {i: i for i in range(1, n + 1)}
    load = {i: usable[i - 1].demand for i in range(1, n + 1)}
    savings = []
    for i in range(1, n + 1):
        for j in range(i + 1, n + 1):
            s = mx.minutes[0][i] + mx.minutes[0][j] - mx.minutes[i][j]
            savings.append((-s, i, j))
    savings.sort()  # terbesar dulu; seri dipecah indeks → deterministik
    for neg, i, j in savings:
        if -neg <= 0:
            break
        ri, rj = owner[i], owner[j]
        if ri == rj or load[ri] + load[rj] > capacity:
            continue
        a, b = routes[ri].stops, routes[rj].stops
        cands = []
        if a[-1] == i and b[0] == j:
            cands.append(a + b)
        if b[-1] == j and a[0] == i:
            cands.append(b + a)
        if a[0] == i and b[0] == j:
            cands.append(a[::-1] + b)
        if a[-1] == i and b[-1] == j:
            cands.append(a + b[::-1])
        if not cands:
            continue
        base_late = _cost(a, usable, mx, start_min)[0] + _cost(b, usable, mx, start_min)[0]
        merged = min(cands, key=lambda c: _cost(c, usable, mx, start_min))
        if _cost(merged, usable, mx, start_min)[0] > base_late:
            continue  # penggabungan menambah sekolah yang terlambat
        routes[ri] = _Route(merged)
        load[ri] += load[rj]
        del routes[rj], load[rj]
        for k in merged:
            owner[k] = ri

    # --- 2-opt + urutkan trip: tenggat paling awal dulu ---
    seqs = [_two_opt(r.stops, usable, mx, start_min) for r in routes.values()]

    def earliest_deadline(seq):
        d = [usable[k - 1].deadline_min for k in seq if usable[k - 1].deadline_min is not None]
        return (min(d) if d else 10 ** 6, seq[0])
    seqs.sort(key=earliest_deadline)

    # --- bagi ke kendaraan: trip berikut berangkat saat kendaraan kembali ---
    free_at = [float(start_min)] * vehicles
    trips_of = [0] * vehicles
    out_routes = []
    total_km = 0.0
    total_late = 0
    for seq in seqs:
        v = min(range(vehicles), key=lambda k: (free_at[k], k))
        depart = free_at[v]
        detail, back, km, late_n, _ = _simulate(seq, usable, mx, depart)
        trips_of[v] += 1
        free_at[v] = back
        total_km += km
        total_late += late_n
        carried = sum(usable[k - 1].demand for k in seq)
        out_routes.append({
            "kendaraan": v + 1,
            "trip": trips_of[v],
            "berangkat": min_to_hhmm(depart),
            "kembali": min_to_hhmm(back),
            "jarak_km": round(km, 2),
            "muatan": carried,
            "stops": [{
                "urutan": n_i + 1,
                "id": usable[idx - 1].id,
                "tiba": min_to_hhmm(arrive),
                "batas": min_to_hhmm(usable[idx - 1].deadline_min) if usable[idx - 1].deadline_min is not None else None,
                "terlambat": late,
                "muatan": usable[idx - 1].demand,
                "jarak_dari_sebelumnya_km": round(leg_km, 2),
            } for n_i, (idx, arrive, leg_km, late) in enumerate(detail)],
        })
    out_routes.sort(key=lambda r: (r["kendaraan"], r["trip"]))

    baseline = _baseline_km(usable, mx, capacity)
    return {
        "metode": METHOD,
        "routes": out_routes,
        "tidak_terlayani": unserved,
        "ringkasan": {
            "jumlah_sekolah": n,
            "kendaraan_dipakai": sum(1 for t in trips_of if t),
            "jumlah_trip": len(out_routes),
            "armada_kurang": len(out_routes) > vehicles,
            "total_jarak_km": round(total_km, 2),
            "terlambat": total_late,
            "baseline_jarak_km": round(baseline, 2),
            "hemat_persen": round((1 - total_km / baseline) * 100, 1) if baseline > 0 else 0.0,
        },
        "asumsi": {
            "kecepatan_kmh": speed_kmh,
            "faktor_jalan": road_factor,
            "layanan_menit": DEFAULT_SERVICE_MIN,
            "jarak": "garis lurus x faktor jalan (bukan peta jalan)",
        },
    }


def _baseline_km(stops: list[Stop], mx: _Matrix, capacity: int) -> float:
    """Pembanding: kunjungi sekolah urut id, potong trip saat kapasitas penuh (tanpa optimasi)."""
    km = 0.0
    prev, used = 0, 0
    for idx in range(1, len(stops) + 1):
        d = stops[idx - 1].demand
        if used + d > capacity and prev != 0:
            km += mx.km[prev][0]
            prev, used = 0, 0
        km += mx.km[prev][idx]
        prev, used = idx, used + d
    if prev != 0:
        km += mx.km[prev][0]
    return km
