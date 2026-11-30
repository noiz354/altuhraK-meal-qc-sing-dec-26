# Perintah install/build/run per repo (copy-paste, 2026-11-30)

Semua путь dari root repo ini. Python **selalu** lewat `.venv` per-repo (uv) —
jangan pakai venv bersama. Port lokal di bawah tidak bentrok dengan port Meal QC
(8106, 8108, 8109, 8554, 8888, 8889, 5433, 6379).

## 1. MBGHub (port 3101)

```bash
cd adopt/mbg-sppg-reference-pack/repos/mbghub
npm install --legacy-peer-deps --no-audit --no-fund
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key> \
npm run dev -- -p 3101
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3101/
```

## 2. SisaNol (port 3102)

```bash
cd adopt/mbg-sppg-reference-pack/repos/datathon-ui-2026
uv venv .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -m uvicorn sisanol.api.app:app --port 3102
curl -s http://127.0.0.1:3102/health
```

## 3. project-mbg (port 3103)

```bash
cd adopt/mbg-sppg-reference-pack/repos/project-mbg/api
npm install --no-audit --no-fund
# Postgres lokal (pilih satu):
#   docker compose -f ../../../../project-mbg/docker-compose.yml up -d db
# atau set DATABASE_URL ke Postgres Anda
PORT=3103 DB_HOST=127.0.0.1 DB_NAME=db_mbg DB_USER=mbg JWT_SECRET=<isi> \
  node src/server.js
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3103/api/doesnotexist
```

Catatan: script `npm start` repo ini memakai `bun` — pakai `node src/server.js`
langsung bila bun tidak ada.

## 4. SafeServe (port 3104)

```bash
cd adopt/mbg-sppg-reference-pack/repos/safeserve
npm install --no-audit --no-fund
npx vite --port 3104 --strictPort
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3104/
```

## 5. SchoolPulse AI — pulse-agent-ai (port 3105)

```bash
cd adopt/mbg-sppg-reference-pack/repos/SchoolPulse-AI/pulse-agent-ai
../.venv/bin/python -m uvicorn app.main:app --port 3105
curl -s http://127.0.0.1:3105/api/health
# venv dibuat di level repo (SchoolPulse-AI/.venv), bukan di pulse-agent-ai/:
cd .. && uv venv .venv && \
  uv pip install --python .venv/bin/python -r pulse-agent-ai/requirements.txt flask paho-mqtt pyserial
```

## Docker (overlay, tanpa ubah source)

```bash
cd adopt/mbg-sppg-reference-pack/docker/<repo>   # repo: mbghub|datathon|project-mbg|safeserve|schoolpulse
docker compose config --quiet && docker compose up -d --build
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:<port>/
```
