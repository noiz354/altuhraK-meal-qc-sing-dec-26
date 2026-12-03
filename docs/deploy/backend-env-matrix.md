# MATRIX ENV BACKEND — Meal QC (Google Cloud)
# Sumber: kitchen-qc/app/config.py (semua os.environ.get) + .venv python
# Diisi/manual: kolom ROSI = dari terraform.tfvars / Secret Manager / default kode (lihat kolom STATUS)
# Format yang Anda berikan: `KEY=VALUE` per baris di blok terpisah. Di sinilah kolom nilai PAKET
# yang siap untuk terraform.tfvars / Secret Manager (bukan .env repo — repo pakai .env.example terpisah)
# digenerate: 2026-12-02 · 152 env var

| # | Variable | Nilai (isi) | Default kode | STATUS | Sumber |
|---|---|---|---|---|---|
| | **A. Koneksi & env utama** | | | | |
| 1 | `ENV` |  | `LOCAL` | terraform (langsung) | config.py |
| 2 | `KC_ENV` |  | `dev` | terraform (langsung) | config.py |
| 3 | `DATABASE_URL` |  | `` | ISI MANUAL (wajib / aktif) | config.py |
| 4 | `DATABASE_URL_RO` |  | `` | ISI MANUAL (wajib / aktif) | config.py |
| 5 | `VALKEY_HOST` |  | `` | terraform (models/secret) | config.py |
| 6 | `VALKEY_PORT` |  | `6379` | terraform (models/secret) | config.py |
| 7 | `VALKEY_DB` |  | `0` | terraform (models/secret) | config.py |
| | **B. Kredensial & secret** | | | | |
| 8 | `QC_API_KEY` |  | `ADMIN_TOKEN` | ISI MANUAL (wajib / aktif) | config.py |
| 9 | `ADMIN_TOKEN` |  | ` if _is_prod else "dev-admin-token` | terraform (models/secret) | config.py |
| 10 | `WEBHOOK_SECRET` |  | ` if _is_prod else "dev-webhook-secret` | ISI MANUAL (wajib / aktif) | config.py |
| 11 | `LLM_API_KEY` |  | `` | ISI MANUAL (wajib / aktif) | config.py |
| 12 | `LLM_BASE_URL` |  | `` | terraform (models/secret) | config.py |
| 13 | `OPENROUTER_API_KEY` |  | `` | ISI MANUAL (wajib / aktif) | config.py |
| 14 | `OPENROUTER_KEY` |  | `` | default kode | config.py |
| 15 | `OPENROUTER_BASE_URL` |  | `https://openrouter.ai/api/v1` | default kode | config.py |
| 16 | `PHOENIX_API_KEY` |  | `` | default kode | config.py |
| 17 | `S3_ACCESS_KEY` |  | `seaweed` | ISI MANUAL (wajib / aktif) | config.py |
| 18 | `S3_SECRET_KEY` |  | `seaweed` | ISI MANUAL (wajib / aktif) | config.py |
| 19 | `VAPID_PRIVATE_KEY` |  | `` | default kode | config.py |
| 20 | `VAPID_PUBLIC_KEY` |  | `` | default kode | config.py |
| 21 | `VAPID_SUBJECT` |  | `mailto:ops@mealqc.local` | default kode | config.py |
| | **C. Model AI (models)** | | | | |
| 22 | `CHAT_MODEL` |  | `` | terraform (models/secret) | config.py |
| 23 | `CHAT_MODEL_COMPLEX` |  | `` | terraform (models/secret) | config.py |
| 24 | `VISION_MODEL` |  | `` | terraform (models/secret) | config.py |
| 25 | `STT_MODEL` |  | `` | terraform (models/secret) | config.py |
| 26 | `EMBED_MODEL` |  | `` | terraform (models/secret) | config.py |
| 27 | `TTS_MODEL` |  | `` | terraform (models/secret) | config.py |
| 28 | `ROUTER_MODEL` |  | `` | terraform (models/secret) | config.py |
| 29 | `ROUTER_SIMPLE_MODEL` |  | `CHAT_MODEL` | terraform (models/secret) | config.py |
| 30 | `ROUTER_COMPLEX_MODEL` |  | `CHAT_MODEL_COMPLEX` | default kode | config.py |
| 31 | `IMAGE_MODEL` |  | `` | terraform (models/secret) | config.py |
| 32 | `VIDEO_MODEL` |  | `` | terraform (models/secret) | config.py |
| 33 | `RERANK_MODEL` |  | `` | terraform (models/secret) | config.py |
| 34 | `NUTRITION_VISION_MODEL` |  | `` | terraform (models/secret) | config.py |
| 35 | `GOOGLE_TTS_MODEL` |  | `gemini-2.5-flash-preview-tts` | terraform (models/secret) | config.py |
| 36 | `SUPPLIER_RANK_MODEL` |  | `` | default kode | config.py |
| 37 | `WASTE_PREDICTOR_ID` |  | `` | default kode | config.py |
| | **D. Media & kamera** | | | | |
| 38 | `MEDIA_DIR` |  | `os.path.join(os.path.dirname(__file__` | terraform (langsung) | config.py |
| 39 | `MTX_HLS_URL` |  | `http://127.0.0.1:19888` | ISI MANUAL (wajib / aktif) | config.py |
| 40 | `MTX_WHIP_URL` |  | `http://127.0.0.1:19889` | ISI MANUAL (wajib / aktif) | config.py |
| 41 | `QC_CAMERAS` |  | `` | default kode | config.py |
| 42 | `LIVE_ENABLED` |  | `false` | terraform (langsung) | config.py |
| 43 | `LIVE_MONITOR_ENABLED` |  | `false` | default kode | config.py |
| 44 | `LIVE_DEFAULT_RUNG` |  | `L4` | default kode | config.py |
| 45 | `LIVE_STORE_INTERVAL_S` |  | `0` | default kode | config.py |
| 46 | `LIVE_RETENTION_DAYS` |  | `30` | terraform (langsung) | config.py |
| 47 | `CCTV_POLL_S` |  | `` | default kode | config.py |
| | **E. Object storage / S3** | | | | |
| 48 | `S3_ENABLED` |  | `true` | default kode | config.py |
| 49 | `S3_ENDPOINT_URL` |  | `http://127.0.0.1:9000` | ISI MANUAL (wajib / aktif) | config.py |
| 50 | `S3_REGION` |  | `us-east-1` | default kode | config.py |
| 51 | `S3_BUCKET_FRAMES` |  | `stream` | default kode | config.py |
| 52 | `S3_BUCKET_PHOTOS` |  | `stream` | default kode | config.py |
| 53 | `S3_BUCKET_VIDEOS` |  | `stream` | default kode | config.py |
| 54 | `S3_BUCKET_AUDIOS` |  | `stream` | default kode | config.py |
| 55 | `S3_BUCKET_INVOICES` |  | `stream` | default kode | config.py |
| | **F. API umum** | | | | |
| 56 | `API_PORT` |  | `8000` | terraform (langsung) | config.py |
| 57 | `APP_TITLE` |  | `Kitchen QC` | terraform (langsung) | config.py |
| 58 | `APP_VERSION` |  | `0.1.0` | terraform (langsung) | config.py |
| 59 | `CORS_ORIGINS` |  | `` | terraform (models/secret) | config.py |
| 60 | `CORS_ALLOW_HEADERS` |  | `X-Api-Key,Content-Type,Idempotency-Key` | default kode | config.py |
| 61 | `CORS_MAX_AGE_S` |  | `600` | default kode | config.py |
| 62 | `MAX_UPLOAD_MB` |  | `8` | terraform (langsung) | config.py |
| 63 | `MAX_AUDIO_SECONDS` |  | `120` | terraform (langsung) | config.py |
| 64 | `MAX_VIDEO_MB` |  | `64` | default kode | config.py |
| 65 | `MAX_VIDEO_SECONDS` |  | `120` | default kode | config.py |
| 66 | `ALLOWED_UPLOAD_EXTS` |  | `jpg,jpeg,png,heic` | terraform (langsung) | config.py |
| 67 | `ALLOWED_AUDIO_EXTS` |  | `ogg,wav,m4a` | terraform (langsung) | config.py |
| 68 | `ALLOWED_VIDEO_EXTS` |  | `webm,mp4,mov` | default kode | config.py |
| 69 | `JPEG_CONTENT_TYPE` |  | `image/jpeg` | default kode | config.py |
| 70 | `LIST_DEFAULT_LIMIT` |  | `50` | default kode | config.py |
| 71 | `BATCHES_LIMIT` |  | `50` | default kode | config.py |
| 72 | `STATS_LIMIT` |  | `100` | default kode | config.py |
| 73 | `STATS_LIMIT_MAX` |  | `500` | default kode | config.py |
| 74 | `RATE_LIMIT_PER_MINUTE` |  | `60` | terraform (langsung) | config.py |
| 75 | `RATE_LIMIT_WINDOW_S` |  | `60` | terraform (langsung) | config.py |
| 76 | `HMAC_TOLERANCE_S` |  | `300` | terraform (langsung) | config.py |
| 77 | `LOG_PROMPT_VERSION` |  | `f03-v0` | default kode | config.py |
| 78 | `VISION_PROMPT_VERSION` |  | `f01-v0` | default kode | config.py |
| | **G. Queue & cache** | | | | |
| 79 | `ARQ_MAX_JOBS` |  | `4` | default kode | config.py |
| 80 | `ARQ_MAX_TRIES` |  | `3` | default kode | config.py |
| 81 | `ARQ_JOB_TIMEOUT_S` |  | `90` | default kode | config.py |
| 82 | `ARQ_KEEP_RESULT_S` |  | `3600` | default kode | config.py |
| 83 | `CACHE_ENABLED` |  | `true` | terraform (langsung) | config.py |
| 84 | `CACHE_TTL_S` |  | `86400` | default kode | config.py |
| 85 | `CACHE_TTL_BATCH_S` |  | `30` | default kode | config.py |
| 86 | `CACHE_TTL_POLICY_S` |  | `60` | default kode | config.py |
| | **H. Knob lain** | | | | |
| 87 | `F07_NL_SQL_ENABLED` |  | `false` | terraform (langsung) | config.py |
| 88 | `VOICE_NOTE_ENABLED` |  | `false` | default kode | config.py |
| 89 | `WEBHOOK_OUT_URL` |  | `` | default kode | config.py |
| 90 | `OTEL_EXPORTER_OTLP_ENDPOINT` |  | `` | default kode | config.py |
| 91 | `OTEL_EXPORTER_OTLP_HEADERS` |  | `` | default kode | config.py |
| 92 | `OTEL_SERVICE_NAME` |  | `meal-qc-api` | terraform (langsung) | config.py |
| 93 | `PHOENIX_COLLECTOR_ENDPOINT` |  | `` | default kode | config.py |
| 94 | `PHOENIX_PROJECT_NAME` |  | `meal-qc` | default kode | config.py |
| 95 | `MIGRATIONS_DIR` |  | `kitchen-qc/migrations` | default kode | config.py |
| 96 | `PATTERN_REGISTER_PATH` |  | `docs/provenance/pattern-register.json` | default kode | config.py |
| 97 | `PIPER_MODEL_PATH` |  | `` | default kode | config.py |
| 98 | `PROMETHEUS_SCRAPE_INTERVAL_S` |  | `15` | default kode | config.py |

---
**Cara mengisi:** balas dengan blok teks `KEY=VALUE` per baris (hanya yang berubah dari default), seperti:
```
LLM_BASE_URL=https://openrouter.ai/api/v1
VISION_MODEL=<model vision openrouter>
S3_ENABLED=false
```
Baris `<???` = nilai belum diisi / tersirat.

**Yang TIDAK ada di matrix ini:** 111-24 var yang diheb kategori H (knob default) — pakai default kode kecuali Anda mau override.