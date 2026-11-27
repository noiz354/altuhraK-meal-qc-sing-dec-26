"""Konfigurasi tunggal — semua nilai dari env.

Provider inferensi: **aivokey** ([OI]-compatible) — ADR-0008, menggantikan Vultr (ADR-0001).
Model ID diverifikasi lewat `GET /v1/models` pada 2026-11-27 (245 model).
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
# Nilai kosong = fitur yang bergantung padanya harus menolak jalan, bukan diam-diam
# memakai model yang tidak ada. Lihat Q-AIVOKEY1..3 di work log.
EMBED_MODEL = os.environ.get("EMBED_MODEL", "")      # KOSONG: tidak ada model embedding
RERANK_MODEL = os.environ.get("RERANK_MODEL", "")    # KOSONG: tidak ada model rerank
TTS_MODEL = os.environ.get("TTS_MODEL", "")          # KOSONG: tidak ada model TTS
ROUTER_MODEL = os.environ.get("ROUTER_MODEL", "")    # KOSONG: tidak ada decision router

# Persistensi — default SQLite untuk dev/test; deploy: DATABASE_URL Managed PostgreSQL (P2).
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///kitchen-qc.db")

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
ALLOWED_UPLOAD_EXTS = {"jpg", "jpeg", "png", "heic"}   # F01 FR-1 (415 bila di luar ini)
ALLOWED_AUDIO_EXTS = {"ogg", "wav", "m4a"}             # F03 FR-1, maks 120 dtk
MAX_AUDIO_SECONDS = int(os.environ.get("MAX_AUDIO_SECONDS", "120"))  # F03 FR-1
HMAC_TOLERANCE_S = 300  # P3 anti-replay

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
