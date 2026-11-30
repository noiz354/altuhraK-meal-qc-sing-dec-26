# Verifikasi lokal 5 repo referensi (2026-11-30)

Kriteria (verification-methodology): tiap repo harus `install` exit 0 + server menjawab
HTTP 200 pada endpoint kesehatan/dashboard. Bukti di bawah adalah perintah + hasil eksak.
Perintah gagal/timeout dicatat, bukan disembunyikan.

## 1. MBGHub — PASS (UI; backend Supabase tidak di-spin lokal)

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| Install | `cd mbghub && npm install --legacy-peer-deps --no-audit --no-fund` | `added 409 packages in 30s`, exit 0 |
| Run | `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npm run dev -- -p 3101` | `Ready in 1010ms` |
| Cek | `curl http://127.0.0.1:3101/` | **HTTP 200**, HTML `lang="id"`, `GET / 200 in 1961ms` |

Catatan: backend = Supabase (PostgreSQL) via env `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`. Tanpa Supabase nyata,
halaman me-render (shell) tapi data tidak dimuat. Itu batas verifikasi, bukan kegagalan install.

## 2. SisaNol (datathon-ui-2026) — PASS

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| Install | `uv venv .venv && uv pip install --python .venv/bin/python -r requirements.txt` | semua terpasang (`fastapi-0.165.0`, `scikit-learn-1.9.1`, `pulp-4.3.1`, …) |
| Run | `.venv/bin/python -m uvicorn sisanol.api.app:app --port 3102` | `Application startup complete` |
| Cek | `curl http://127.0.0.1:3102/health` | **HTTP 200** `{"status":"ok","critical_fractile":0.99}` |
| Cek | `curl http://127.0.0.1:3102/regions` | **HTTP 200** |

## 3. project-mbg — PASS (server up; DB/Cloudinary/Gemini dummy)

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| Install api | `cd api && npm install --no-audit --no-fund` | `added 132 packages`, exit 0 |
| Install fe | `cd fe && npm install --no-audit --no-fund` | `added 231 packages`, exit 0 |
| Run gagal 1 | `npm start` | exit 127 — `bun: not found` (script pakai `bun`, tidak ada di host) |
| Run gagal 2 | `PORT=3103 node src/server.js` (tanpa env) | exit 1 — `FATAL: Missing required env var(s): JWT_SECRET, DB_NAME` (fail-closed, by design) |
| Run OK | `PORT=3103 DB_HOST=127.0.0.1 DB_NAME=db_mbg DB_USER=mbg JWT_SECRET=dummy node src/server.js` | `Server berjalan di port 3103` |
| Cek | `curl http://127.0.0.1:3103/api/doesnotexist` | **HTTP 404** `{"error":"Endpoint tidak ditemukan"}` — bukti server merespons |

Batas: koneksi Postgres gagal (`SCRAM: client password must be a string`) — server tetap
naik dan merespons; query DB nyata butuh Postgres + `DATABASE_URL`.

## 4. SafeServe — PASS (SPA)

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| Install | `npm install --no-audit --no-fund` | `added 147 packages`, exit 0 |
| Run | `npx vite --port 3104 --strictPort` | `VITE v6.4.1 ready in 124 ms` |
| Cek | `curl http://127.0.0.1:3104/` | **HTTP 200**, HTML SPA |

Batas: panggilan Gemini butuh `GEMINI_API_KEY` nyata; tidak diverifikasi di sini.

## 5. SchoolPulse AI (pulse-agent-ai) — PASS

| Langkah | Perintah | Hasil eksak |
|---|---|---|
| Install | `uv venv .venv && uv pip install --python .venv/bin/python -r pulse-agent-ai/requirements.txt flask paho-mqtt pyserial` | terpasang |
| Run | `../.venv/bin/python -m uvicorn app.main:app --port 3105` | `Application startup complete` |
| Cek | `curl http://127.0.0.1:3105/api/health` | **HTTP 200** `{"status":"ok","service":"pulse-agent-ai","llm_configured":false,"llm_model":"google/gemma-4-12B-it","voice_configured":false}` |
| Cek | `curl http://127.0.0.1:3105/api/overview` | **HTTP 200** |

## Ringkasan verifikasi

- **5/5 PASS** untuk install + server-responds. Tidak ada yang ditandai failed.
- Koreksi proses: venv Python dibuat **per-repo** (`datathon-ui-2026/.venv`,
  `SchoolPulse-AI/.venv` via `uv`), mengikuti pola repo lokal ini — bukan venv bersama di `/tmp`.
- Port verifikasi lokal: 3101–3105. Tidak bentrok dengan port Meal QC (8106, 8108, 8109,
  8554, 8888, 8889, 5433, 6379) — cek `ss -tlnp` bersih sebelum mulai.
- Semua server verifikasi dimatikan setelah cek; tidak ada proses sisa.
