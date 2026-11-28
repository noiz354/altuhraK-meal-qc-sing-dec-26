# Dump Database Meal QC

Dump Postgres `mealqc` dari container `mealqc-postgres` (pgvector/pgvector:pg17).

## Isi file dalam ZIP ini

| File | Perintah | Format |
|---|---|---|
| `combinedDump.dmp` | `pg_dump -U mealqc -d mealqc --format=custom` | PostgreSQL custom (binary, pg_restore) |
| `schema.sql` | `pg_dump -U mealqc -d mealqc --schema-only` | SQL teks (skema saja) |

### Tentang isi data

- `combinedDump.dmp` (28 KB, binary) — skema + data (tabel `batches`, `waste`, `audit_logs`, `jobs`, `outbox`, dll) pada saat dump.
- `schema.sql` (16 KB) — hanya DDL (`CREATE TABLE`, index, extension `vector`), tanpa data baris.

### Cara restore

```bash
# 1) Pulihkan binary ke DB kosong
docker exec -i mealqc-postgres pg_restore -U mealqc -d mealqc < combinedDump.dmp

# 2) Atau jalankan skema teks ke DB kosong
docker exec -i mealqc-postgres psql -U mealqc -d mealqc < schema.sql

# Cek
docker exec mealqc-postgres psql -U mealqc -d mealqc -c "\dt" | head -20
```

### Info database asal

- Container: `mealqc-postgres`, image `pgvector/pgvector:pg17`, port host **5434** → kontainer **5432**.
- `DATABASE_URL` host: `postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc`.
- `vector 0.8.7` terpasang (`CREATE EXTENSION vector` di `db-init.sql` saat volume pertama).

Arsip dibuat 2026-11-28.

---

# Meal QC / MBG-SPPG

Platform QC makanan sekolah untuk AI Builder Cup '26. Hero flow: **Kitchen Owner** menilai sisa ompreng Q1–Q4 + sinyal lapangan → memutuskan revisi menu, pengalihan sisa, atau tindak lanjut insiden.

## Kondisi hari ini (terverifikasi 2026-11-27)

| Hal | Nilai |
|---|---|
| Test | **98 lulus** (`.venv/bin/python -m pytest kitchen-qc/tests -q`) |
| Endpoint | 2: `POST /v1/qc/photos` (F01), `POST /v1/kitchen-logs/voice` (F03) |
| Kode | `kitchen-qc/app/` ≈ 1.040 baris |
| Kontrak API | `docs/api/openapi.yaml` — 18 path, 22 operation, 19 schema |
| UI | prototipe statis `docs/inspiration/`; desain kanonik `docs/design-system/` |
| Deploy | **belum ada** Dockerfile, belum ada URL demo |
| Status fitur | 1 BUILD · 6 PARTIAL · 4 SPEC_ONLY (`docs/05-TRACEABILITY.md`) |

## Mulai cepat

```bash
# 1. Dependensi Python (venv sudah ada di .venv)
uv pip install --python .venv/bin/python -r kitchen-qc/requirements.txt

# 2. Secret — salin lalu isi
cp .env.example .env        # .env TIDAK di-commit

# 3. Test
.venv/bin/python -m pytest kitchen-qc/tests -q

# 4. Server dev
cd kitchen-qc && ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8000

# 5. Verifikasi menyeluruh (dokumen + link + spec + work log + pytest + mermaid)
python3 scripts/verify_docs.py
```

Endpoint butuh header `X-Api-Key` (dev: `dev-admin-token`).

## Docker

```bash
docker build -t meal-qc .
docker run --rm -p 8000:8000 --env-file .env \
  -e CORS_ORIGINS=http://localhost:8033 meal-qc
```

Image 314 MB, berjalan sebagai non-root. HEALTHCHECK memakai `/openapi.json`
(`/v1/health` masih `planned`). `CORS_ORIGINS` hanya perlu bila prototipe
`docs/inspiration/` dilayani dari origin lain.

## Prototipe tersambung ke API

`docs/inspiration/` adalah prototipe statis tanpa build. Klik baris status di layar
"Unggah bukti" untuk mengisi **Base URL** dan **API key** (disimpan di `localStorage`,
tidak pernah masuk repo). Tanpa API key, prototipe memakai data simulasi dan menandainya
"Mode simulasi".

```bash
# layani prototipe
cd docs/inspiration && python3 -m http.server 8033
```

Alur nyata: pilih foto → pratinjau asli → "Kirim bukti" → `POST /v1/qc/photos` →
verdict, confidence, model, prompt_version, evidence, plus kalimat advisory.

## Peta repo

```
kitchen-qc/app/            api.py, config.py, ai_contract.py, security.py, store.py
kitchen-qc/app/adapters/   llm_vision.py, llm_stt.py, llm_chat.py, llm_embed.py, llm_tts.py
kitchen-qc/app/ml/         m1..m8 (precheck, rag, triage, menu, forecast, risk, coldchain, eval)
kitchen-qc/tests/          98 test
docs/00..06-*.md           SDD: konstitusi, produk, domain, arsitektur, UX, traceability, proses
docs/api/                  openapi.yaml (kontrak) + bruno/ (22 request, dibuat generator)
docs/specs/                F01–F11 + SEQUENCES
docs/adr/                  ADR-0010..0006 (keputusan yang mengikat)
docs/design-system/        token, layar, mockup
docs/research/             riset + pengukuran + prompt
docs/work/                 work log per tugas
docs/inspiration/          prototipe statis
scripts/                   generator, hook kontrak, hook git, verifikasi dokumen
```

## Aturan yang mengikat

Baca `AGENTS.md` §3 (batasan keras) sebelum menulis kode:

- **P1** — semua inferensi lewat provider terdaftar di registry (`/v1/providers`); gateway kompatibel-OpenAI / Google, secret hanya nama env. Tidak ada model lokal dan tidak ada vendor lock-in.
- **P2** — secret hanya dari env; `KC_ENV=production` gagal-closed bila secret kosong.
- **P3** — webhook wajib HMAC + anti-replay 300 dtk.
- **P4** — output AI advisory; tanpa `evidence` → `needs_review`. Tanpa nama/wajah siswa.
- **Jangan tambah framework** tanpa diminta — 98 test bergantung pada FastAPI murni.

## Alat bantu

| Alat | Perintah | Fungsi |
|---|---|---|
| Kontrak API | `python3 scripts/check_api_contract.py` | spec + drift kode + koleksi Bruno |
| Bruno | `npx bru run docs/api/bruno/meal-qc --env local` | 22 request, pre/post hook per request |
| Regenerate Bruno | `python3 scripts/gen_bruno.py` | OpenAPI → `.bru` (jangan edit manual) |
| Verifikasi dokumen | `python3 scripts/verify_docs.py` | penuh; `--fast` melewati pytest/mermaid |
| Render diagram | `./render-diagrams.sh` | mermaid → `docs/diagrams/` (di-ignore) |
| Git hook | `bash scripts/install_hooks.sh` | pre-commit **warning saja** |

## Yang tidak ada di repo ini

Sengaja tidak di-commit (lihat `.gitignore`), bisa dibuat ulang:

| Hal | Ukuran | Cara dapatkan |
|---|---|---|
| `.venv/` | 339 MB | `uv venv .venv && uv pip install ...` |
| `node_modules/` | 944 MB | `npm install` |
| `assets/` | 753 MB | media demo, tidak untuk repo |
| `docs/archive/raw/extracted/media` | 120 MB | ekstraksi ulang dari `docs/archive/raw/*.zip` |
| `docs/diagrams/` | 24 MB | `./render-diagrams.sh` |
| `.agents/skills/` | 8,6 MB | `npx skills install` (pin di `skills-lock.json`) |
