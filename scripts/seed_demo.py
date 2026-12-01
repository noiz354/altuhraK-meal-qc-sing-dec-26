"""Seed demo lokal: 4 sekolah x 7 hari + sinyal + waste_decisions.

Jalankan: env DATABASE_URL=... .venv/bin/python scripts/seed_demo.py
Idempoten (ON CONFLICT DO NOTHING / DO UPDATE). Data jelas sintetis demo —
jangan dipakai untuk klaim produksi (P4).
"""
import os
import sys

import psycopg

DB = os.environ["DATABASE_URL"]

SCHOOLS = [
    ("SCH-05", "SDN 05", 310),
    ("SCH-41", "SMPN 41", 280),
    ("SCH-01", "SDN 01", 340),
    ("SCH-09", "SDN 09", 310),
]

# (q1,q2,q3,q4) per hari relatif (0 = hari ini .. 6 = 6 hari lalu)
TREND = {
    "SCH-05": [(94, 81, 58, 31), (93, 80, 57, 32), (95, 82, 60, 33), (92, 79, 56, 30), (94, 81, 59, 34), (93, 80, 58, 35), (95, 83, 61, 36)],
    "SCH-41": [(91, 77, 62, 44), (90, 76, 61, 45), (92, 78, 63, 46), (91, 77, 62, 43), (90, 75, 60, 44), (92, 78, 64, 47), (91, 77, 63, 48)],
    "SCH-01": [(96, 88, 72, 52), (95, 87, 71, 51), (97, 89, 73, 53), (96, 88, 72, 52), (95, 87, 70, 50), (96, 88, 74, 54), (97, 89, 75, 55)],
    "SCH-09": [(89, 84, 67, 49), (90, 85, 68, 50), (88, 83, 66, 48), (89, 84, 67, 49), (90, 85, 69, 51), (89, 84, 68, 52), (91, 86, 70, 53)],
}

SIGNALS = [
    ("SCH-05", "guru", "3 siswa melaporkan mual setelah makan siang", "high"),
    ("SCH-05", "chef", "lauk terasa asin menurut catatan dapur", "medium"),
    ("SCH-01", "sekolah", "ompreng kurang 6 dari manifest", "medium"),
    ("SCH-41", "sopir", "jalan ke sekolah macet, kiriman telat 20 menit", "low"),
]


def main() -> None:
    conn = psycopg.connect(DB)
    conn.autocommit = True
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO sppg(id,nama,alamat,kapasitas_per_hari,status,created_at) "
            "VALUES ('SPPG-01','SPPG Demo','Jl. Demo 1',1200,'aktif',now()) ON CONFLICT (id) DO NOTHING"
        )
        for sid, nama, kuota in SCHOOLS:
            cur.execute(
                "INSERT INTO schools(id,nama,sppg_id,kuota_porsi_per_hari,status,created_at) "
                "VALUES (%s,%s,'SPPG-01',%s,'aktif',now()) ON CONFLICT (id) DO NOTHING",
                (sid, nama, kuota),
            )
        n_batch = 0
        for day_ago in range(6, -1, -1):
            for sid, nama, porsi in SCHOOLS:
                q1, q2, q3, q4 = TREND[sid][day_ago]
                total = round((q1 + q2 + q3 + q4) / 4, 2)
                bid = f"MBG-2026-12-{sid}-{day_ago}"
                dipesan = f"CURRENT_DATE - {day_ago}"
                cur.execute(
                    "INSERT INTO batches(batch_id,sppg_id,school_id,tanggal,porsi,status,"
                    "jumlah_diterima,jumlah_dibalikin,created_at,updated_at) "
                    f"VALUES (%s,'SPPG-01',%s,{dipesan},%s,'dihitung',%s,0,now(),now()) "
                    "ON CONFLICT (batch_id) DO UPDATE SET status='dihitung'",
                    (bid, sid, porsi, porsi),
                )
                cur.execute(
                    "INSERT INTO waste(batch_id,q1,q2,q3,q4,total_persen,kuadran_terisi,updated_at,sumber_data) "
                    "VALUES (%s,%s,%s,%s,%s,%s,4,now(),'nyata') "
                    "ON CONFLICT (batch_id) DO UPDATE SET q1=%s,q2=%s,q3=%s,q4=%s,"
                    "total_persen=%s,sumber_data='nyata'",
                    (bid, q1, q2, q3, q4, total, q1, q2, q3, q4, total),
                )
                n_batch += 1
        n_sig = 0
        for i, (sid, src, text, urg) in enumerate(SIGNALS):
            cur.execute(
                "SELECT batch_id FROM batches WHERE school_id=%s ORDER BY tanggal DESC LIMIT 1", (sid,)
            )
            row = cur.fetchone()
            if not row:
                continue
            cur.execute(
                "INSERT INTO signals(signal_id,batch_id,source,text,urgency,created_at) "
                "VALUES (%s,%s,%s,%s,%s,now()) ON CONFLICT (signal_id) DO NOTHING",
                (f"SEED-SIG-{i}", row[0], src, text, urg),
            )
            n_sig += 1
        # 1 keputusan contoh di batch terbaru SDN 05
        cur.execute("SELECT batch_id FROM batches WHERE school_id='SCH-05' ORDER BY tanggal DESC LIMIT 1")
        latest = cur.fetchone()
        if latest:
            cur.execute(
                "INSERT INTO waste_decisions(keputusan_id,batch_id,jenis,evidence_ref,snapshot,dicatat_oleh,waktu) "
                "VALUES ('SEED-DEC-1',%s,'revisi_menu','[\"foto Q4\",\"catatan chef\"]','{}','owner',now()) "
                "ON CONFLICT (keputusan_id) DO NOTHING",
                (latest[0],),
            )
    conn.close()
    print(f"seed ok: {n_batch} batch, {len(SCHOOLS)} sekolah, {n_sig} sinyal")


if __name__ == "__main__":
    sys.exit(main())
