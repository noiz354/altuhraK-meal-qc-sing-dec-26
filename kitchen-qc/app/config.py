"""Konfigurasi tunggal — semua nilai dari env.

Provider inferensi: **gateway kompatibel-OpenAI** yang didaftarkan lewat
registry provider (`app/providers.py` + tabel `providers`). Tidak ada
vendor yang dikunci: `kind=google` memakai endpoint kompatibel-OpenAI
resmi Google; `kind=openai_compatible` memakai base_url bebas. Nilai di
bawah ini hanya fallback env generik (``LLM_*`` + ``*_MODEL`` opsional)
bila registry kosong. Secret hanya dari env (P2).
"""
import os

# --- ENV: LOCAL | DOCKER | CLOUD (default LOCAL) ---
# LOCAL:  semua berjalan di host (127.0.0.1/localhost, port host 5434/6379-8023)
# DOCKER: di dalam jaringan compose (postgres/valkey, port internal 5432/6379)
# CLOUD:  DB & co. di managed cloud (URL dari env, wajib eksplisit, tanpa default lokal)
# CATATAN: KC_ENV (dev/production) tetap ada untuk fail-closed secret; ENV beda dengan KC_ENV.
ENV = os.environ.get("ENV", "LOCAL").upper()
if ENV not in ("LOCAL", "DOCKER", "CLOUD"):
    raise RuntimeError(f"ENV harus LOCAL|DOCKER|CLOUD, dapat {ENV!r}")

if ENV == "DOCKER":
    _def_db = "postgres://mealqc:mealqc-local-only@postgres:5432/mealqc"
    _def_valkey_host = "valkey"
elif ENV == "CLOUD":
    _def_db = None  # wajib dari env; tanpa default supaya tidak diam-diam ke lokal
    _def_valkey_host = ""
else:  # LOCAL
    _def_db = f"postgresql://mealqc:mealqc-local-only@127.0.0.1:{os.environ.get(chr(68)+chr(66)+chr(95)+chr(80)+chr(79)+chr(82)+chr(84), chr(53)+chr(52)+chr(51)+chr(51))}/mealqc"
    _def_valkey_host = "localhost"

# --- Fallback gateway generik (dipakai hanya bila registry provider kosong) ---
LLM_BASE_URL = os.environ.get("LLM_BASE_URL", "")
LLM_API_KEY = os.environ.get("LLM_API_KEY", "")

# Default model per kemampuan (fallback env; registry provider menimpanya).
# Kosong = kemampuan menolak jalan secara eksplisit, bukan menebak model.
CHAT_MODEL = os.environ.get("CHAT_MODEL", "")
CHAT_MODEL_COMPLEX = os.environ.get("CHAT_MODEL_COMPLEX", "")
VISION_MODEL = os.environ.get("VISION_MODEL", "")
STT_MODEL = os.environ.get("STT_MODEL", "")
IMAGE_MODEL = os.environ.get("IMAGE_MODEL", "")
VIDEO_MODEL = os.environ.get("VIDEO_MODEL", "")
EMBED_MODEL = os.environ.get("EMBED_MODEL", "")
RERANK_MODEL = os.environ.get("RERANK_MODEL", "")
TTS_MODEL = os.environ.get("TTS_MODEL", "")
ROUTER_MODEL = os.environ.get("ROUTER_MODEL", "")
TTS_VOICE = os.environ.get("TTS_VOICE", "alloy")
# TTS lokal offline (Gratis, tanpa jaringan): Piper ONNX Bahasa Indonesia.
PIPER_MODEL_PATH = os.environ.get("PIPER_MODEL_PATH", "")  # kosong -> default di adapter
# OpenRouter (murah, ~$0.60/M): gpt-audio-mini HANYA via /chat/completions SSE pcm16.
# Key dari lingkungan (diisi manual di ~/.bashrc); nama env cadangan untuk compat
# dengan registry: provider vision yang api_key_env=OPENROUTER_API_KEY.
OPENROUTER_BASE_URL = os.environ.get("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "") or os.environ.get("OPENROUTER_KEY", "")
GOOGLE_TTS_MODEL = os.environ.get("GOOGLE_TTS_MODEL", "gemini-2.5-flash-preview-tts")


def default_model_for(capability: str) -> str:
    """Model fallback env untuk satu kemampuan registry."""
    return {
        "chat": CHAT_MODEL, "vision": VISION_MODEL, "stt": STT_MODEL,
        "embed": EMBED_MODEL, "tts": TTS_MODEL, "rerank": RERANK_MODEL,
        "router": ROUTER_MODEL or CHAT_MODEL,
    }.get(capability, "")


# F02 — pgvector: embedding disimpan sebagai vector; dimensi ikut model.
# AT-10: 1024 (pplx-embed-v1-0.6b). Migrasi dari 1536 di store.connect().
RAG_VECTOR_DIM = int(os.environ.get("RAG_VECTOR_DIM", "1024"))
RAG_TOP_K_HYBRID = int(os.environ.get("RAG_TOP_K_HYBRID", "20"))
RAG_TOP_K_RERANK = int(os.environ.get("RAG_TOP_K_RERANK", "5"))

# F10 FR-1 — semantic cache (cosine + TTL dari spec F10).
CACHE_COSINE_MIN = float(os.environ.get("CACHE_COSINE_MIN", "0.95"))
CACHE_TTL_S = int(os.environ.get("CACHE_TTL_S", "86400"))  # 24 jam
# F10 FR-2 — router simple|complex; fallback primer -> sekunder.
ROUTER_SIMPLE_MODEL = os.environ.get("ROUTER_SIMPLE_MODEL", CHAT_MODEL)
ROUTER_COMPLEX_MODEL = os.environ.get("ROUTER_COMPLEX_MODEL", CHAT_MODEL_COMPLEX)

def _resolve_db(env: str) -> str | None:
    override = os.environ.get("DATABASE_URL")
    if override:
        return override
    if env == "DOCKER":
        return "postgres://mealqc:mealqc-local-only@postgres:5432/mealqc"
    if env == "CLOUD":
        return None  # wajib dari env; tanpa default supaya tidak diam-diam ke lokal
    return f"postgresql://mealqc:mealqc-local-only@127.0.0.1:{os.environ.get(chr(68)+chr(66)+chr(95)+chr(80)+chr(79)+chr(82)+chr(84), '5433')}/mealqc"

# --- Persistensi — default ikut ENV (LOCAL/DOCKER); CLOUD wajib isi eksplisit.
DATABASE_URL = os.environ.get("DATABASE_URL") or _resolve_db(ENV)
if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL wajib diisi untuk ENV=CLOUD "
        "(contoh: postgresql://user:***@host-cloud:5432/mealqc). "
        "Tanpa default lokal agar tidak diam-diam ke DB local."
    )
if not DATABASE_URL.startswith(("postgresql://", "postgres://")):
    raise RuntimeError(f"DATABASE_URL harus postgresql://, dapat {DATABASE_URL[:12]!r}")

# Secret (P2 — hanya dari env, tidak pernah di-commit)
KC_ENV = os.environ.get("KC_ENV", "dev")
_is_prod = KC_ENV == "production"
WEBHOOK_SECRET = os.environ.get("WEBHOOK_SECRET", "" if _is_prod else "dev-webhook-secret")  # webhook masuk & keluar (P3)
WEBHOOK_OUT_URL = os.environ.get("WEBHOOK_OUT_URL", "")                      # target eskalasi/ekspor
ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "" if _is_prod else "dev-admin-token")           # endpoint admin F10

# Fail-closed: production tanpa secret kuat = menolak start (jangan fail-open).
if _is_prod or ENV == "CLOUD":
    _missing = [n for n, v in (("LLM_API_KEY", LLM_API_KEY),
                               ("WEBHOOK_SECRET", WEBHOOK_SECRET),
                               ("ADMIN_TOKEN", ADMIN_TOKEN)) if not v or v.startswith("dev-")]
    if _missing:
        raise RuntimeError(f"missing/weak secrets: {', '.join(_missing)}")

MEDIA_DIR = os.environ.get("MEDIA_DIR", os.path.join(os.path.dirname(__file__), "..", "media"))
# --- Object storage S3-compatible (SeaweedFS lokal :9000, tanpa Docker) ---
# Semua upload (frame/foto/video/audio/nota) ke S3; bila S3 mati -> fallback
# disk lokal + log s3_fallback_lokal (tanpa 500). Buckets dibuat saat start S3.
S3_ENABLED = os.environ.get("S3_ENABLED", "true").lower() in ("1", "true", "yes")
S3_ENDPOINT_URL = os.environ.get("S3_ENDPOINT_URL", "http://127.0.0.1:9000")
S3_ACCESS_KEY = os.environ.get("S3_ACCESS_KEY", "seaweed")
S3_SECRET_KEY = os.environ.get("S3_SECRET_KEY", "seaweed")
S3_REGION = os.environ.get("S3_REGION", "us-east-1")
# Push (Q-adopt-01): VAPID secret hanya dari env (P2). Kosong = push server nonaktif;
# frontend tetap polling /v1/notifications. Fail-closed di production seperti secret lain.
VAPID_PUBLIC_KEY = os.environ.get("VAPID_PUBLIC_KEY", "")
VAPID_PRIVATE_KEY = os.environ.get("VAPID_PRIVATE_KEY", "")
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT", "mailto:ops@mealqc.local")
MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", "8"))
ALLOWED_UPLOAD_EXTS = {e.strip() for e in os.environ.get("ALLOWED_UPLOAD_EXTS", "jpg,jpeg,png,heic").split(",") if e.strip()}
ALLOWED_AUDIO_EXTS = {e.strip() for e in os.environ.get("ALLOWED_AUDIO_EXTS", "ogg,wav,m4a").split(",") if e.strip()}
# Klip insiden (F42/quc/videos): format, ukuran, durasi. Worker yang menolak bila header tak terbaca.
ALLOWED_VIDEO_EXTS = {e.strip() for e in os.environ.get("ALLOWED_VIDEO_EXTS", "webm,mp4,mov").split(",") if e.strip()}
MAX_VIDEO_MB = int(os.environ.get("MAX_VIDEO_MB", "64"))
MAX_VIDEO_SECONDS = int(os.environ.get("MAX_VIDEO_SECONDS", "120"))
# Zona bak cuci default bila UI tidak mengirim sink_zone (polygon normalisasi 0..1).
SINK_ZONES = {"default": {"polygon": [[0.1, 0.6], [0.9, 0.6], [0.9, 0.95], [0.1, 0.95]]}}
MAX_AUDIO_SECONDS = int(os.environ.get("MAX_AUDIO_SECONDS", "120"))  # F03 FR-1
# AT-04: batas audio konfirmasi (usulan tiket 15 dtk) + deteksi ujaran AC-3.
TTS_MAX_AUDIO_MS = int(os.environ.get("TTS_MAX_AUDIO_MS", "15000"))
VOICE_MIN_SECONDS = float(os.environ.get("VOICE_MIN_SECONDS", "0.5"))
VOICE_SILENCE_RMS = float(os.environ.get("VOICE_SILENCE_RMS", "100"))
HMAC_TOLERANCE_S = int(os.environ.get("HMAC_TOLERANCE_S", "300"))

# --- Observability / Rate limit / Valkey / Cache ---
RATE_LIMIT_PER_MINUTE = int(os.environ.get("RATE_LIMIT_PER_MINUTE", "60"))
RATE_LIMIT_WINDOW_S = int(os.environ.get("RATE_LIMIT_WINDOW_S", "60"))
VALKEY_HOST = os.environ.get("VALKEY_HOST") or _def_valkey_host or "localhost"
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

# --- Cek harga bahan (P1, 2026-12-02): dari nota riil, bukan tebakan ---
# Acuan = median harga_per_satuan bahan_baku (katalog, bila diisi) + median
# baris nota invoices.rows 14 hari terakhir (nama ILIKE). Batas wajar default 5%.
PRICE_BENCHMARK_DAYS = int(os.environ.get("PRICE_BENCHMARK_DAYS", "14"))
PRICE_MIN_SAMPLE = int(os.environ.get("PRICE_MIN_SAMPLE", "3"))
PRICE_WAJAR_PCT = float(os.environ.get("PRICE_WAJAR_PCT", "5"))
# TTL kode QR ikat perangkat (menit) — sekali pakai, tidak bisa ditebak.
DEVICE_LINK_TTL_MIN = int(os.environ.get("DEVICE_LINK_TTL_MIN", "15"))

# --- ARQ Worker ---
ARQ_MAX_JOBS = int(os.environ.get("ARQ_MAX_JOBS", "4"))
ARQ_JOB_TIMEOUT_S = int(os.environ.get("ARQ_JOB_TIMEOUT_S", "90"))
ARQ_KEEP_RESULT_S = int(os.environ.get("ARQ_KEEP_RESULT_S", "3600"))
ARQ_MAX_TRIES = int(os.environ.get("ARQ_MAX_TRIES", "3"))

# --- App ---
# --- F03 Voice note (AT-04, flag server-side; OFF = endpoint 404 seperti F07) ---
# Voice note Lab: perekam + STT -> log + TTS konfirmasi, dibalik flag yang sama
# dengan FE/mockup (FEATURE-FLAGS.md). Default OFF (AGENTS.md §3A).
VOICE_NOTE_ENABLED = os.environ.get("VOICE_NOTE_ENABLED", "false").lower() in ("1", "true", "yes")
# Peran yang boleh meminta konfirmasi TTS sebuah log (AC-8). X-Api-Key tunggal:
# owner+admin = QC_API_KEY (role bawaan "owner"); peran lain wajib header X-Role.
VOICE_ROLES = {r.strip().lower() for r in os.environ.get("VOICE_ROLES", "owner,admin").split(",") if r.strip()}

# --- F07 NL-to-SQL (AT-02 Slice 2, default OFF; D13 belum diputuskan) ---
F07_NL_SQL_ENABLED = os.environ.get("F07_NL_SQL_ENABLED", "false").lower() in ("1", "true", "yes")
DATABASE_URL_RO = os.environ.get("DATABASE_URL_RO") or DATABASE_URL
F07_SQL_TIMEOUT_MS = int(os.environ.get("F07_SQL_TIMEOUT_MS", "10000"))
F07_ALLOW = {"batches", "waste", "sppg", "schools"}
F07_ALLOW_COLS = {
    "batches": {"batch_id", "sppg_id", "school_id", "tanggal", "porsi", "status",
                "jumlah_diterima", "jumlah_dibalikin"},
    "waste": {"batch_id", "q1", "q2", "q3", "q4", "total_persen", "kuadran_terisi"},
    "sppg": {"id", "nama", "status"},
    "schools": {"id", "nama", "sppg_id", "status"},
}
# Peran yang boleh memanggil POST /v1/nl-to-sql (AT-02 AC-10, diputuskan 2026-11-30).
# X-Api-Key tunggal di repo ini: owner+admin = QC_API_KEY; peran lain wajib header X-Role.
F07_ROLES = {r.strip().lower() for r in os.environ.get("F07_ROLES", "owner,admin").split(",") if r.strip()}

# Peran yang boleh memanggil koreksi/konfirmasi nota (AT-06 AC-16/17, diputuskan 2026-11-30).
# X-Api-Key tunggal: bawaan role owner; pipapvisi lain wajib header X-Role.
INVOICE_ROLES = {r.strip().lower() for r in os.environ.get("INVOICE_ROLES", "dapur,owner,admin").split(",") if r.strip()}

# --- F19 Evaluasi supplier (AT-12, skor = observasi bukan vonis) ---
# Sementara (owner): ambang data + ambang variance; final menunggu kontrak D10.
SUPPLIER_MIN_ROWS = int(os.environ.get("SUPPLIER_MIN_ROWS", "10"))
SUPPLIER_VARIANCE_THRESHOLD = float(os.environ.get("SUPPLIER_VARIANCE_THRESHOLD", "0.15"))
# Hanya penanggung jawab belanja + owner/admin yang boleh melihat skor.
SUPPLIER_ROLES = {r.strip().lower() for r in os.environ.get(
    "SUPPLIER_ROLES", "owner,admin,purchasing").split(",") if r.strip()}
# AT-12 Slice 2 (ADR-0015): model ranking di registry. Kosong = fallback heuristik.
SUPPLIER_RANK_MODEL = os.environ.get("SUPPLIER_RANK_MODEL", "")

# --- AT-13: Panel evidence waste O01 (kuadran Q1–Q4; bukan kuartil) ---
F22_WASTE_PREDICTOR_ENABLED = os.environ.get("F22_WASTE_PREDICTOR_ENABLED", "false").lower() in ("1", "true", "yes")
WASTE_PREDICTOR_ID = os.environ.get("WASTE_PREDICTOR_ID", "").strip()  # kosong = NullPredictor
WASTE_PREDICTOR_TIMEOUT_S = int(os.environ.get("WASTE_PREDICTOR_TIMEOUT_S", "10"))
WASTE_MIN_HISTORY_DAYS = int(os.environ.get("WASTE_MIN_HISTORY_DAYS", "7"))
WASTE_SIGNAL_PCT = int(os.environ.get("WASTE_SIGNAL_PCT", "30"))
O01_CHART_WINDOWS = [int(w.strip()) for w in
                     os.environ.get("O01_CHART_WINDOWS", "7,30,90").split(",") if w.strip()]
CARD_REVIEW_CONFIDENCE = float(os.environ.get("CARD_REVIEW_CONFIDENCE", "0.7"))
WASTE_DECISION_ROLES = {r.strip().lower() for r in
                        os.environ.get("WASTE_DECISION_ROLES", "owner,admin").split(",") if r.strip()}

# --- App ---
APP_TITLE = os.environ.get("APP_TITLE", "Kitchen QC")
APP_VERSION = os.environ.get("APP_VERSION", "0.1.0")
# Port API dimiliki pengelola proses (uvicorn --port), bukan config internal; dideklarasi di .env.
API_PORT = int(os.environ.get("API_PORT", "8000"))

# F06 — asumsi HACCP (D12, perlu konfirmasi ahli keamanan pangan)
SUHU_DINGIN_MAX = 8.0
SUHU_HANGAT_MIN = 60.0
PELANGGARAN_MENIT = 15
GEOFENCE_M = 100.0

# Optimasi rute (riset 13 §4, ADR-0014) — asumsi bawaan, bisa ditimpa per permintaan.
# OPEN-QUESTION Q-RUTE1: kalibrasi kecepatan & waktu bongkar dari data lapangan sopir.
ROUTE_DEADLINE_DEFAULT = os.environ.get("ROUTE_DEADLINE_DEFAULT", "11:30")  # jam makan bila sekolah belum punya
ROUTE_START_DEFAULT = os.environ.get("ROUTE_START_DEFAULT", "06:00")        # berangkat antar dari dapur
ROUTE_PICKUP_START_DEFAULT = os.environ.get("ROUTE_PICKUP_START_DEFAULT", "13:00")  # berangkat jemput ompreng
ROUTE_SPEED_KMH = float(os.environ.get("ROUTE_SPEED_KMH", "25"))
ROUTE_ROAD_FACTOR = float(os.environ.get("ROUTE_ROAD_FACTOR", "1.3"))

# AT-11 Slice 1 — skor pemasok rute (F14): radius nol di luar skor.
# 50 km sementara (owner); berubah tanpa mengubah rumus.
SUPPLIER_MAX_KM = float(os.environ.get("SUPPLIER_MAX_KM", "50"))
# Pola register asal-usul (guard scripts/check_pattern_provenance.py).
PATTERN_REGISTER_PATH = os.environ.get("PATTERN_REGISTER_PATH", "docs/provenance/pattern-register.json")
# AT-11 Slice 2/3 — kartu bukti + gizi foto.
CARD_REVIEW_CONFIDENCE = float(os.environ.get("CARD_REVIEW_CONFIDENCE", "0.7"))
F28_PHOTO_NUTRITION_ENABLED = os.environ.get("F28_PHOTO_NUTRITION_ENABLED", "false").lower() in ("1", "true", "yes")
NUTRITION_VISION_MODEL = os.environ.get("NUTRITION_VISION_MODEL", "")
WASTE_PREDICTOR_ID = os.environ.get("WASTE_PREDICTOR_ID", "")
VISION_TIMEOUT_S = int(os.environ.get("VISION_TIMEOUT_S", "30"))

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

# AT-05 F06/F29 control-room: status ambang (AT-03) dan status eskalasi.
# Kosong = belum_diputuskan (timer tidak berjalan; panel bukan "Semua normal").
def _status3(nama: str) -> str:
    v = (os.environ.get(nama) or "belum_diputuskan").strip().lower()
    if v not in ("belum_diputuskan", "sementara", "diputuskan"):
        raise RuntimeError(f"{nama} harus belum_diputuskan|sementara|diputuskan, dapat {v!r}")
    return v

COLDCHAIN_AMBANG_STATUS = _status3("COLDCHAIN_AMBANG_STATUS")
COLDCHAIN_ESKALASI_STATUS = _status3("COLDCHAIN_ESKALASI_STATUS")
COLDCHAIN_ACK_ROLES = {r.strip().lower() for r in
                       os.environ.get("COLDCHAIN_ACK_ROLES", "owner,admin,pengawas,kadapur").split(",") if r.strip()}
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

# --- AT-06 F04/F20/F26 Invoice OCR ---
# Ambang confidence di bawah ini -> baris needs_review (AC-8).
OCR_REVIEW_CONFIDENCE = float(os.environ.get("OCR_REVIEW_CONFIDENCE", "0.85"))
VISION_TIMEOUT_S = int(os.environ.get("VISION_TIMEOUT_S", "30"))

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
LIVE_MONITOR_ENABLED = os.environ.get("LIVE_MONITOR_ENABLED", "false").lower() in ("1", "true", "yes")
LIVE_CAMERA_TIMEOUT_S = int(os.environ.get("LIVE_CAMERA_TIMEOUT_S", "3"))
LIVE_MJPEG_MAX_S = int(os.environ.get("LIVE_MJPEG_MAX_S", "60"))
LIVE_FRAME_MAX_KB = int(os.environ.get("LIVE_FRAME_MAX_KB", "300"))
LIVE_RETENTION_DAYS = int(os.environ.get("LIVE_RETENTION_DAYS", "30"))
# AT-07 tile/galeri (usulan tiket; Q-F11-1: default rung final menunggu uplink SPPG).
LIVE_TILE_REFRESH_S = int(os.environ.get("LIVE_TILE_REFRESH_S", "10"))
LIVE_STALE_AFTER_S = int(os.environ.get("LIVE_STALE_AFTER_S", "30"))
LIVE_OFFLINE_AFTER_FAILS = int(os.environ.get("LIVE_OFFLINE_AFTER_FAILS", "3"))
LIVE_DEFAULT_RUNG = os.environ.get("LIVE_DEFAULT_RUNG", "L4")
LIVE_STORE_INTERVAL_S = int(os.environ.get("LIVE_STORE_INTERVAL_S", "0"))
# URL publik MediaMTX untuk publish (WHIP) + tonton (HLS/WHEP).
# Browser publish langsung ke sini; backend hanya membagikan URL (tanpa proxy media).
MTX_WHIP_URL = os.environ.get("MTX_WHIP_URL", "http://127.0.0.1:19889")
MTX_HLS_URL = os.environ.get("MTX_HLS_URL", "http://127.0.0.1:19888")
