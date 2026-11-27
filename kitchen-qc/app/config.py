"""Konfigurasi tunggal — semua nilai dari env.

Provider inferensi: **aivokey** ([OI]-compatible) — ADR-0008, menggantikan Vultr (ADR-0001).
Model ID diverifikasi lewat `GET /v1/models` pada 2026-11-27 (245 model).

ADR-0009 (2026-11-28): aivokey TIDAK menyediakan embedding/rerank/TTS/decision-router,
jadi F02 (embedding/RAG), F03 FR-2 (TTS), F10 (decision router) lewat provider
OpenAI-compatible tambahan (OpenRouter/OpenAI) via `app/adapters/openai_*.py`.
P1 diperbarui: aivokey-first, provider tambahan seperlunya, boleh ganti vendor
tanpa ubah konstitusi. Tiga grup env terpisah di bawah.
"""
import os

API_BASE = os.environ.get("AIVOKEY_BASE", "https://api.aivokey.dev/v1")
API_KEY = os.environ.get("AIVOKEY_API_KEY") or os.environ.get("KEY", "")

# Model — diverifikasi ada di aivokey 2026-11-27.
CHAT_MODEL = os.environ.get("CHAT_MODEL", "deepseek-v4.1-flash-1017")       # primer / simple
CHAT_MODEL_COMPLEX = os.environ.get("CHAT_MODEL_COMPLEX", "glm-5.3")        # kompleks + fallback sekunder
VISION_MODEL = os.environ.get("VISION_MODEL", "deepseek-v4.1-flash-1017")
STT_MODEL = os.environ.get("STT_MODEL", "whisper-large-v3")                 # aivokey: tanpa varian -turbo
IMAGE_MODEL = os.environ.get("IMAGE_MODEL", "gpt-image-1.5")
VIDEO_MODEL = os.environ.get("VIDEO_MODEL", "minimax-m3")

# TIDAK TERSEDIA di aivokey (diverifikasi 245 model, 2026-11-27):
#   embedding (F02 RAG), rerank (F02), TTS (F03 FR-2), decision router (F10).
# ADR-0009: ketiganya lewat provider OpenAI-compatible tambahan (OpenRouter/OpenAI).
# Tiga grup env terpisah; kosong = fitur menolak jalan, bukan diam-diam memakai
# model yang tidak ada. Lihat Q-AIVOKEY1..3 di work log.
EMBED_MODEL = os.environ.get("EMBED_MODEL", "")      # KOSONG: tidak ada model embedding di aivokey
RERANK_MODEL = os.environ.get("RERANK_MODEL", "")    # KOSONG: tidak ada model rerank di aivokey
TTS_MODEL = os.environ.get("TTS_MODEL", "")          # KOSONG: tidak ada model TTS di aivokey
ROUTER_MODEL = os.environ.get("ROUTER_MODEL", "")    # KOSONG: tidak ada decision router di aivokey

# --- Provider tambahan [OI]-compatible (ADR-0009) ---
# Satuan grup: EMBED_*, TTS_*, ROUTER_*. Default OpenRouter; diganti per deploy.
# Secret hanya dari env (P2); kosong = adaptor menolak jalan.
EMBED_BASE_URL = os.environ.get("EMBED_BASE_URL", "https://openrouter.ai/api/v1")
EMBED_API_KEY = os.environ.get("EMBED_API_KEY", "")
TTS_BASE_URL = os.environ.get("TTS_BASE_URL", "https://openrouter.ai/api/v1")
TTS_API_KEY = os.environ.get("TTS_API_KEY", "")
TTS_VOICE = os.environ.get("TTS_VOICE", "alloy")
ROUTER_BASE_URL = os.environ.get("ROUTER_BASE_URL", "https://openrouter.ai/api/v1")
ROUTER_API_KEY = os.environ.get("ROUTER_API_KEY", "")

# F02 — pgvector (ADR-0009): embedding disimpan sebagai vector; dimensi ikut model.
RAG_VECTOR_DIM = int(os.environ.get("RAG_VECTOR_DIM", "1536"))
RAG_TOP_K_HYBRID = int(os.environ.get("RAG_TOP_K_HYBRID", "20"))
RAG_TOP_K_RERANK = int(os.environ.get("RAG_TOP_K_RERANK", "5"))

# F10 FR-1 — semantic cache (cosine + TTL dari spec F10).
CACHE_COSINE_MIN = float(os.environ.get("CACHE_COSINE_MIN", "0.95"))
CACHE_TTL_S = int(os.environ.get("CACHE_TTL_S", "86400"))  # 24 jam
# F10 FR-2 — router simple|complex; fallback primer -> sekunder.
ROUTER_SIMPLE_MODEL = os.environ.get("ROUTER_SIMPLE_MODEL", CHAT_MODEL)
ROUTER_COMPLEX_MODEL = os.environ.get("ROUTER_COMPLEX_MODEL", CHAT_MODEL_COMPLEX)

# Persistensi — default SQLite untuk dev/test; deploy: DATABASE_URL Managed PostgreSQL (P2).
DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL wajib diisi (PostgreSQL, contoh: "
        "postgresql://mealqc:***@localhost:5432/mealqc). "
        "SQLite sudah dihapus — tidak ada fallback."
    )
if not DATABASE_URL.startswith(("postgresql://", "postgres://")):
    raise RuntimeError(f"DATABASE_URL harus postgresql://, dapat {DATABASE_URL[:12]!r}")

# Secret (P2 — hanya dari env, tidak pernah di-commit)
ENV = os.environ.get("KC_ENV", "dev")
_is_prod = ENV == "production"
WEBHOOK_SECRET = os.environ.get("WEBHOOK_SECRET", "" if _is_prod else "dev-webhook-secret")  # webhook masuk & keluar (P3)
WEBHOOK_OUT_URL = os.environ.get("WEBHOOK_OUT_URL", "")                      # target eskalasi/ekspor
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "" if _is_prod else "dev-admin-token")           # endpoint admin F10

# Fail-closed: production tanpa secret kuat = menolak start (jangan fail-open).
if _is_prod:
    _missing = [n for n, v in (("AIVOKEY_API_KEY/KEY", API_KEY),
                               ("WEBHOOK_SECRET", WEBHOOK_SECRET),
                               ("ADMIN_TOKEN", ADMIN_TOKEN)) if not v or v.startswith("dev-")]
    if _missing:
        raise RuntimeError(f"KC_ENV=production but missing/weak secrets: {', '.join(_missing)}")

MEDIA_DIR = os.environ.get("MEDIA_DIR", os.path.join(os.path.dirname(__file__), "..", "media"))
MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "8"))
ALLOWED_UPLOAD_EXTS = {e.strip() for e in os.environ.get("ALLOWED_UPLOAD_EXTS", "jpg,jpeg,png,heic").split(",") if e.strip()}
ALLOWED_AUDIO_EXTS = {e.strip() for e in os.environ.get("ALLOWED_AUDIO_EXTS", "ogg,wav,m4a").split(",") if e.strip()}
MAX_AUDIO_SECONDS = int(os.environ.get("MAX_AUDIO_SECONDS", "120"))  # F03 FR-1
HMAC_TOLERANCE_S = int(os.environ.get("HMAC_TOLERANCE_S", "300"))

# --- Observability / Rate limit / Valkey / Cache ---
RATE_LIMIT_PER_MINUTE = int(os.environ.get("RATE_LIMIT_PER_MINUTE", "60"))
RATE_LIMIT_WINDOW_S = int(os.environ.get("RATE_LIMIT_WINDOW_S", "60"))
VALKEY_HOST = os.environ.get("VALKEY_HOST", "localhost")
VALKEY_PORT = int(os.environ.get("VALKEY_PORT", "6379"))
VALKEY_DB = int(os.environ.get("VALKEY_DB", "0"))
VALKEY_SOCKET_CONNECT_TIMEOUT_S = float(os.environ.get("VALKEY_SOCKET_CONNECT_TIMEOUT_S", "0.2"))
VALKEY_SOCKET_TIMEOUT_S = float(os.environ.get("VALKEY_SOCKET_TIMEOUT_S", "0.2"))
CACHE_ENABLED = os.environ.get("CACHE_ENABLED", "true").lower() in ("1", "true", "yes")
CACHE_TTL_BATCH_S = int(os.environ.get("CACHE_TTL_BATCH_S", "30"))
CACHE_TTL_POLICY_S = int(os.environ.get("CACHE_TTL_POLICY_S", "60"))
OTEL_SERVICE_NAME = os.environ.get("OTEL_SERVICE_NAME", "meal-qc-api")
OTEL_EXPORTER_OTLP_ENDPOINT = os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT", "")
OTEL_EXPORTER_OTLP_HEADERS = os.environ.get("OTEL_EXPORTER_OTLP_HEADERS", "")
# Arize Phoenix (observability + eval F10 FR-3, ADR-0009): endpoint collector
# Phoenix (self-host atau cloud); kosong = tracing lokal saja, eval tetap jalan
# lewat phoenix_eval.run_local_eval (tanpa server).
PHOENIX_COLLECTOR_ENDPOINT = os.environ.get("PHOENIX_COLLECTOR_ENDPOINT", "")
PHOENIX_API_KEY = os.environ.get("PHOENIX_API_KEY", "")
PHOENIX_PROJECT_NAME = os.environ.get("PHOENIX_PROJECT_NAME", "meal-qc")
PROMETHEUS_SCRAPE_INTERVAL_S = int(os.environ.get("PROMETHEUS_SCRAPE_INTERVAL_S", "15"))
ALERT_ERROR_RATE = float(os.environ.get("ALERT_ERROR_RATE", "0.05"))
ALERT_LATENCY_P95_S = float(os.environ.get("ALERT_LATENCY_P95_S", "2"))

# --- Pagination + List limits ---
LIST_DEFAULT_LIMIT = int(os.environ.get("LIST_DEFAULT_LIMIT", "50"))
STATS_LIMIT = int(os.environ.get("STATS_LIMIT", "100"))
STATS_LIMIT_MAX = int(os.environ.get("STATS_LIMIT_MAX", "500"))
BATCHES_LIMIT = int(os.environ.get("BATCHES_LIMIT", "50"))

# --- CORS ---
CORS_MAX_AGE_S = int(os.environ.get("CORS_MAX_AGE_S", "600"))
CORS_ALLOW_HEADERS = [h.strip() for h in os.environ.get("CORS_ALLOW_HEADERS", "X-Api-Key,Content-Type,Idempotency-Key").split(",") if h.strip()]

# --- Live proxy (F11) ---
LIVE_RETRY_AFTER_BUSY_S = int(os.environ.get("LIVE_RETRY_AFTER_BUSY_S", "2"))
LIVE_RETRY_AFTER_TOO_FREQUENT_S = int(os.environ.get("LIVE_RETRY_AFTER_TOO_FREQUENT_S", "5"))
LIVE_MIN_INTERVAL_S = int(os.environ.get("LIVE_MIN_INTERVAL_S", "5"))
JPEG_CONTENT_TYPE = os.environ.get("JPEG_CONTENT_TYPE", "image/jpeg")

# --- ARQ Worker ---
ARQ_MAX_JOBS = int(os.environ.get("ARQ_MAX_JOBS", "4"))
ARQ_JOB_TIMEOUT_S = int(os.environ.get("ARQ_JOB_TIMEOUT_S", "90"))
ARQ_KEEP_RESULT_S = int(os.environ.get("ARQ_KEEP_RESULT_S", "3600"))
ARQ_MAX_TRIES = int(os.environ.get("ARQ_MAX_TRIES", "3"))

# --- App ---
APP_TITLE = os.environ.get("APP_TITLE", "Kitchen QC")
APP_VERSION = os.environ.get("APP_VERSION", "0.1.0")

# F06 — asumsi HACCP (D12, perlu konfirmasi ahli keamanan pangan)
SUHU_DINGIN_MAX = 8.0
SUHU_HANGAT_MIN = 60.0
PELANGGARAN_MENIT = 15
GEOFENCE_M = 100.0

# F05 — asumsi AKG 1/3 harian usia 7–9 th (D11)
AKG_PER_PORSI = {"kalori_kkal": (550, 650), "protein_g": 20.0, "lemak_g": 20.0,
                 "zat_besi_mg": 3.0, "vit_a_ug": 200.0, "vit_c_mg": 22.5,
                 "kalsium_mg": 250.0}

# --- ML scaffold (PLACEHOLDER — jangan dipakai untuk keputusan nyata) ---
RISK_WEIGHTS = {"porsi_z": 1.0, "suhu": 1.0, "aduan": 1.0, "audit": 1.0}  # OPEN-QUESTION (D37)
FORECAST_MIN_WEEKS = 12          # OPEN-QUESTION (D38)
COLDCHAIN_WARN_MINUTES = 20      # OPEN-QUESTION (D37)
EVAL_MRR_DROP_MAX = 0.05         # dari F10 FR-3, bukan hasil riset baru

# X01 — eskalasi alert. Angka diputuskan pemilik produk 2026-11-27; semuanya env,
# bukan hardcode: satu angka untuk seluruh Indonesia tidak realistis.
def _menit(name: str, default: int) -> int:
    raw = os.environ.get(name, str(default))
    try:
        val = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} harus bilangan bulat menit, dapat {raw!r}") from exc
    if val <= 0:
        raise RuntimeError(f"{name} harus > 0, dapat {val}")
    return val


ESCALATION_CRITICAL_MIN = _menit("ESCALATION_CRITICAL_MIN", 5)   # petugas -> kepala SPPG
ESCALATION_DINAS_MIN = _menit("ESCALATION_DINAS_MIN", 10)        # kepala SPPG -> dinas
ESCALATION_WARN_MIN = _menit("ESCALATION_WARN_MIN", 30)          # WARN -> kepala SPPG
# Setelan platform (layar X02): boleh eskalasi otomatis ke dinas? Default TIDAK,
# karena false positive yang sampai ke pemerintah merusak hubungan.
ESCALATION_AUTO_DINAS = os.environ.get("ESCALATION_AUTO_DINAS", "false").lower() in ("1", "true", "yes")

# Tenggat level-2 harus lebih longgar dari level-1, kalau tidak eskalasi langsung basi.
if ESCALATION_DINAS_MIN <= ESCALATION_CRITICAL_MIN:
    raise RuntimeError(
        f"ESCALATION_DINAS_MIN ({ESCALATION_DINAS_MIN}) harus > "
        f"ESCALATION_CRITICAL_MIN ({ESCALATION_CRITICAL_MIN})"
    )

# CORS — prototipe statis (docs/inspiration/) dilayani dari origin lain.
# Default kosong = middleware tidak dipasang. Isi daftar origin dipisah koma,
# mis. "http://localhost:8033,https://mealqc.example".
CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]

# --- API F01 (scaffold) ---
QC_API_KEY = os.environ.get("QC_API_KEY", ADMIN_TOKEN)   # dev: dev-admin-token
VISION_PROMPT_VERSION = os.environ.get("VISION_PROMPT_VERSION", "f01-v0")
LOG_PROMPT_VERSION = os.environ.get("LOG_PROMPT_VERSION", "f03-v0")

# --- F11 Live pantau dapur T1 adaptif (ADR-0005) ---
# QC_CAMERAS: format JSON {"cctv1": {"url": "http://cam1/snapshot", "mask": [[x,y,w,h],...]}}.
# Bila kosong, GET /v1/qc/live/{id}.jpg -> 404 unknown_camera (anti-SSRF: URL hanya dari env).
import json as _json
_raw_cams = os.environ.get("QC_CAMERAS", "").strip()
try:
    QC_CAMERAS = _json.loads(_raw_cams) if _raw_cams else {}
    if not isinstance(QC_CAMERAS, dict):
        QC_CAMERAS = {}
except Exception:
    QC_CAMERAS = {}
LIVE_ENABLED = os.environ.get("LIVE_ENABLED", "false").lower() in ("1", "true", "yes")
LIVE_CAMERA_TIMEOUT_S = int(os.environ.get("LIVE_CAMERA_TIMEOUT_S", "3"))
LIVE_MJPEG_MAX_S = int(os.environ.get("LIVE_MJPEG_MAX_S", "60"))
LIVE_FRAME_MAX_KB = int(os.environ.get("LIVE_FRAME_MAX_KB", "300"))
LIVE_RETENTION_DAYS = int(os.environ.get("LIVE_RETENTION_DAYS", "30"))
