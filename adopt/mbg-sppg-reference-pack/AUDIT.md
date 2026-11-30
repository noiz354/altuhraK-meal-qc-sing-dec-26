# Audit read-only 5 repo referensi (2026-11-30)

Audit ini hanya membaca kode; kode repo referensi tidak diubah (termasuk
`package-lock.json` yang sempat berubah oleh `npm install` di safeserve/project-mbg —
sudah dipulihkan/di-tidakkan; `git status --porcelain` kelima repo kosong setelah pemulihan,
node_modules/.venv diabaikan oleh .gitignore bawaan tiap repo). Overlay Docker ada di
`docker/` (lihat `DOCKER.md`) — file baru di luar source, bukan modifikasi source.

| Repo | Stack | Database | Endpoints | AI model | Evidence output | License | Gaps |
|---|---|---|---|---|---|---|---|
| **MBGHub** | Next.js 16, React 19, TypeScript, Recharts, Leaflet | **Supabase PostgreSQL** (`mbghub/lib/supabase/`, 26 script SQL di `mbghub/scripts/`, env `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_SECRET_KEY`) | `GET app/api/recommendations`, `POST app/api/cron` + dashboard role-pages (admin/foundation/branch/supplier/school/supervisor) | Tidak ada LLM/VLM; scoring supplier PostGIS + rekomendasi | Jejak procurement→order→delivery→konfirmasi (dimutakhirkan lewat dashboard), lemah pada confidence/evidence AI | **LGPL-3.0** | Supabase lock-in sebagian (Auth/RLS/PostGIS terikat); tanpa Dockerfile bawaan; tidak ada LLM gateway |
| **SisaNol** | Python FastAPI + React/Vite (`sisanol/sisanol-ui`), OpenCV, PuLP/scipy | **Tidak ada DB** — panel data in-memory + artifact `joblib` (`sisanol/api/app.py`) | `GET /health`, `GET /regions`, `POST /production`, `POST /plan`, `POST /scan`, `POST /reallocate` | Quantile GBM/newsvendor (Channel A/Rho), OpenCV tray scan; tanpa LLM | Tray photo, fill %, flag real-vs-synthetic, eval held-out | **MIT** | Tanpa PostgreSQL (tidak ada persistensi auditable); frontend kedua (Vite) di luar stack Meal QC (FastAPI+HTMX); korpus sintetis by default |
| **project-mbg** | API: Node/Express + React/Vite FE (monorepo bun) | **PostgreSQL** (`db_schema_pg.sql`, `docker-compose.yml` DB `postgres:16`, konektor `pg` + `mysql2` opsional) | `/api/auth/*` (register/login/forgot/reset), `/api/menus` (+`POST /analyze-menu`), `/api/reports`, `/api/schools`, `/api/admin/users`, `/api/tim-sppg`, `/api/dashboard/stats` | **Gemini 2.5 Flash** (`api/src/config/gemini.js`), file foto→nutrition | Foto makanan → kalori/karbo/protein/lemak; rantai evidence advisory | **ISC** (README + `api/package.json`; file LICENSE tidak ada) | Butuh `DATABASE_URL` + Cloudinary + Gemini key (fail-closed by design); script server pakai `bun` (tidak ada di host); frontend kedua (Vite) |
| **SafeServe** | SPA React 19 + TypeScript + Vite, Recharts, Tailwind | **Tidak ada DB** — state in-memory + pin ke IPFS via Pinata (`src/services/blockchainService.ts`, `SafeServeRegistry.sol`) | SPA (tanpa backend sendiri); panggil Gemini API dari browser + `POST api.pinata.cloud/pinning/pinJSONToIPFS` | **Gemini 3 Flash Preview** (`geminiService.ts`, `ai.models.generateContent`) | Reasoning chain + JSON terstruktur, hash “immutable” (mock), risk heatmap | **MIT** | API key terekspos di browser (by design demo); ledger hanya mock (tidak tamper-evident seperti audit-logging skill); frontend kedua; tanpa DB persisten |
| **SchoolPulse AI** | 3 sub-proyek: `pulse-agent-ai` (FastAPI + Next.js web) + `Compost-AI` (Next.js + TF/Keras) + `aqualert-ai` (Flask + MQTT/serial) | **SQLite** (`pulse-agent-ai/app/database.py` `sqlite3`, CSV seed; Compost simpan model file) | `GET /`, `/api/health`, `/api/overview`, `/api/energy`, `/api/water(+/live)`, `/api/waste(+/live)`, `/api/events`, `POST /api/agent/query`, `/api/voice/{status,speak,transcribe}`, `/api/rag/search`, `/api/event-plan` | Random Forest + Linear Regression, EfficientNet-B0, Gemma via endpoint OpenAI-compatible, TF-IDF RAG, ElevenLabs voice | Action card confidence/evidence, Grad-CAM, verifikasi manusia, voice grounded | **MIT** | **SQLite, bukan PostgreSQL** — tidak memenuhi syarat platform; 3 frontend (Next.js×2 + lain) — frontend kedua/ketiga; TF berat untuk demo; bukan MBG-specific |

## Catatan audit-logging (skill)

Ke-5 repo tidak punya audit log tamper-evident (hash-chain PostgreSQL ala skill).
SafeServe klaim “blockchain” tapi hanya mock + Pinata; MBGHub punya jejak status tapi bukan
append-only hash-chain; project-mbg/SisaNol/SchoolPulse tidak punya. Pattern yang diadopsi
ke Meal QC: tabel `audit_logs` hash-chain di PostgreSQL + verifikasi periodik
(`audit_verify()`), bukan pola dari repo-repo ini.

## Verdict adopt/reject per pola

- **Adopsi**: backbone operasional MBGHub (Supabase PG + 26 tabel + RBAC role),
  waste/AI evidence SisaNol (quantile GBM + tray scan + real-vs-synthetic),
  analisis foto Gemini project-mbg (sudah PG), reasoning terstruktur SafeServe
  (tanpa mock-ledger-nya), voice/RAG + confidence SchoolPulse (pola saja, bukan SQLite-nya).
- **Tolak**: SQLite (SchoolPulse), DB-less (SisaNol/SafeServe) sebagai penyimpanan
  utama, ledger mock (SafeServe), frontend kedua/ketiga (semua kecuali pola UI-nya),
  lock-in Supabase/Auth bila Meal QC memakai PostgreSQL sendiri (adopsi skemanya, bukan kliennya).
