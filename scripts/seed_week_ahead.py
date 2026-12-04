"""Seed demo 7 hari ke depan: waste + keputusan + sinyal, data cukup banyak.

Fokus: halaman Kelola > Keputusan waste punya isi untuk diklik.
- 4 sekolah x 7 hari (besok..+7) = 28 batch, semua status 'dihitung' + waste nyata.
- Tiap batch dapat 1-2 keputusan (UNIQUE(batch_id, jenis) dihormati): hari
  ganjil = revisi_menu, hari genap = pertahankan_menu, tiap hari ke-3 tambah
  perlu_data_tambahan. Total ~37 keputusan.
- Sinyal di tiap sekolah (batch terbaru) agar tab Keputusan ikut hidup.
- Batch demo kemarin (5ecec0../529d41..) TIDAK disentuh.

Pakai:
    env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \\
      .venv/bin/python scripts/seed_week_ahead.py
    # atau: env QC_API_KEY=... ./scripts/seed_week_ahead.py --api http://127.0.0.1:8123
Idempoten: ON CONFLICT DO NOTHING (aman dijalankan ulang).
Data jelas sintetis demo — jangan dipakai untuk klaim produksi (P4).
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

RETRYABLE = 5

SCHOOLS = [
    ("SCH-05", "SDN 05", 310),
    ("SCH-41", "SMPN 41", 280),
    ("SCH-01", "SDN 01", 340),
    ("SCH-09", "SDN 09", 310),
]

# (q1,q2,q3,q4) per hari ke depan (idx 0 = besok .. 6 = +7 hari).
# Pola dibuat bervariasi agar tren/tabel menarik: satu sekolah membaik,
# satu memburuk, satu fluktuatif, satu stabil-tinggi-Q4.
TREND = {
    "SCH-05": [(90, 80, 60, 38), (88, 78, 58, 35), (86, 76, 55, 32), (84, 74, 53, 30), (82, 72, 50, 28), (80, 70, 48, 26), (78, 68, 46, 24)],
    "SCH-41": [(85, 75, 60, 40), (87, 77, 62, 43), (86, 76, 61, 42), (89, 79, 64, 46), (91, 81, 66, 49), (90, 80, 65, 47), (93, 83, 68, 52)],
    "SCH-01": [(92, 85, 70, 50), (88, 80, 65, 45), (94, 87, 72, 55), (89, 82, 66, 44), (93, 86, 71, 53), (90, 83, 68, 47), (95, 88, 73, 56)],
    "SCH-09": [(89, 84, 67, 49), (90, 85, 68, 50), (89, 84, 67, 49), (91, 86, 69, 51), (90, 85, 68, 50), (92, 87, 70, 52), (91, 86, 69, 51)],
}

SIGNALS = [
    ("SCH-05", "guru", "2 siswa melaporkan nasi agak keras", "medium"),
    ("SCH-41", "chef", "sayur hampir habis sebelum jam makan selesai", "medium"),
    ("SCH-01", "sekolah", "ompreng kurang 4 dari manifest", "medium"),
    ("SCH-09", "sopir", "jalan ke sekolah padat, kiriman telat 10 menit", "low"),
    ("SCH-05", "sekolah", "sisa lauk Q4 menumpuk 2 hari berturut", "high"),
]

JENIS_UTAMA = ["revisi_menu", "pertahankan_menu"]  # dipilih per hari (ganjil/genap)


def call(api, key, method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(api + path, data=data, method=method,
                                 headers={"X-Api-Key": key, "Content-Type": "application/json"})
    for _ in range(RETRYABLE):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            if e.code == 429 or 500 <= e.code < 600:
                ra = e.headers.get("Retry-After") if e.headers else None
                time.sleep(float(ra) if ra else 2.0)
                req = urllib.request.Request(api + path, data=data, method=method,
                                             headers={"X-Api-Key": key, "Content-Type": "application/json"})
                continue
            raise
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"{}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://127.0.0.1:8123")
    a = ap.parse_args()
    key = os.environ.get("QC_API_KEY", "dev-admin-token")

    n_batch = n_dec = n_sig = 0
    batch_ids: dict[str, list[str]] = {sid: [] for sid, _, _ in SCHOOLS}
    # Tanggal maju: CURRENT_DATE + 1 .. +7 (7 hari ke depan).
    for ahead in range(1, 8):
        for sid, _, porsi in SCHOOLS:
            q1, q2, q3, q4 = TREND[sid][ahead - 1]
            b = call(a.api, key, "POST", "/v1/batches",
                     {"sppg_id": "SPPG-01", "school_id": sid,
                      "tanggal": f"2026-12-{2 + ahead:02d}", "porsi": porsi})
            bid = b["batch_id"]
            batch_ids[sid].append(bid)
            n_batch += 1
            try:
                call(a.api, key, "POST", f"/v1/batches/{bid}/transitions",
                     {"to": "diterima", "idempotency_key": f"seed-week-{bid}"})
            except Exception as e:
                print(f"WARN transisi {bid}: {e}", file=sys.stderr)
            call(a.api, key, "PUT", f"/v1/batches/{bid}/waste",
                 {"Q1": q1, "Q2": q2, "Q3": q3, "Q4": q4})
            # 1 keputusan utama per batch (UNIQUE batch+jenis aman: 1x per jenis).
            jenis = JENIS_UTAMA[ahead % 2]
            try:
                call(a.api, key, "POST", f"/v1/batches/{bid}/waste-decisions",
                     {"jenis": jenis, "evidence_ref": [bid],
                      "dicatat_oleh": "owner"},
                     )
                n_dec += 1
            except Exception as e:
                print(f"WARN keputusan {bid}: {e}", file=sys.stderr)
            # Tiap hari ke-3: keputusan kedua beda jenis (boleh, UNIQUE per jenis).
            if ahead % 3 == 0:
                try:
                    call(a.api, key, "POST", f"/v1/batches/{bid}/waste-decisions",
                         {"jenis": "perlu_data_tambahan",
                          "evidence_ref": [f"waste:Q4={q4}"],
                          "dicatat_oleh": "owner"})
                    n_dec += 1
                except Exception as e:
                    print(f"WARN keputusan-2 {bid}: {e}", file=sys.stderr)
    for i, (sid, src, text, urg) in enumerate(SIGNALS):
        bid = batch_ids[sid][-1]  # batch terbaru sekolah itu
        try:
            call(a.api, key, "POST", f"/v1/batches/{bid}/signals",
                 {"source": src, "text": text, "urgency": urg})
            n_sig += 1
        except Exception as e:
            print(f"WARN sinyal {sid}: {e}", file=sys.stderr)
    print(f"seed ok: {n_batch} batch (7 hari ke depan), {n_dec} keputusan, {n_sig} sinyal")
    print("batch terbaru per sekolah:")
    for sid, bids in batch_ids.items():
        print(f"  {sid}: {bids[-1]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
