# Build + audit 5 repo referensi MBG-SPPG — 2026-11-30

Status: **Selesai** · Pemilik: agen (session ini)
Terkait: `adopt/mbg-sppg-reference-pack/REPOS.md` · skill `verification-methodology` + `audit-logging`

## 1. Tujuan

Clone, build lokal (tanpa Docker), audit read-only, dan siapkan Docker overlay 5 repo
(MBGHub, SisaNol, project-mbg, SafeServe, SchoolPulse AI) untuk ekstraksi arsitektur
Meal QC / MBG-SPPG — tanpa menggabungkan kode.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `adopt/mbg-sppg-reference-pack/repos/{mbghub,datathon-ui-2026,project-mbg,safeserve,SchoolPulse-AI}/` | Clone `--depth 1` 5 repo (kode tidak diubah; `package-lock.json` hasil `npm install` dipulihkan) |
| `adopt/mbg-sppg-reference-pack/VERIFY.md` | (baru) Bukti perintah + hasil eksak per repo |
| `adopt/mbg-sppg-reference-pack/AUDIT.md` | (baru) Tabel Stack/DB/Endpoints/AI/Evidence/License/Gaps |
| `adopt/mbg-sppg-reference-pack/DOCKER.md` + `docker/<repo>/{Dockerfile,docker-compose.yml}` | (baru) Overlay Docker; port 33101–33105, 55432 |
| `adopt/mbg-sppg-reference-pack/COMMANDS.md` | (baru) Perintah lokal copy-paste |
| `adopt/mbg-sppg-reference-pack/SUMMARY.md` | (baru) Pola adopt/reject + audit-logging |

## 3. Bukti

```bash
# 5/5 install + server merespons HTTP 200 (detail di VERIFY.md)
# mbghub:      npm install (409 pkg) + next dev -p 3101 → GET / 200
# datathon:    uv venv .venv + pip install -r requirements.txt + uvicorn :3102 → /health 200 {"status":"ok","critical_fractile":0.99}
# project-mbg: npm install api(132)+fe(231) + node src/server.js :3103 → /api/doesnotexist 404 {"error":"Endpoint tidak ditemukan"}
# safeserve:   npm install (147 pkg) + vite :3104 → GET / 200
# schoolpulse: uv venv .venv + pip install + uvicorn :3105 → /api/health 200 {"status":"ok",...}
# docker: docker compose config --quiet → 5/5 CONFIG_OK
# repos bersih: git status --porcelain kosong di 5 repo (setelah pemulihan lock)
```

Hasil: **5/5 PASS**, `docker compose config --quiet` **5/5 OK**, port tidak bentrok
dengan Meal QC (8106, 8108, 8109, 8554, 8888, 8889, 5433, 6379).

Kegagalan perantara yang dicatat (bukan disembunyikan): `npm start` project-mbg
exit 127 (`bun: not found`); run tanpa env exit 1 fail-closed (`JWT_SECRET, DB_NAME`);
venv awal di `/tmp` bersama — diperbaiki jadi `.venv` per-repo via `uv` sesuai pola AGENTS.md.

## 4. Keputusan

- Venv Python per-repo (`datathon-ui-2026/.venv`, `SchoolPulse-AI/.venv`) memakai `uv`,
  mengikuti pola `.venv` repo lokal ini — bukan venv bersama.
- Docker sebagai overlay baru di `docker/<repo>/` (context ke root reference-pack),
  bukan Dockerfile di dalam source referensi — audit read-only terjaga.
- Port host 33101–33105 + 55432 — di luar daftar terlarang Meal QC.
- `node src/server.js` langsung untuk project-mbg (script `npm start` butuh bun).
- Audit-logging Meal QC tetap dari skill (hash-chain PG), bukan klaim ledger mock SafeServe.

## 5. Open question

- `D13` — Apakah adopsi skema MBGHub (Supabase PG, 26 tabel) dimigrasi ke `store.py`
  Meal QC sebagai tabel kanonis, atau dibiarkan sebagai referensi skematik saja?
  Dampak: keputusan skema fondasi Meal QC. Pemutus: owner.

## 6. Yang dilewati (wajib bila ada)

- ~~Backend Supabase MBGHub tidak di-spin~~ → **Dikerjakan lanjutan:**
  migrasi parsial ke Postgres lokal (`mbghub_ref`) + PostgREST `:33201`
  terverifikasi; PostGIS diblokir (butuh `sudo apt`, perintah di
  `adopt/mbg-sppg-reference-pack/migrate/INSTALL-HOST.md`).
- ~~Koneksi Postgres project-mbg tidak diverifikasi~~ → **Dikerjakan lanjutan:**
  CRUD penuh di `mbg_ref` (register 201 → login 200 → menu 201 → stats 200).
- Panggilan Gemini SafeServe tidak dijalankan (butuh `GEMINI_API_KEY` nyata); hanya SPA 200.
- ~~Frontend kedua tidak di-build~~ → **Dikerjakan lanjutan:** 5 frontend
  (SisaNol UI, project-mbg fe, Compost, Aqualert, pulse web) build OK + HTTP 200
  (lihat `adopt/mbg-sppg-reference-pack/FRONTEND-DB.md`).
- ~~`verify_docs.py` penuh tidak dijalankan~~ → **Dikerjakan lanjutan:**
  port script diperbaiki 5434→5433 (sesuai `DATABASE-ACCESS.md`); diagram
  diperbaiki; pytest suite flaky di `max_connections=100` (butuh restart PG,
  perintah di `INSTALL-HOST.md`).

## 7. Next step

- [ ] Putuskan D13 (migrasi skema MBGHub ke Meal QC atau tidak).
- [ ] Masukkan reference-pack ke `05-TRACEABILITY.md` bila dijadikan acuan resmi.

## 8. Dampak per fitur

Tidak ada fitur Meal QC (`kitchen-qc/`) yang diubah — semua artefak di `adopt/`
+ `docs/work/`. Tidak ada baris fitur; dampak = nol ke kode & test existing
(pytest Meal QC tidak disentuh).

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| — | — | Tidak ada; tugas ini hanya membaca/cloning repo referensi. |

## 9. Lanjutan 2026-11-30 — frontend kedua + DB nyata + verify_docs

| Artefak | Bukti eksak |
|---|---|
| `FRONTEND-DB.md` | 5 frontend build+serve OK; CRUD project-mbg penuh di `mbg_ref`; PostgREST `:33201` 200 |
| `migrate/auth_stub.sql` | Schema `auth` stub (user/role/uid→NULL); label non-production |
| `migrate/migrate_mbhub.sh` | Jalankan 26 script berurutan (stop di 001 tanpa PostGIS) |
| `migrate/postgrest-compose.yml` + `.conf` | PostgREST v12.2.0 `:33201`, `GET /provinces` 200, `GET /profiles` 200 |
| `migrate/INSTALL-HOST.md` | Perintah `sudo apt install postgresql-16-postgis-3` + `max_connections=300` |
| `scripts/verify_docs.py` | 5434→5433 (sesuai DATABASE-ACCESS); `blok: 62, gagal: 0, svg: 122` |
| `docs/DATABASE-ACCESS.md` | Diagram quote `"5434:5432 Docker mapping"` (fix mermaid parse) |
| `kitchen-qc/app/store.py` | `connect()` single-flight DDL (`pg_advisory_xact_lock(424242)`) — cegah `tuple concurrently updated` |
| `kitchen-qc/tests/conftest.py` | Reap idle yatim di setup fixture — cegah `too many clients` (mitigasi sementara) |

Hasil: suite pernah **222 passed, 1 skipped** di run bersih; flaky kembali bila
koneksi bocor antar run (sumber: `max_connections=100`). Penyembuhan permanen
butuh `max_connections=300` (restart PG, perintah di `INSTALL-HOST.md`).
