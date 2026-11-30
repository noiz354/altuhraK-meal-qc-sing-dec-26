# Frontend kedua + koneksi DB nyata (2026-11-30)

Yang kemarin ditunda, sekarang dikerjakan: build + serve 5 frontend kedua,
CRUD project-mbg di Postgres nyata, dan migrasi schema MBGHub ke Postgres lokal
+ PostgREST. Bukti eksak di bawah.

## 1. Frontend kedua (build + HTTP 200)

| Frontend | Build | Serve | HTTP |
|---|---|---|---|
| `datathon-ui-2026/sisanol/sisanol-ui` (Vite) | `npm run build` → `dist/assets/index-*.js 268 kB` OK | `vite preview :3106` | **200** |
| `project-mbg/fe` (Vite) | `npm run build` → `index-*.js 268 kB` OK | `vite preview :3107` | **200** (`lang="id" data-theme="mbgTheme"`) |
| `Compost-AI/web` (Next.js) | `npm run build` → route `/api/predict`, `/api/servo-command`, `/api/trigger`, First Load 87.3 kB OK | `next start :3111` | **200** |
| `aqualert-ai/aqualert-frontend` (Next.js) | `npm run build` → `/api/ingest`, `/api/latest` OK | `next start :3112` | **200** |
| `pulse-agent-ai/web` (Next.js) | `npm run build` → `/energy /events /food /water` OK | `next start :3113` | **200** |

Kontrak API UI→server (sumber eksak):

- SisaNol UI: `const API_BASE="http://localhost:8000"` di `src/App.jsx:1070`;
  memanggil `POST /production`, `POST /scan` (kontrak: FastAPI `/health /regions /production /plan /scan /reallocate`).
- project-mbg FE: `VITE_API_URL || '/api'` (`src/services/api.ts:4`) →
  Express `/api/*` (auth, menus, reports, schools, tim-sppg, `/stats`).
- Compost: `NEXT_PUBLIC_PULSE_API_BASE` opsional; route API lokal sendiri
  (`/api/predict /api/servo-command /api/trigger /api/feedback`).
- Aqualert: `NEXT_PUBLIC_ALERT_THRESHOLD/WARN_THRESHOLD`; route lokal
  (`/api/ingest /api/latest`).

Verdict: frontend kedua **bukan hambatan build/run** untuk Meal QC — kontraknya
sederhana dan sudah terverifikasi HTTP 200. Menolaknya tetap benar (P1 / frontend
kedua), tapi bukan karena tidak bisa dibangun.

## 2. Koneksi DB nyata — project-mbg (PostgreSQL host 5433)

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| DB target | `psql ... -d mbg_ref -c "SELECT version()"` (DB baru `mbg_ref` dibuat terpisah dari `mealqc`) | PostgreSQL 16.15 |
| Schema | `psql -f db_schema_pg.sql` ke `mbg_ref` | 5 tabel: `users schools menus reports tim_sppg` |
| Register | `POST /api/register {username:ref_user2,password:rahasia123,school_name:"SDN Test"}` | **201** `{"message":"Registrasi berhasil, silakan login"}` |
| Login | `POST /api/login` | **200** token JWT `eyJ...` |
| Authz | `POST /api/menus` sebagai `user` | **403** `{"error":"Akses ditolak..."}` |
| Role naik | `UPDATE users SET role='petugas gizi' WHERE username='ref_user2'` | UPDATE 1 |
| Buat menu | `POST /api/menus {nama_menu:"Nasi Uduk Ref",kalori:450,protein:12}` | **201** `{"message":"Data Gizi berhasil disimpan","id":1}` |
| List | `GET /api/menus` | **200** row `id:1 kalori:450 protein:12` |
| Agregat | `GET /api/stats` | **200** `{"totalMenus":1,"avgKalori":450,"avgProtein":12,...}` |

Catatan path: `dashboardRoutes` di-mount di `/api`, jadi endpoint benar
`/api/stats`, bukan `/api/dashboard/stats` (label FE berbeda — bukan bug).

## 3. Migrasi schema MBGHub ke Postgres lokal + PostgREST

Sudah jalan sebagian; PostGIS diblokir karena belum terpasang di host.

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| `pg_trgm` | `CREATE EXTENSION IF NOT EXISTS pg_trgm` di `mbghub_ref` | OK (terpasang) |
| `auth` stub | `psql -f migrate/auth_stub.sql` (schema `auth`, tabel `auth.users`, role `anon/authenticated/service_role`, `auth.uid()`→NULL) | OK |
| `001` PostGIS | `psql -f scripts/001_enable_extensions.sql` | **GAGAL** `extension "postgis" is not available` — butuh install (perintah di `migrate/INSTALL-HOST.md`) |
| `002` provinces | jalan setelah `profiles` dibuat | tabel `provinces` OK (error urutan: `relation "public.profiles" does not exist` — bug urutan file asli, didokumentasikan) |
| `006` profiles | `psql -f scripts/006_create_profiles.sql` (dengan stub `auth`) | **OK** tabel `profiles` + 4 policy + trigger `on_auth_user_created` |
| Trigger auto-profile | `INSERT INTO auth.users (email,full_name,raw_user_meta_data) VALUES ('ref@local.test','Ref User','{"role":"supplier"}')` | `public.profiles` terisi 1 row `role=supplier` |
| PostgREST | `docker compose -f migrate/postgrest-compose.yml up -d` (image `postgrest/postgrest:v12.2.0`, port **33201**) | `Starting PostgREST 12.2.0... Listening on port 3000... Successfully connected to PostgreSQL 16.15` |
| API | `GET /provinces` (anon + GRANT SELECT) | **200** `[]` |
| API | `GET /profiles` | **200** row `ref@local.test` |

Batas adopsi (bukan kegagalan): schema MBGHub butuh Supabase penuh
(PostGIS + `pg_trgm` + schema `auth` + RLS). Tanpa PostGIS, 7 kolom
`GEOGRAPHY` dan tabel turunan gagal — ini justru bukti kekuatan argumen
"adopsi skema, bukan klien Supabase" di `SUMMARY.md`.

## 4. Yang butuh dari Anda (install di host)

Lihat `migrate/INSTALL-HOST.md` — dua perintah `sudo`:

1. `sudo apt install -y postgresql-16-postgis-3` (aktifkan PostGIS).
2. Naikkan `max_connections` ke 300 + `systemctl restart postgresql`
   (fix flaky `too many clients` di full pytest suite).

## 5. `verify_docs.py` penuh

- Bug script diperbaiki: `verify_docs.py:160` tadinya memakai port Docker
  **5434**; host native pakai **5433** (sesuai `DATABASE-ACCESS.md` §1).
  Diagram rusak diperbaiki: `DOCKER -->|5434:5432 (Docker mapping)|` →
  `"5434:5432 Docker mapping"` (mermaid parse error; kini `blok: 62, gagal: 0, svg: 122`).
- `pytest` suite Meal QC masih flaky di `max_connections=100`
  (`too many clients` / `tuple concurrently updated`) karena `create_app()`
  membuka koneksi per test; mitigasi sementara di `conftest.py`
  (reap idle + single-flight DDL di `store.connect`). Penyembuhan permanen
  butuh `max_connections=300` (perintah di atas).
