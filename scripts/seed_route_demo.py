"""Isi koordinat contoh untuk demo optimasi rute (riset 13 §4, ADR-0014).

Koordinat di bawah adalah PERKIRAAN untuk demo (sekitar Cibubur/Ciracas, Jakarta Timur),
bukan titik resmi sekolah. Ganti dengan koordinat lapangan sebelum dipakai sungguhan.

Pakai:
    python scripts/seed_route_demo.py                      # API di http://127.0.0.1:8000
    python scripts/seed_route_demo.py --api http://127.0.0.1:8022 --optimize --tanggal 2026-12-01
Kunci API dibaca dari env QC_API_KEY (default dev: dev-admin-token).
"""
import argparse
import json
import os
import urllib.request

DEPOT = ("SPPG-CIBUBUR-01", -6.3700, 106.8900)
SCHOOLS = {  # id sama dengan batches.school_id
    "SDN Ciracas 07": (-6.3260, 106.8740, "11:30"),
    "SDN Cibubur 03": (-6.3640, 106.8820, "11:00"),
    "SDN Kalisari 01": (-6.3380, 106.8560, "11:30"),
    "MI Al-Hikmah": (-6.3510, 106.8650, "11:15"),
    "SMPN 147 Jakarta": (-6.3450, 106.8920, "12:00"),
}


def call(api, key, method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(api + path, data=data, method=method,
                                 headers={"X-Api-Key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://127.0.0.1:8000")
    ap.add_argument("--optimize", action="store_true", help="sekalian hitung rute antar untuk --tanggal")
    ap.add_argument("--tanggal")
    ap.add_argument("--kendaraan", type=int, default=2)
    ap.add_argument("--kapasitas", type=int, default=300)
    a = ap.parse_args()
    key = os.environ.get("QC_API_KEY", "dev-admin-token")
    q = urllib.request.quote
    sppg, lat, lon = DEPOT
    call(a.api, key, "PUT", f"/v1/locations/sppg/{q(sppg)}", {"lat": lat, "lon": lon})
    for name, (lat, lon, jam) in SCHOOLS.items():
        call(a.api, key, "PUT", f"/v1/locations/school/{q(name)}", {"lat": lat, "lon": lon, "jam_makan": jam})
    print(f"koordinat contoh: 1 dapur + {len(SCHOOLS)} sekolah")
    if a.optimize:
        if not a.tanggal:
            ap.error("--optimize butuh --tanggal")
        plan = call(a.api, key, "POST", f"/v1/routes/{q(sppg)}/optimize",
                    {"tanggal": a.tanggal, "kendaraan": a.kendaraan, "kapasitas": a.kapasitas})
        print(json.dumps(plan["ringkasan"], ensure_ascii=False))
        for t in plan["tidak_terlayani"]:
            print("tidak terlayani:", t)


if __name__ == "__main__":
    main()
