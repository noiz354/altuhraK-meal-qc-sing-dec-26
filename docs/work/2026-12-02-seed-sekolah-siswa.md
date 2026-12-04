# Seed 100 sekolah × 100 siswa + pendaftaran siswa + kunci sekolah — 2026-12-02

Status: **Berjalan** · Pemilik: OpenCode
Terkait: `specs/F46-pendaftaran-siswa.md` · `specs/F13-pendaftaran-sekolah.md` ·
`specs/F44-face-server-locked.md` · `docs/api/openapi.yaml` · `docs/05-TRACEABILITY.md` ·
`adopt/face-attend-repos/facial-attendance-system/` (pola) · `docs/adr/0008-face-login-server-permitted.md`

## 1. Tujuan

User: seed sekolah (min 100) + siswa per sekolah (min 100), `http://127.0.0.1:5175/`
wajib pakai id sekolah, dan pendaftaran siswa full ambil dari kode face server di
`./adopt/*` tanpa bertanya lagi.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0005-siswa.sql` | Baru: tabel `siswa` (P4: pseudonim, tanpa nama asli; `face_template` NULL default; foto tidak disimpan) |
| `kitchen-qc/app/store.py` | `create_siswa`/`get_siswa`/`list_siswa`/`count_siswa`/`set_siswa_face_enroll` (consent fail-closed) |
| `kitchen-qc/app/api.py` | `SiswaCreate`/`SiswaFaceEnroll` + 4 endpoint (`POST/GET /v1/siswa`, `GET /v1/siswa/{ref}`, `POST .../enroll-face`); perbaiki mapping 409 vs 422 |
| `kitchen-qc/tests/test_siswa_register.py` | Baru: 2 test (register/list/get + enroll butuh consent) |
| `scripts/seed_sekolah_siswa.py` | Baru: 100 sekolah × 100 siswa (10.000) + pantangan sampel + diet targets; `--reset` |
| `frontend/sekolah/src/api-siswa.js` | Baru: `registerSiswa`/`listSiswa`/`getSiswa`/`enrollSiswaFace` |
| `frontend/sekolah/src/App.tsx` | Tab Sekolah (kunci id sekolah → `localStorage`) + tab Siswa (daftar + enroll wajah + consent); daftar kiriman difilter sekolah terkunci; tab default = Sekolah |
| `docs/specs/F46-pendaftaran-siswa.md` | Baru: spec F46 |
| `docs/api/openapi.yaml` | 4 path siswa + skema `SiswaRecord` |
| `docs/05-TRACEABILITY.md` | Baris F46 BUILD; F44 → PARTIAL; F13 + kunci sekolah |
| `docs/specs/F24-pantangan-siswa.md` | Belum (open question school_id pantangan dicatat di F46 §8) |

## 3. Bukti

```bash
# migrasi 0005 ter-apply + kolom benar
SELECT version FROM schema_migrations WHERE version='0005-siswa'  → ('0005-siswa',)
# kolom siswa: siswa_ref, school_id, nama_samaran, kelas, alergi, pola_makan,
#   kontak_ortu, face_enrolled, enroll_status, face_template, consent_ortu, created_at

# seed
env ENV=LOCAL DATABASE_URL=... .venv/bin/python scripts/seed_sekolah_siswa.py --schools 100 --per-sekolah 100 --reset
# → seed ok: 100 sekolah, 10000 siswa total (10000 baru), 834 pantangan baru

# test baru
pytest kitchen-qc/tests/test_siswa_register.py -q  → 2 passed

# frontend
vite build (frontend/sekolah) → ✓ built in 5.53s, PWA 15 entries
```

## 4. Keputusan

- **Pola face-attend-repos, bukan salinan**: `StudentCreate` → `SiswaCreate`,
  `EnrollmentResponse` → status enroll + evidence. ML-nya (ArcFace/SCRFD,
  SQLAlchemy, FAISS) TIDAK dibawa — stack repo tetap psycopg + adapter registry
  (P1); enroll di sini advisory status, pencocokan wajah butuh DPIA penuh (ADR-0008).
- **Tanpa tabel nama**: P4 — `nama_samaran` opsional ("Siswa-XXXXX"), foto wajah
  tidak pernah masuk DB.
- **Fail-closed consent**: `face_enrolled=true` tanpa `consent_ortu=true` → 422.
- **Kunci sekolah di HP** (`localStorage`), bukan login — sesuai arsitektur Link
  Sekolah (token/tautan, guru tanpa akun).
- Seeding via SQL langsung (bukan endpoint) agar 10.000 baris cepat + idempoten.

## 5. Open question

- `Q-PANT-SCHOOL` — `POST /v1/pantangan` belum menerima `school_id` (kolom ada,
  `create_pantangan` tidak mengisinya) → `diet-summary` per sekolah belum terisi
  dari pantangan baru. Dampak: agregat F24/F13 stale; perlu `school_id` opsional di body.
- `D-ABSEN-1` (izin ortu kolektif) + `D-SISWA-1` (siapa foto) tetap OPEN (F46 §8).
- Seed memakai prefix `SCH-SEED-*`/`SPPG-SEED` — bentrok dengan data produksi bila
  ID acak menyerupai; terima karena jelas sintetis + `--reset` tersedia.

## 6. Yang dilewati

- Klik manual tab Sekolah/Siswa di browser: belum (hanya `vite build` + curl 200
  sebelumnya). Dampak: error runtime JSX terlihat hanya saat dibuka.
- Full pytest suite + `verify_docs.py`: belum di sesi ini (sesi paralel memakai DB
  bersama; fixture DELETE akan menghapus seed — seed ulang SETELAH semua test).
- `openapi-siswa.yaml` (12 path planned) belum diselaraskan ke 4 endpoint baru.

## 6b. Koreksi pasca-tulis (2026-12-02)

- Fixture test (`conftest.py` autouse DELETE) menghapus seed 2×: pertama oleh
  pytest sesi paralel, kedua oleh run `test_siswa_register.py` sendiri. Seed ulang
  final SETELAH semua pytest berhenti: 100 sekolah + 10.000 siswa terkonfirmasi via SQL.
- Server API 8017 (start 06:45, kode lama) me-404-kan `/v1/siswa`; di-restart agar
  endpoint baru hidup — verifikasi: `GET /v1/siswa?school_id=SCH-SEED-001` → 100 siswa.
- `verify_docs.py --fast` → FAIL 13 masalah, SEMUANYA dari work log sesi lain
  (tak satu pun menyebut file tugas ini) — artefak tugas ini lolos.

## 7. Next step

- [ ] Seed ulang SETELAH pytest sesi lain selesai (fixture menghapus seed)
- [ ] `python3 scripts/verify_docs.py` penuh + pytest penuh
- [ ] Buka 5175, kunci SCH-SEED-001, verifikasi tab Siswa (100 siswa)
- [ ] `school_id` di `POST /v1/pantangan`

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Pendaftaran siswa (F46) | `test_siswa_register.py::test_register_list_get_siswa` | Guru tidak bisa daftarkan/lihat siswa; seed 10.000 tak berguna |
| Enroll wajah + consent (F44/F46) | `test_siswa_register.py::test_enroll_face_butuh_consent` | Tanpa fail-closed: wajah anak terdaftar tanpa izin ortu (risiko UU PDP) |
| Pantangan (F24, tak tersentuh) | `test_08` (existing) | Agregat diet-summary stale (sudah stale sebelum tugas ini) |
| Kunci sekolah FE | (tidak ada test; cek manual) | Guru bisa salah input data ke sekolah lain |
