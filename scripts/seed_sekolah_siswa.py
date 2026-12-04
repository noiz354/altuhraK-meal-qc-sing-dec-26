"""Seed sekolah + siswa (pendaftaran full, pola face-attendance-system).

Jalankan: env DATABASE_URL=... .venv/bin/python scripts/seed_sekolah_siswa.py [--schools N] [--per-sekolah M] [--reset]
Idempoten default (ON CONFLICT DO NOTHING); --reset menghapus data SEED-* dulu.
Data jelas sintetis demo — tanpa nama asli anak (P4): identitas = siswa_ref
pseudonim, foto wajah TIDAK di-seed (hanya status enroll + consent dummy).
"""
import argparse
import os
import random
import string
import sys

import psycopg

DB = os.environ["DATABASE_URL"]

NAMA_SEKOLAH = [
    "SDN Mentari 01", "SDN Mentari 02", "SDN Pelita 03", "SDN Pelita 04",
    "SDN Cahaya 05", "SDN Cahaya 06", "SDN Tunas 07", "SDN Tunas 08",
    "SDN Harapan 09", "SDN Harapan 10", "SMPN Mentari 11", "SMPN Pelita 12",
]

KELAS_SD = ["1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B", "5A", "5B", "6A", "6B"]
ALERGI_KEYS = ["kacang", "susu_sapi", "telur", "gluten", "seafood", "kedelai"]
KATEGORI_PANTANGAN = ["alergi", "non-halal", "halal + vegan"]


def _ref(rng: random.Random, used: set[str]) -> str:
    while True:
        ref = "".join(rng.choice(string.ascii_uppercase + string.digits) for _ in range(5))
        if ref not in used:
            used.add(ref)
            return ref


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--schools", type=int, default=100)
    ap.add_argument("--per-sekolah", type=int, default=100)
    ap.add_argument("--reset", action="store_true",
                    help="hapus data SEED-* (siswa, pantangan, schools, sppg) dulu")
    args = ap.parse_args()
    rng = random.Random(20261202)

    conn = psycopg.connect(DB)
    conn.autocommit = True
    with conn.cursor() as cur:
        if args.reset:
            cur.execute("DELETE FROM siswa WHERE siswa_ref LIKE 'SEED%' OR school_id LIKE 'SCH-SEED%'")
            cur.execute("DELETE FROM pantangan WHERE school_id LIKE 'SCH-SEED%'")
            cur.execute("DELETE FROM schools WHERE id LIKE 'SCH-SEED%'")
            cur.execute("DELETE FROM sppg WHERE id='SPPG-SEED'")
            print("reset: data SEED-* dihapus")
        cur.execute(
            "INSERT INTO sppg(id,nama,alamat,kapasitas_per_hari,status,created_at) "
            "VALUES ('SPPG-SEED','SPPG Seed Demo','Jl. Seed 1',30000,'aktif',now()) "
            "ON CONFLICT (id) DO NOTHING"
        )
        school_ids: list[str] = []
        for i in range(args.schools):
            sid = f"SCH-SEED-{i + 1:03d}"
            nama = NAMA_SEKOLAH[i % len(NAMA_SEKOLAH)] + (f" ({i // len(NAMA_SEKOLAH) + 1})" if i >= len(NAMA_SEKOLAH) else "")
            kuota = args.per_sekolah + 20
            cur.execute(
                "INSERT INTO schools(id,nama,sppg_id,kuota_porsi_per_hari,status,created_at) "
                "VALUES (%s,%s,'SPPG-SEED',%s,'terdaftar',now()) ON CONFLICT (id) DO NOTHING",
                (sid, nama, kuota),
            )
            school_ids.append(sid)
        used: set[str] = set()
        n_siswa = n_pant = 0
        for sid in school_ids:
            for _ in range(args.per_sekolah):
                ref = _ref(rng, used)
                samaran = "Siswa-" + ref
                kelas = rng.choice(KELAS_SD)
                alergi = rng.choice(ALERGI_KEYS) if rng.random() < 0.12 else ""
                cur.execute(
                    "INSERT INTO siswa(siswa_ref,school_id,nama_samaran,kelas,alergi,"
                    "pola_makan,created_at) VALUES (%s,%s,%s,%s,%s,'halal',now()) "
                    "ON CONFLICT (siswa_ref) DO NOTHING",
                    (ref, sid, samaran, kelas, alergi),
                )
                if cur.rowcount:
                    n_siswa += 1
                if rng.random() < 0.08:
                    cur.execute(
                        "INSERT INTO pantangan(id,siswa_ref,kategori,created_at,school_id) "
                        "VALUES (%s,%s,%s,now(),%s) ON CONFLICT DO NOTHING",
                        ("SEED-" + ref, ref, rng.choice(KATEGORI_PANTANGAN), sid),
                    )
                    n_pant += cur.rowcount
            total = args.per_sekolah
            agg = {k: rng.randint(0, max(1, total // 40)) for k in rng.sample(ALERGI_KEYS, 3)}
            cur.execute(
                "INSERT INTO school_diet_targets(school_id,total_siswa,target_porsi_harian,"
                "halal_saja,jumlah_non_halal,alergi,diet_lain,vegetarian,catatan,updated_at) "
                "VALUES (%s,%s,%s,TRUE,0,%s::jsonb,'{}',%s,'seed sintetis',now()) "
                "ON CONFLICT (school_id) DO UPDATE SET total_siswa=%s,updated_at=now()",
                (sid, total, total, __import__("json").dumps(agg), total // 20, total),
            )
        cur.execute("SELECT COUNT(*) FROM schools WHERE id LIKE 'SCH-SEED%'")
        n_sch = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM siswa WHERE school_id LIKE 'SCH-SEED%'")
        n_sis = cur.fetchone()[0]
    conn.close()
    print(f"seed ok: {n_sch} sekolah, {n_sis} siswa total "
          f"({n_siswa} baru), {n_pant} pantangan baru")
    return 0


if __name__ == "__main__":
    sys.exit(main())
