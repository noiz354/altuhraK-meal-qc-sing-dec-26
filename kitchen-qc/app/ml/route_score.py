"""Skor pemasok rute (AT-11 Slice 1, F14) — murni, tanpa DB/jaringan.

skor_jarak = max(0, 1 - jarak_km / SUPPLIER_MAX_KM). Satu rumus (AT-11).
Pola: MBGHub supplier scoring (PostGIS-aware) ditulis ulang sebagai
haversine + rumus linear; jarak default = haversine (m10_route), provider
jarak boleh disuntik (mis. PostGIS bila ekstensi ada). Skor aditif:
tidak mengubah urutan/kelayakan solve() m10.
"""
from __future__ import annotations

import math
from typing import Callable

from app.ml.m10_route import haversine_km

DistanceProvider = Callable[[tuple[float, float], tuple[float, float]], float]


def valid_coords(lat, lon) -> bool:
    """True bila keduanya angka dan lat -90..90, lon -180..180 (batas termasuk)."""
    if isinstance(lat, bool) or isinstance(lon, bool):
        return False
    if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)):
        return False
    if math.isnan(float(lat)) or math.isnan(float(lon)):
        return False
    return -90 <= float(lat) <= 90 and -180 <= float(lon) <= 180


def score_for_distance(jarak_km: float | None, max_km: float) -> float | None:
    """Skor dari jarak; None bila jarak None. jarak=0 -> 1.0; >= maks -> 0.0."""
    if jarak_km is None:
        return None
    return max(0.0, 1.0 - float(jarak_km) / float(max_km))


def score_suppliers(origin, suppliers, max_km: float = 50.0,
                    distance_provider: DistanceProvider | None = None) -> list[dict]:
    """Beri nilai daftar supplier [{supplier_id, lat?, lon?}].

    origin: (lat, lon) atau None. Hasil per pemasok memuat supplier_id,
    jarak_km, skor_jarak, di_luar_radius, peringkat, dan bila tak lengkap
    alasan ("koordinat_tidak_ada" / "asal_tidak_ada"). null != 0 (AT-11).
    Urutan: skor menurun, null terakhir, seri diurut supplier_id menaik.
    Pemasok tanpa koordinat tidak dibuang — dicatat sebagai null (AC-7).
    """
    fn = distance_provider or haversine_km
    origin_ok = origin is not None and valid_coords(origin[0], origin[1])
    out: list[dict] = []
    for s in suppliers or []:
        sid = s.get("supplier_id")
        item = {"supplier_id": sid, "jarak_km": None, "skor_jarak": None,
                "di_luar_radius": False, "peringkat": None}
        if not origin_ok:
            item["alasan"] = "asal_tidak_ada"
        elif s.get("lat") is None or s.get("lon") is None:
            item["alasan"] = "koordinat_tidak_ada"
        else:
            d = float(fn((float(origin[0]), float(origin[1])),
                         (float(s["lat"]), float(s["lon"]))))
            item["jarak_km"] = d
            item["skor_jarak"] = score_for_distance(d, max_km)
            item["di_luar_radius"] = d > float(max_km)
        out.append(item)

    def _key(it):
        sk = it.get("skor_jarak")
        return (sk is None, -(sk if sk is not None else 0.0), str(it.get("supplier_id")))

    ordered = sorted(out, key=_key)
    for i, it in enumerate(ordered, start=1):
        it["peringkat"] = i
    return ordered
