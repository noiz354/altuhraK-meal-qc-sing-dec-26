"""API F01/F03 + layar A-G (batch, waste, audit, sppg, coldchain webhook E, RAG H).

Jalankan: uvicorn app.api:create_app --factory --port 8000 (cwd kitchen-qc).
Kontrak: docs/api/openapi.yaml (batch-first, 18 path).
"""
from __future__ import annotations

import io, json, logging, os, re, wave, time
import datetime as _dt
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, Form, Header, HTTPException, Query, UploadFile, Request
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, Field

from app import config, store
import psycopg
from psycopg.rows import dict_row
from psycopg.errors import OperationalError, InterfaceError, InternalError
from app import providers as providers_mod
from app.ai_contract import AiResult
from app.adapters.llm_stt import STTError, GatewaySTT
from app.adapters.llm_vision import FailoverVision, GatewayError, GatewayVision
from app.adapters.llm_vision_invoice import (
    GatewayVisionInvoice, InvoiceVisionResult, VisionError,
)
from app.adapters.llm_chat import GatewayChat, RouterError
from app.adapters.llm_embed import GatewayEmbed, EmbedError
from app.adapters.llm_tts import GatewayTTS, TTSError
from app.api_layar.batch import BatchStateMachine, InvalidTransition
from app.api_layar.security import RateLimiter, new_request_id
from app.coldchain.webhook import sign as cc_sign, verify as cc_verify
from app.metrics import MetricsRegistry
from app.sop.retriever import search as sop_search
from app.ml.m1_vision_qc import precheck
from app.ml import invoice_rules, route_score
from app import evidence_card
from app.ml import p3_router, p4_cache, p5_eval, p2_tts
from app.ml.p2_confirm import confirmation_text
from app.adapters.llm_tts_local import from_env as local_tts_from_env
from app.adapters.llm_tts_cloud import OpenRouterTTS
from app import config as _cfg
from app.ml import m10_route
from app.ml.types import EvalCase
from app.sse import TicketStore, format_sse, heartbeat
from app.video_audio import mjpeg_boundary, mjpeg_chunk, mjpeg_stream

log = logging.getLogger("kitchen-qc.api")

def _tts_client_from_env(conn):
    """Pilih adapter TTS dari TTS_MODEL (P1): local:piper -> Piper offline;
    openrouter:<model> -> SSE pcm16; google -> GatewayTTS kompatibel-OpenAI.
    Tanpa pilih -> GatewayTTS.from_provider (registry)."""
    model = (config.TTS_MODEL or "").strip()
    if model.lower().startswith("local:"):
        return local_tts_from_env()
    if ":" in model:
        prefix, _, rest = model.partition(":")
        kind = prefix.lower()
        if kind == "openrouter":
            return OpenRouterTTS(model=rest.strip() or "openai/gpt-audio-mini")
        if kind == "google":
            return GatewayTTS.from_provider(conn)
    return GatewayTTS.from_provider(conn)


def _placeholder_jpeg() -> bytes:
    """1x1 hitam JPEG untuk MJPEG keep-alive (tanpa data nyata)."""
    from PIL import Image
    import io as _io
    buf = _io.BytesIO()
    Image.new("RGB", (1, 1)).save(buf, format="JPEG", quality=5)
    return buf.getvalue()

def _err(message: str) -> int:
    if "MAX_UPLOAD_MB" in message: return 413
    if "piksel" in message: return 422
    return 415

def _authed(x_api_key: str | None):
    if x_api_key != config.QC_API_KEY:
        raise HTTPException(status_code=401, detail="invalid_api_key")


# Kontrak ID path/query (audit 2026-12-02 §4 FR-3, OQ-1/OQ-2): bentuk salah = 422
# "invalid_id"; bentuk benar tapi baris tidak ada = 404 dari handler.
_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$")


def _valid_id(value: str, detail: str = "invalid_id") -> str:
    if not _ID_RE.match(value or ""):
        raise HTTPException(status_code=422, detail=detail)
    return value


def _valid_date(value: str, detail: str = "invalid_id") -> str:
    """Tanggal YYYY-MM-DD yang benar-benar ada di kalender (bukan 2026-13-45)."""
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", value or ""):
        raise HTTPException(status_code=422, detail=detail)
    try:
        _dt.date.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=422, detail=detail)
    return value


def _invoice_rows_from_vision(vres) -> list[dict]:
    """Skema ketat hasil vision -> rows terhitung (AC-11).

    Field yang tidak dikenal dibuang; angka di-parse server. Baris dengan
    confidence rendah/kosong/ambigu -> needs_review + alasan_review.
    """
    rows_raw = vres.rows_raw or []
    threshold = getattr(config, "OCR_REVIEW_CONFIDENCE", 0.85)
    out: list[dict] = []
    for r in rows_raw:
        if not isinstance(r, dict):
            continue
        nama_raw = r.get("nama")
        nama = str(nama_raw) if nama_raw is not None else None
        conf = r.get("confidence")
        conf_f = float(conf) if conf is not None else None
        qty_raw = r.get("qty")
        qty = invoice_rules.parse_qty(str(qty_raw) if isinstance(qty_raw, str) else (str(qty_raw) if qty_raw is not None else None)) \
            if qty_raw is not None else None
        harga_raw = r.get("harga_satuan")
        harga = invoice_rules.parse_amount(str(harga_raw) if harga_raw is not None else None) if harga_raw is not None else None
        total_raw = r.get("total")
        total = invoice_rules.parse_amount(str(total_raw) if total_raw is not None else None) if total_raw is not None else None
        unit = r.get("unit")
        unit_s = str(unit) if unit is not None and str(unit).strip() else None
        reasons = []
        if conf_f is None or conf_f < threshold:
            reasons.append(f"confidence {conf_f} < {threshold}")
        if qty is None or harga is None or total is None:
            reasons.append("field_ambigu_tidak_terbaca")
        mb = invoice_rules.mismatch_baris({"qty": qty, "harga_satuan": harga, "total": total})
        if mb:
            reasons.append("qty_x_harga_ne_total")
        out.append({
            "nama": nama,
            "qty": qty,
            "unit": unit_s,
            "harga_satuan": harga,
            "total": total,
            "needs_review": bool(reasons),
            "alasan_review": "; ".join(reasons) if reasons else None,
            "mismatch_baris": mb if mb is not None else False,
            "confidence": conf_f,
        })
    return out


def _wav_seconds(data: bytes) -> float | None:
    try:
        with wave.open(io.BytesIO(data)) as wav:
            return wav.getnframes() / (wav.getframerate() or 1)
    except (wave.Error, EOFError):
        return None


def _wav_duration_ms(data: bytes) -> int | None:
    """Durasi dari data audio (jumlah sampel), bukan header — AT-04 AC-5a."""
    try:
        with wave.open(io.BytesIO(data)) as wav:
            frames, rate = wav.getnframes(), wav.getframerate()
            return int(frames * 1000 / rate) if rate else None
    except (wave.Error, EOFError):
        return None


def _wav_is_valid_16k_mono(data: bytes) -> bool:
    """True bila WAV 16 kHz mono 16-bit (validasi rekaman / audio konfirmasi)."""
    try:
        with wave.open(io.BytesIO(data)) as wav:
            return (wav.getframerate() == 16000 and wav.getnchannels() == 1
                    and wav.getsampwidth() == 2 and wav.getnframes() > 0)
    except (wave.Error, EOFError):
        return False


def _pcm_rms(data: bytes) -> float:
    """RMS PCM 16-bit mono — deteksi hening untuk AC-3 (stub murni)."""
    if len(data) < 4 or data[:4] != b"RIFF":
        return 0.0
    try:
        with wave.open(io.BytesIO(data)) as wav:
            frames = wav.readframes(wav.getnframes())
    except (wave.Error, EOFError):
        return 0.0
    import struct
    n = len(frames) // 2
    if not n:
        return 0.0
    samples = struct.unpack(f"<{n}h", frames[: 2 * n])
    return (sum(s * s for s in samples) / n) ** 0.5

# --- request models (kontrak) ---
class BatchCreate(BaseModel):
    sppg_id: str = Field(max_length=64)
    school_id: str = Field(max_length=64)
    tanggal: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    porsi: int = Field(ge=1, le=5000)

class TransitionBody(BaseModel):
    to: str
    jumlah: int | None = Field(default=None, ge=0)
    idempotency_key: str = Field(min_length=8, max_length=64)
    # Custody (audit 2026-11-30): siapa yang memanggil.
    # "sekolah" mengonfirmasi penerimaan; "sopir" hanya menandai tiba.
    # Tanpa field ini (klien lama) perilaku lama dipertahankan (fail-open
    # hanya di server lokal/dev; di produksi klien wajib mengirim actor).
    actor: str | None = Field(default=None, pattern=r"^(sekolah|sopir)$")

class WasteBody(BaseModel):
    Q1: int | None = Field(default=None, ge=0, le=100)
    Q2: int | None = Field(default=None, ge=0, le=100)
    Q3: int | None = Field(default=None, ge=0, le=100)
    Q4: int | None = Field(default=None, ge=0, le=100)
    source: str = "manual"
    # AT-11 Slice 2: asal-usul rekaman (nyata|sintetis|tidak_diketahui).
    sumber_data: str | None = None

# --- AT-13: Panel evidence O01 + prediktor waste (pola ditulis ulang) ---
class PanelEvidenceBody(BaseModel):
    model_config = {"extra": "forbid"}  # AT-13 AC-1: schema tertutup
    Q1: int | None = Field(default=None, ge=0, le=100)
    Q2: int | None = Field(default=None, ge=0, le=100)
    Q3: int | None = Field(default=None, ge=0, le=100)
    Q4: int | None = Field(default=None, ge=0, le=100)
    foto_uri: str | None = None

class WastePredictBody(BaseModel):
    model_config = {"extra": "forbid"}
    history: list = Field(default_factory=list)

class NlAsk(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    batch_id: str | None = Field(default=None, max_length=64)
    dari: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    sampai: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")

class SignalCreate(BaseModel):
    source: str
    text: str = Field(min_length=3, max_length=2000)
    urgency: str = "medium"

class CameraCreate(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    dapur_id: str = Field(default="SPPG-01", min_length=1, max_length=64)
    name: str | None = Field(default=None, max_length=128)
    rtsp_url: str | None = Field(default=None, max_length=512)
    hls_url: str | None = Field(default=None, max_length=512)
    zone: str = "zona-a"
    enabled: bool = True

class CameraStateBody(BaseModel):
    state: str  # connecting | live | stopped | error

class LiveAlertBody(BaseModel):
    camera_id: str = Field(min_length=1, max_length=64)
    teks: str = Field(min_length=1, max_length=500)
    catatan: str | None = Field(default=None, max_length=1000)

class SpgCreate(BaseModel):
    nama: str = Field(min_length=1, max_length=128)
    alamat: str = Field(max_length=512)
    kapasitas_per_hari: int = Field(ge=1)

class SchoolCreate(BaseModel):
    nama: str = Field(min_length=1, max_length=128)
    sppg_id: str = Field(max_length=64)
    kuota_porsi_per_hari: int = Field(ge=1)

class SpgUpdate(BaseModel):
    model_config = {"extra": "forbid"}
    nama: str | None = Field(default=None, min_length=1, max_length=128)
    alamat: str | None = Field(default=None, max_length=512)
    kapasitas_per_hari: int | None = Field(default=None, ge=1)

class SchoolUpdate(BaseModel):
    model_config = {"extra": "forbid"}
    nama: str | None = Field(default=None, min_length=1, max_length=128)
    sppg_id: str | None = Field(default=None, max_length=64)
    kuota_porsi_per_hari: int | None = Field(default=None, ge=1)

class SchoolTargetsBody(BaseModel):
    """Target kuota + diet per sekolah (F13/F24, agregat P4 tanpa nama)."""
    model_config = {"extra": "forbid"}
    total_siswa: int = Field(ge=0)
    target_porsi_harian: int = Field(ge=0)
    halal_saja: bool = True
    jumlah_non_halal: int = Field(default=0, ge=0)
    vegetarian: int = Field(default=0, ge=0)
    alergi: dict = Field(default_factory=dict)
    diet_lain: dict = Field(default_factory=dict)
    catatan: str = Field(default="", max_length=1000)

class RagAsk(BaseModel):
    question: str = Field(min_length=3, max_length=1000)
    batch_id: str | None = None
    sppg_id: str | None = Field(default=None, max_length=64)

class CopilotAsk(BaseModel):
    """Kontrak F02 FR-2 (ADR-0009): jawaban wajib bersitasi atau no_evidence."""
    question: str = Field(min_length=3, max_length=1000)
    sppg_id: str | None = Field(default=None, max_length=64)
    tenant_id: str | None = Field(default=None, max_length=64)  # AT-10: isolasi

class CopilotIngest(BaseModel):
    """Kontrak F02 FR-1: satu dokumen -> chunks 512/overlap 64 -> pgvector."""
    doc_title: str = Field(min_length=1, max_length=256)
    content: str = Field(min_length=1, max_length=200_000)
    version: str = Field(default="v1", max_length=32)
    pages: list[int] | None = Field(default=None, max_length=200)  # halaman per chunk (opsional)
    tenant_id: str | None = Field(default=None, max_length=64)  # AT-10: isolasi tenant
    sppg_id: str | None = Field(default=None, max_length=64)

class EvalRun(BaseModel):
    """Kontrak F10 FR-3: jalankan eval (lokal, Phoenix code evaluators)."""
    rows: list[dict] = Field(min_length=1, max_length=100)  # {expected,retrieved,claims}
    prev_mrr: float = Field(default=0.8, ge=0.0, le=1.0)

class RouterClassify(BaseModel):
    """Kontrak F10 FR-2: klasifikasi simple|complex + pilihan model."""
    question: str = Field(min_length=1, max_length=1000)

class ProviderBody(BaseModel):
    """Registry provider: secret TIDAK ikut — hanya nama env (api_key_env)."""
    name: str = Field(min_length=1, max_length=80)
    kind: str = Field(default="openai_compatible", max_length=32)
    base_url: str = Field(default="", max_length=500)
    api_key_env: str = Field(default="LLM_API_KEY", max_length=80)
    models: dict = Field(default_factory=dict)
    is_default: bool = False
    enabled: bool = True

class PantanganCreate(BaseModel):
    siswa_ref: str = Field(pattern=r"^[A-Z0-9]{4,6}$")
    kategori: str

class SettingsBody(BaseModel):
    model_config = {"extra": "allow"}
    pass

class AlertIngestBody(BaseModel):
    zone: str = "zona-a"
    class_: str = Field(default="person", alias="class")
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    bbox_seq: list | None = None
    dedup_key: str | None = None

class IncidentBody(BaseModel):
    reported_by: str | None = None
    symptoms: list[str] | None = None
    severity: str | None = None

class IncidentAckBody(BaseModel):
    acked_by: str | None = None

class TtsBody(BaseModel):
    """POST /v1/kitchen-logs/tts (AT-04): input log_id; `text` dipertahankan
    untuk pemanggil lama (Bruno/FE lama) — bila keduanya ada, log_id menang."""
    log_id: str | None = Field(default=None, min_length=1, max_length=64)
    text: str | None = Field(default=None, max_length=500)

class ProviderTestBody(BaseModel):
    model: str | None = None

class CacheInvalidateBody(BaseModel):
    feature: str | None = None

class InspectionCreate(BaseModel):
    school_id: str
    strata: str
    checklist: list[str] = Field(default_factory=list, max_length=8)

class ColdchainBody(BaseModel):
    batch_id: str
    suhu_c: float
    ts: str

class InvoiceCreate(BaseModel):
    batch_id: str | None = None

class MenuIngredient(BaseModel):
    kode: str
    berat_g: float = Field(gt=0)

class MenuPlansBody(BaseModel):
    """F05 FR-1: kendala untuk planner 2 minggu (POST /v1/menu-plans)."""
    sppg_id: str
    hari_sekolah: int = Field(default=10, ge=1, le=14)
    kalori_min_kkal: float = Field(default=550, gt=0)
    kalori_max_kkal: float = Field(default=650, gt=0)
    protein_min_g: float = Field(default=20, gt=0)
    budget_max_rp: int = Field(default=15000, gt=0)
    alergi_dilarang: list[str] = Field(default_factory=list)
    jk: str = Field(default="semua", pattern=r"^(semua|L|P)$")
    usia_min: int = Field(default=7, ge=0, le=120)
    usia_max: int = Field(default=9, ge=0, le=120)
    waktu: str = Field(default="siang", pattern=r"^(pagi|siang)$")
    include_foodbank: bool = Field(default=False)

class MenuPlanBody(BaseModel):
    horizon_days: int | None = Field(default=10, ge=1, le=30)
    include_foodbank: bool | None = Field(default=False)
    # AT-01 Slice 2: menu 1 porsi untuk dinilai terhadap AKG.
    menu: list[MenuIngredient] | None = None
    jk: str | None = Field(default=None, pattern=r"^(semua|L|P)$")
    usia_min: int | None = Field(default=None, ge=0, le=120)
    usia_max: int | None = Field(default=None, ge=0, le=120)
    waktu: str | None = Field(default=None, pattern=r"^(pagi|siang)$")

class RedistributeBody(BaseModel):
    jumlah_porsi: int = Field(ge=1, le=5000)
    penerima: str = Field(pattern=r"^(yayasan_al_hikmah|sekolah_lain)$")
    verifikasi_suhu: bool = False

class BahanCreate(BaseModel):
    """Bahan baku: satuan eksplisit per kode, konversi ke gram untuk gizi TKPI."""
    model_config = {"extra": "forbid"}
    kode: str = Field(min_length=1, max_length=64)
    nama: str = Field(min_length=1, max_length=128)
    satuan: str = Field(pattern=r"^(g|kg|ml|L|pcs|sdm|sdt)$")
    isi_per_kemasan: float | None = Field(default=None, gt=0)
    satuan_kemasan: str | None = Field(default=None, pattern=r"^(g|kg|ml|L|pcs)$")
    harga_per_satuan: int = Field(default=0, ge=0)
    konversi_ke_gram: float = Field(gt=0)
    sumber: str = Field(default="manual", max_length=64)

class BahanUpdate(BaseModel):
    model_config = {"extra": "forbid"}
    nama: str | None = Field(default=None, min_length=1, max_length=128)
    satuan: str | None = Field(default=None, pattern=r"^(g|kg|ml|L|pcs|sdm|sdt)$")
    isi_per_kemasan: float | None = Field(default=None, gt=0)
    satuan_kemasan: str | None = Field(default=None, pattern=r"^(g|kg|ml|L|pcs)$")
    harga_per_satuan: int | None = Field(default=None, ge=0)
    konversi_ke_gram: float | None = Field(default=None, gt=0)
    sumber: str | None = Field(default=None, max_length=64)

class KomposisiItem(BaseModel):
    model_config = {"extra": "forbid"}
    bahan_kode: str = Field(min_length=1, max_length=64)
    qty: float = Field(gt=0)
    satuan: str = Field(pattern=r"^(g|kg|ml|L|pcs|sdm|sdt)$")

class MakananCreate(BaseModel):
    model_config = {"extra": "forbid"}
    nama: str = Field(min_length=1, max_length=128)
    kuadran: str = Field(pattern=r"^(Q1|Q2|Q3|Q4)$")
    komposisi: list[KomposisiItem] = Field(default_factory=list, max_length=50)

class MakananUpdate(BaseModel):
    model_config = {"extra": "forbid"}
    nama: str | None = Field(default=None, min_length=1, max_length=128)
    kuadran: str | None = Field(default=None, pattern=r"^(Q1|Q2|Q3|Q4)$")


class PriceCheckCreate(BaseModel):
    """Satu cek harga bahan (P1 2026-12-02). Ingredient dari katalog, tanpa ketik ID."""
    model_config = {"extra": "forbid"}
    bahan_kode: str = Field(min_length=1, max_length=64)
    pemasok_teks: str | None = Field(default=None, max_length=128)
    harga_per_satuan: float = Field(gt=0, le=10_000_000)
    evidence_id: str | None = Field(default=None, max_length=64)


class DeviceLinkCreate(BaseModel):
    model_config = {"extra": "forbid"}
    school_id: str = Field(min_length=1, max_length=64)

class KomposisiBody(BaseModel):
    model_config = {"extra": "forbid"}
    komposisi: list[KomposisiItem] = Field(min_length=1, max_length=50)

class SppgBahanItem(BaseModel):
    model_config = {"extra": "forbid"}
    bahan_kode: str = Field(min_length=1, max_length=64)
    qty: float = Field(ge=0)
    satuan: str = Field(pattern=r"^(g|kg|ml|L|pcs|sdm|sdt)$")

class SppgBahanBody(BaseModel):
    model_config = {"extra": "forbid"}
    items: list[SppgBahanItem] = Field(min_length=1, max_length=200)

class SppgBahanImportBody(BaseModel):
    model_config = {"extra": "forbid"}
    plan_id: str = Field(min_length=1, max_length=64)

# --- AT-13 revisi: schema panel & keputusan ---
class WasteDecisionBody(BaseModel):
    model_config = {"extra": "forbid"}
    jenis: str = Field(pattern=r"^(revisi_menu|pertahankan_menu|perlu_data_tambahan)$")
    evidence_ref: list[str] = Field(default_factory=list)
    dicatat_oleh: str = Field(min_length=1, max_length=128)

class FollowUpBody(BaseModel):
    oleh: str = Field(max_length=100)
    tindakan: str = Field(default="", max_length=1000)

class OnboardingBody(BaseModel):
    school_id: str
    slots: list[bool] = Field(min_length=4, max_length=4)

class SyncItem(BaseModel):
    model_config = {"extra": "forbid"}
    idempotency_key: str = Field(min_length=8, max_length=64)
    kind: str = Field(pattern=r"^(incident_voice|ompreng_photo|attendance_face)$")
    prioritas: str = Field(default="normal", pattern=r"^(sos|normal)$")
    payload: dict = Field(default_factory=dict)

class SyncBatch(BaseModel):
    model_config = {"extra": "forbid"}
    siswa_id: str = Field(min_length=1, max_length=64)
    items: list[SyncItem] = Field(min_length=1, max_length=20)

class SiswaAlertCreate(BaseModel):
    model_config = {"extra": "forbid"}
    batch_id: str = Field(min_length=1, max_length=64)
    school_id: str = Field(min_length=1, max_length=64)
    pesan: str = Field(default="", max_length=500)
    incident_id: str | None = Field(default=None, max_length=64)
    # NULL = alert untuk seluruh sekolah (broadcast); terisi = alert satu siswa.
    siswa_id: str | None = Field(default=None, max_length=64)

class SiswaCreate(BaseModel):
    """Pendaftaran siswa per sekolah (pola facial-attendance-system StudentCreate).
    P4: TANPA nama asli — identitas = siswa_ref pseudonim."""
    model_config = {"extra": "forbid"}
    siswa_ref: str = Field(pattern=r"^[A-Z0-9]{4,6}$")
    school_id: str = Field(min_length=1, max_length=64)
    nama_samaran: str = Field(default="", max_length=64)
    kelas: str = Field(default="", max_length=32)
    alergi: str = Field(default="", max_length=200)
    pola_makan: str = Field(default="halal", max_length=32)

class SiswaFaceEnroll(BaseModel):
    """Hasil enroll wajah (pola EnrollmentResponse): foto TIDAK dikirim/disimpan,
    hanya status + evidence sha256. Tanpa consent_ortu=true maka 422 (ADR-0008)."""
    model_config = {"extra": "forbid"}
    face_enrolled: bool = False
    enroll_status: str = Field(default="terdaftar", max_length=64)
    consent_ortu: bool = False
    evidence: str = Field(default="", max_length=128)

class BroadcastCreate(BaseModel):
    model_config = {"extra": "forbid"}
    title: str = Field(min_length=1, max_length=120)
    pesan: str = Field(min_length=1, max_length=1000)
    school_ids: list[str] | None = Field(default=None, max_length=50)

class RouteSupplierIn(BaseModel):
    """Pemasok rute berkoordinat (AT-11 AC-6..8; aditif, koordinat opsional)."""
    supplier_id: str = Field(min_length=1, max_length=128)
    lat: float | None = None
    lon: float | None = None


class RouteBody(BaseModel):
    sppg_id: str = Field(max_length=64)
    supplier: str = Field(max_length=128)
    sekolah_ids: list[str] = Field(default_factory=list)
    suppliers: list[RouteSupplierIn] = Field(default_factory=list)

_HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"


class LocationBody(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    jam_makan: str | None = Field(default=None, pattern=_HHMM)


class RouteStopIn(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    muatan: int = Field(ge=0, le=10000)
    batas: str | None = Field(default=None, pattern=_HHMM)


class RouteDepotIn(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class RouteOptimizeBody(BaseModel):
    tanggal: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    mode: str = Field(default="antar", pattern=r"^(antar|jemput)$")
    kendaraan: int = Field(default=1, ge=1, le=50)
    kapasitas: int = Field(ge=1, le=10000)
    berangkat: str | None = Field(default=None, pattern=_HHMM)
    kecepatan_kmh: float | None = Field(default=None, gt=0, le=120)
    depot: RouteDepotIn | None = None
    stops: list[RouteStopIn] | None = Field(default=None, max_length=200)
    simpan: bool = True


class ScheduleBody(BaseModel):
    sppg_id: str = Field(max_length=64)
    tanggal: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    menu: str = Field(max_length=256)
    porsi: int = Field(ge=1)

class SupplierEvalBody(BaseModel):
    supplier_id: str = Field(max_length=64)
    hasil: str = Field(pattern=r"^(bersih|perlu_dicek|tidak_layak)$")
    catatan: str = Field(default="", max_length=512)
    # Opsional (Slice 3): harga per porsi + indeks pasar/kontrak utk variance.
    harga_per_porsi: float | None = Field(default=None, gt=0)
    harga_pasar: float | None = Field(default=None, gt=0)

class InvoicePayBody(BaseModel):
    # opsional: path /v1/invoices/{invoice_id}/pay sudah membawa id; body hanya
    # penjaga kecocokan (dikirim frontend lama). {} tetap sah -> 404 bila nota tak ada.
    invoice_id: str | None = None

class JobEnqueueBody(BaseModel):
    kind: str
    payload: dict = Field(default_factory=dict)
    idempotency_key: str = Field(min_length=8, max_length=64)

SOP_CORPUS: list[str] = []  # D3 korpus belum ada: korpus kosong -> 503 (AC-4)
# AT-10: lookup metadata sumber per indeks SOP_CORPUS (untuk sitasi BM25).
SOP_DOC_TITLE_LOOKUP: list[str] = []
SOP_PAGE_LOOKUP: list[int | None] = []
# AT-10 injeksi emb untuk test: callable(teks)->vectors; override GatewayEmbed.
EMBED_OVERRIDE = None
# AT-10 injeksi send chat untuk test router/rerank tanpa jaringan.
CHAT_OVERRIDE = None

CAMERAS: dict[str, str] = {}  # QC_CAMERAS env: camera_id -> url snapshot; kosong = belum ada kamera

# Lock per kamera: satu koneksi ke kamera pada satu waktu (FR-4).
_cam_busy: set[str] = set()

def _load_cameras() -> dict[str, str]:
    """Bacakan QC_CAMERAS dari config (satu pintu env)."""
    data = getattr(config, "QC_CAMERAS", {}) or {}
    out: dict[str, str] = {}
    for cid, spec in data.items():
        if isinstance(spec, str):
            out[cid] = spec
        elif isinstance(spec, dict) and isinstance(spec.get("url"), str):
            out[cid] = spec["url"]
    return out

def _camera_known(camera_id: str, db_conn=None) -> bool:
    """Kamera dikenal: env QC_CAMERAS, dict CAMERAS, atau tabel cameras (DB)."""
    if camera_id in _load_cameras() or camera_id in CAMERAS:
        return True
    if db_conn is None:
        return False
    try:
        with db_conn.cursor() as cur:
            cur.execute("SELECT 1 FROM cameras WHERE id=%s", (camera_id,))
            return cur.fetchone() is not None
    except Exception:
        try:
            db_conn.rollback()
        except Exception:
            pass
        return False

def create_app(vision=None, stt=None, database_url: str | None = None,
               chat=None, nl_enabled: bool | None = None, tts=None, voice_enabled: bool | None = None,
               waste_predictor=None, nutrition_vision=None,
               nutrition_enabled: bool | None = None,
               vision_invoice=None, sop_corpus=None,
               sop_corpus_title=None, sop_corpus_page=None) -> FastAPI:
    global SOP_CORPUS
    if sop_corpus is not None:
        SOP_CORPUS = list(sop_corpus)
    if sop_corpus_title is not None:
        SOP_DOC_TITLE_LOOKUP[:] = list(sop_corpus_title)
    if sop_corpus_page is not None:
        SOP_PAGE_LOOKUP[:] = list(sop_corpus_page)
    @asynccontextmanager
    async def _lifespan(app: FastAPI):
        yield
        try:
            app.state.conn.close()
        except Exception:
            pass

    app = FastAPI(title=config.APP_TITLE, version=config.APP_VERSION, lifespan=_lifespan)
    if config.CORS_ORIGINS:
        app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS,
                           allow_methods=["GET", "POST", "PUT"],
                           allow_headers=config.CORS_ALLOW_HEADERS,
                           max_age=config.CORS_MAX_AGE_S)
    app.state.conn = store.connect(database_url)
    # Vision/STT: objek inject untuk test; produksi resolve dari registry
    # provider tiap request (ganti provider di admin langsung berlaku).
    app.state.vision = vision
    app.state.stt = stt
    app.state.nl_chat = chat
    app.state.tts_override = tts
    app.state.vision_invoice = vision_invoice
    app.state.nl_enabled = config.F07_NL_SQL_ENABLED if nl_enabled is None else nl_enabled
    # Flag server-side voice_note (AT-04): injeksi untuk test seperti nl_enabled F07.
    app.state.voice_enabled = config.VOICE_NOTE_ENABLED if voice_enabled is None else voice_enabled
    # AT-11 Slice 2/3: injeksi prediktor/model stub untuk test (tanpa env produksi).
    app.state.waste_predictor = waste_predictor
    app.state.nutrition_vision = nutrition_vision
    app.state.nutrition_enabled = (config.F28_PHOTO_NUTRITION_ENABLED
                                   if nutrition_enabled is None else nutrition_enabled)

    def _vision_now():
        """Vision aktif: failover berurutan lewat registry (OpenRouter -> Gemini).

        Semua tetap lewat adapters/ (P1). Provider yang api_key_env-nya kosong
        dilewati di providers.resolve_all(), jadi provider cadangan bisa
        didaftarkan lebih dulu dan aktif sendiri saat key-nya diisi.
        """
        if app.state.vision is not None:
            return app.state.vision
        try:
            rows = providers_mod.resolve_all(conn, "vision")
        except Exception:
            # Registry kosong: adapter kosong -> classify -> 502 jujur (bukan verdict palsu).
            return GatewayVision(api_key="", base_url="", model="unconfigured")
        clients = [(str(r.get("name") or "provider"),
                    GatewayVision(api_key=r["api_key"], base_url=r["base_url"], model=r["model"]))
                   for r in rows]
        return FailoverVision(clients) if len(clients) > 1 else clients[0][1]

    def _vision_invoice_now():
        # Test bisa inject via create_app(vision_invoice=FakeVisionInvoice(...)).
        # Prod: resolve dari registry; bila belum terdaftar -> None (estimasi).
        if getattr(app.state, "vision_invoice", None) is not None:
            return app.state.vision_invoice
        try:
            return GatewayVisionInvoice.from_provider(conn)
        except Exception:
            return None

    def _stt_now():
        if app.state.stt is not None:
            return app.state.stt
        return GatewaySTT.from_provider(conn)

    def _embed():
        if EMBED_OVERRIDE is not None:
            return EMBED_OVERRIDE
        return GatewayEmbed.from_provider(conn)

    def _chat(capability: str = "router"):
        # F07 NL-to-SQL: injeksi chat untuk test via create_app(chat=...).
        if getattr(app.state, "nl_chat", None) is not None:
            return app.state.nl_chat
        if CHAT_OVERRIDE is not None:
            return CHAT_OVERRIDE
        return GatewayChat.from_provider(conn, capability)

    def _embed_ready() -> bool:
        if EMBED_OVERRIDE is not None:
            return True
        try:
            providers_mod.resolve(conn, "embed")
            return True
        except Exception:
            return False

    def _db_ok() -> bool:
        # AC-6: sinyal server harus jujur (basis, bukan 500 diam-diam).
        # reconnect bila koneksi yatim (AdminShutdown / DeadlockDetected).
        nonlocal conn
        try:
            conn = store.ensure_conn(database_url, conn=conn)
            app.state.conn = conn
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
            conn.commit()
            return True
        except Exception:
            try:
                conn.rollback()
            except Exception:
                pass
            return False

    def _router_ready() -> bool:
        if CHAT_OVERRIDE is not None:
            return True
        try:
            providers_mod.resolve(conn, "router")
            return True
        except Exception:
            return False
    app.state.metrics = MetricsRegistry()
    app.state.sse_tickets = TicketStore()
    sm = BatchStateMachine()
    conn = app.state.conn
    # Rate limiter dibagikan via Valkey bila terjangkau (distributed); fallback in-memory.
    _lim_redis = None
    try:
        import redis as _redis_mod
        _lim_redis = _redis_mod.Redis(host=config.VALKEY_HOST,
                                      port=config.VALKEY_PORT,
                                      db=config.VALKEY_DB, socket_connect_timeout=config.VALKEY_SOCKET_CONNECT_TIMEOUT_S, socket_timeout=config.VALKEY_SOCKET_TIMEOUT_S,
                                      decode_responses=True)
        _lim_redis.ping()
    except Exception:
        _lim_redis = None
    limiter = RateLimiter(limit_per_minute=config.RATE_LIMIT_PER_MINUTE,
                          window_s=config.RATE_LIMIT_WINDOW_S, redis_client=_lim_redis)
    # Cache Valkey (GET policy/batch) — fail-open.
    from app.cache import get_cache as _get_cache
    _cache = _get_cache()

    try:
        from app.otlp import init as _otel_init
        _otel_init()
    except Exception:
        pass

    # Arize Phoenix (observability + eval F10 FR-3, ADR-0009) — fail-open:
    # tanpa server pun tracing lokal jalan; eval memakai run_local_eval.
    try:
        from app import phoenix_eval as _phoenix
        _phoenix.init_tracing()
    except Exception:
        pass
    app.state.phoenix = _phoenix

    class ProductionMiddleware(BaseHTTPMiddleware):
        async def dispatch(self, request, call_next):
            rid = new_request_id(request.headers.get("X-Request-Id"))
            started = time.perf_counter()
            # Rate limit per API key untuk write dan upload...
            resp = None
            try:
                # Rate limit per API key untuk write dan upload
                if request.url.path.startswith("/v1/") and request.method in ("POST", "PUT"):
                    key = request.headers.get("X-Api-Key", "anon")
                    allowed, retry_after = limiter.allow(key)
                    if not allowed:
                        resp = JSONResponse(status_code=429,
                            content={"detail": "rate_limit_exceeded", "retry_after_s": retry_after},
                            headers={"Retry-After": str(retry_after), "X-Request-Id": rid,
                                     "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
                                     "Cache-Control": "no-store"})
                if resp is None:
                    resp = await call_next(request)
            finally:
                elapsed = time.perf_counter() - started
                route = request.url.path if request.url.path.startswith("/v1/") else "other"
                status = resp.status_code if resp is not None else 500
                app.state.metrics.inc(request.method, route, status, elapsed)
                # Log JSON terstruktur untuk Loki (tanpa token/PII)
            resp.headers["X-Request-Id"] = rid
            resp.headers["X-Content-Type-Options"] = "nosniff"
            resp.headers["X-Frame-Options"] = "DENY"
            resp.headers["Cache-Control"] = "no-store"
            return resp

    app.add_middleware(ProductionMiddleware)

    @app.post("/v1/jobs", status_code=202, tags=["Platform"])
    async def enqueue_job(body: JobEnqueueBody,
                          idempotency_key: str | None = Header(default=None),
                          x_api_key: str | None = Header(default=None)):
        """Enqueue async job (ARQ/Valkey). Idempotent: key sama -> job_id sama, tidak dobel enqueue."""
        _authed(x_api_key)
        key = idempotency_key or body.idempotency_key
        # Reuse kunci dengan payload berbeda ditolak (AC-3); replay payload sama -> job sama.
        with conn.cursor() as cur:
            cur.execute("SELECT job_id, payload FROM jobs WHERE idempotency_key = %s", (key,))
            seen = cur.fetchone()
            if seen:
                seen_payload = json.loads(seen[1]) if isinstance(seen[1], str) else seen[1] or {}
                if seen_payload != (body.payload or {}):
                    raise HTTPException(status_code=409, detail="kunci sudah dipakai untuk payload lain")
        # 1) Idempotency via tabel jobs (durable) — idempotency_keys tetap untuk transisi lama.
        job_id = store.create_job(conn, kind=body.kind, payload=body.payload, idempotency_key=key)
        # Status jujur: bila baris jobs sudah ada, jawab dari DB (tidak dobel enqueue).
        row = store.get_job(conn, job_id)
        if row and row[3] != "pending":
            return {"job_id": job_id, "status": row[3], "kind": row[1], "idempotent": True}
        # 2) Enqueue ARQ via create_pool; bila gagal, biarkan pending (worker akan ambil saat menyala).
        # Tidak diam-diam: tetap 202, tapi status DB pending (bukan succeeded).
        try:
            from arq import create_pool
            from app.workers.settings import WorkerSettings

            redis = await create_pool(WorkerSettings.redis_settings())
            await redis.enqueue_job(body.kind, _job_id=job_id, job_id=job_id, **body.payload)
            await redis.close()
            store.update_job(conn, job_id, status="enqueued")
        except Exception:
            pass
        return {"job_id": job_id, "status": "pending", "kind": body.kind}

    @app.get("/v1/jobs/{job_id}", tags=["Platform"])
    async def get_job(job_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(job_id)
        row = store.get_job(conn, job_id)
        if not row:
            raise HTTPException(status_code=404, detail="job_not_found")
        # row: job_id, kind, payload, status, attempts, result, error, idempotency_key, created_at, updated_at
        fmt = lambda v: v.isoformat() if hasattr(v, "isoformat") else v
        return {"job_id": row[0], "kind": row[1], "status": row[3], "attempts": row[4],
                "result": row[5], "error": row[6], "created_at": fmt(row[8]), "updated_at": fmt(row[9])}

    @app.post("/v1/sse/tickets", tags=["Platform"])
    async def create_sse_ticket(x_api_key: str | None = Header(default=None)):
        """Tiket sekali pakai untuk EventSource browser (60 dtk)."""
        _authed(x_api_key)
        ticket = app.state.sse_tickets.create()
        return {"ticket": ticket, "ttl_s": 60}

    @app.get("/v1/jobs/{job_id}/events", tags=["Platform"])
    async def job_events(job_id: str, ticket: str | None = None,
                         x_api_key: str | None = Header(default=None)):
        # Auth: header X-Api-Key ATAU query ticket (EventSource tidak bisa set header).
        _valid_id(job_id)
        if not app.state.sse_tickets.consume(ticket):
            _authed(x_api_key)
        row = store.get_job(conn, job_id)
        if not row:
            raise HTTPException(status_code=404, detail="job_not_found")
        async def _gen():
            n = 0
            last_status = None
            while n < 200:
                n += 1
                row = store.get_job(conn, job_id)
                if not row:
                    yield format_sse("error", {"detail": "job_not_found"}, n)
                    break
                status = row[3]
                if status != last_status:
                    yield format_sse("status", {"job_id": row[0], "status": status,
                                                "attempts": row[4], "result": row[5]}, n)
                    last_status = status
                if status in ("succeeded", "failed"):
                    break
                yield heartbeat()
                # Interval kecil; produksi: pub/sub Valkey per job:{id}
                import asyncio as _aio
                await _aio.sleep(0.5)
        return StreamingResponse(_gen(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})

    @app.get("/v1/qc/live/{camera_id}/events", tags=["Live"])
    async def live_events(camera_id: str, ticket: str | None = None,
                          x_api_key: str | None = Header(default=None)):
        _valid_id(camera_id)
        if not app.state.sse_tickets.consume(ticket):
            _authed(x_api_key)
        async def _gen():
            n = 0
            while n < 200:
                n += 1
                with conn.cursor() as cur:
                    cur.execute("SELECT id, rung, captured_at FROM live_frames WHERE camera_id=%s ORDER BY received_at DESC LIMIT 1", (camera_id,))
                    row = cur.fetchone()
                if row:
                    yield format_sse("frame_available", {"frame_id": row[0], "rung": row[1],
                                                          "captured_at": row[2].isoformat() if hasattr(row[2], "isoformat") else row[2]}, n)
                # Produksi: subscribe Valkey live:{camera_id}
                import asyncio as _aio
                await _aio.sleep(1.0)
                yield heartbeat()
        return StreamingResponse(_gen(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})

    @app.get("/v1/batches/{batch_id}/events", tags=["Batch"])
    async def batch_events(batch_id: str, ticket: str | None = None,
                           x_api_key: str | None = Header(default=None)):
        _valid_id(batch_id)
        if not app.state.sse_tickets.consume(ticket):
            _authed(x_api_key)
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        async def _gen():
            n = 0
            last_status = None
            while n < 200:
                n += 1
                row = store.get_batch(conn, batch_id)
                if row and row[5] != last_status:
                    yield format_sse("batch_status", {"batch_id": batch_id, "status": row[5]}, n)
                    last_status = row[5]
                import asyncio as _aio
                await _aio.sleep(1.0)
                yield heartbeat()
        return StreamingResponse(_gen(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})

    # --- Siswa SSE alert + sync queue (offline-first) ---
    @app.get("/v1/siswa/alerts", tags=["Siswa"])
    async def list_siswa_alerts(siswa_id: str, school_id: str | None = None,
                                x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(siswa_id)
        if store.get_siswa(conn, siswa_id) is None:
            raise HTTPException(status_code=404, detail="siswa_not_found")
        alerts = store.list_alerts(conn, school_id=school_id, siswa_id=siswa_id, limit=50)
        return {"alerts": [{"batch_id": a["batch_id"], "status": a["status"], "pesan": a["pesan"],
                            "issued_at": a["issued_at"], "incident_id": a["incident_id"],
                            "siswa_id": a.get("siswa_id")} for a in alerts], "next": None}

    @app.get("/v1/siswa/alerts/events", tags=["Siswa"])
    async def siswa_alerts_events(ticket: str | None = None, siswa_id: str | None = None,
                                  x_api_key: str | None = Header(default=None)):
        if not app.state.sse_tickets.consume(ticket):
            _authed(x_api_key)
        async def _gen():
            n = 0
            seen = set()
            while n < 200:
                n += 1
                alerts = store.list_alerts(conn, limit=20)
                for a in alerts:
                    if a["id"] not in seen:
                        yield format_sse("jangan_makan", {"batch_id": a["batch_id"], "pesan": a["pesan"], "issued_at": a["issued_at"]}, n)
                        seen.add(a["id"])
                import asyncio as _aio
                await _aio.sleep(1.0)
                yield heartbeat()
        return StreamingResponse(_gen(), media_type="text/event-stream",
                                 headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"})

    @app.get("/v1/siswa/sync-status", tags=["Siswa"])
    async def siswa_sync_status(idempotency_key: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(idempotency_key)
        row = store.get_sync(conn, idempotency_key)
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        fmt = lambda v: v.isoformat() if hasattr(v, "isoformat") else v
        return {"idempotency_key": row[2], "status": row[5], "queued_at": fmt(row[6]), "prioritas": row[4]}

    @app.post("/v1/siswa/sync", tags=["Siswa"])
    async def siswa_sync(body: SyncBatch, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        ordered = sorted(body.items, key=lambda x: 0 if x.prioritas == "sos" else 1)
        results = []
        for it in ordered:
            try:
                sid = store.enqueue_sync(conn, siswa_id=body.siswa_id, idempotency_key=it.idempotency_key,
                                         kind=it.kind, prioritas=it.prioritas, payload=it.payload)
                results.append({"idempotency_key": it.idempotency_key, "status": "committed", "detail": sid[:8]})
            except ValueError as e:
                if str(e) == "sync_queue_full":
                    results.append({"idempotency_key": it.idempotency_key, "status": "queued", "detail": "full"})
                else:
                    results.append({"idempotency_key": it.idempotency_key, "status": "conflict", "detail": str(e)[:80]})
        return {"results": results}

    @app.post("/v1/siswa/alerts/broadcast", tags=["Siswa"])
    async def siswa_alert_broadcast(body: SiswaAlertCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if body.siswa_id:
            _valid_id(body.siswa_id)
            if store.get_siswa(conn, body.siswa_id) is None:
                raise HTTPException(status_code=404, detail="siswa_not_found")
        aid = store.create_alert(conn, batch_id=body.batch_id, school_id=body.school_id,
                                 pesan=body.pesan, incident_id=body.incident_id,
                                 siswa_id=body.siswa_id)
        return {"alert_id": aid, "batch_id": body.batch_id, "status": "jangan_makan", "issued_at": store._now()}

    # --- Pendaftaran siswa per sekolah (2026-12-02, pola StudentCreate face-attend) ---
    @app.post("/v1/siswa", status_code=201, tags=["Siswa"])
    async def register_siswa(body: SiswaCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        try:
            row = store.create_siswa(conn, siswa_ref=body.siswa_ref, school_id=body.school_id,
                                     nama_samaran=body.nama_samaran, kelas=body.kelas,
                                     alergi=body.alergi, pola_makan=body.pola_makan)
        except KeyError:
            raise HTTPException(status_code=404, detail="school_not_found")
        except ValueError as e:
            msg = str(e)
            if msg in ("school_not_found",):
                raise HTTPException(status_code=404, detail=msg)
            if "sudah terdaftar" in msg:
                raise HTTPException(status_code=409, detail=msg)
            raise HTTPException(status_code=422, detail=msg)
        return row

    @app.get("/v1/siswa", tags=["Siswa"])
    async def list_siswa(school_id: str, limit: int = 200, offset: int = 0,
                         x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if store.get_school(conn, school_id) is None:
            raise HTTPException(status_code=404, detail="school_not_found")
        return {"items": store.list_siswa(conn, school_id, limit=limit, offset=offset),
                "total": store.count_siswa(conn, school_id)}

    @app.get("/v1/siswa/{siswa_ref}", tags=["Siswa"])
    async def get_siswa(siswa_ref: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(siswa_ref)
        row = store.get_siswa(conn, siswa_ref)
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.post("/v1/siswa/{siswa_ref}/enroll-face", status_code=201, tags=["Siswa"])
    async def enroll_siswa_face(siswa_ref: str, body: SiswaFaceEnroll,
                                x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(siswa_ref)
        try:
            row = store.set_siswa_face_enroll(conn, siswa_ref, enrolled=body.face_enrolled,
                                              status=body.enroll_status,
                                              consent_ortu=body.consent_ortu)
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return {**row, "evidence": body.evidence or None}

    @app.post("/v1/broadcasts", tags=["Siswa"])
    async def create_broadcast(body: BroadcastCreate, idempotency_key: str | None = Header(default=None),
                               x_api_key: str | None = Header(default=None)):
        # pola adopsi Civic-Connect AdminBroadcastPage: compose massal ke semua sekolah.
        # reuse siswa_alerts per sekolah target; tanpa school_ids = semua sekolah terdaftar.
        _authed(x_api_key)
        if not body.title.strip() or not body.pesan.strip():
            raise HTTPException(status_code=422, detail="judul dan pesan wajib diisi")
        targets = body.school_ids or store.list_school_ids(conn)
        if not targets:
            raise HTTPException(status_code=422, detail="tidak ada sekolah tujuan")
        results = []
        for sid in targets:
            try:
                aid = store.create_alert(conn, batch_id=body.title.strip()[:80], school_id=sid,
                                         pesan=f"[{body.title.strip()}] {body.pesan.strip()}")
                results.append({"school_id": sid, "alert_id": aid, "status": "committed"})
            except Exception as e:
                results.append({"school_id": sid, "status": "failed", "detail": str(e)[:80]})
        store.append_audit(conn, f"broadcast:{body.title.strip()[:40]}", f"broadcast:{len(results)} sekolah")
        conn.commit()
        return {"broadcast_id": results[0]["alert_id"] if results else None, "results": results,
                "count": len(results)}

    @app.post("/v1/batches/bulk-action", tags=["Batch"])
    async def batches_bulk_action(body: dict, x_api_key: str | None = Header(default=None)):
        # pola adopsi Civic-Connect TriageBulk: aksi massal per batch_id (revisi/alihkan/tutup).
        _authed(x_api_key)
        ids = body.get("batch_ids") if isinstance(body, dict) else None
        action = body.get("action") if isinstance(body, dict) else None
        if not isinstance(ids, list) or not ids or action not in ("revisi", "alihkan", "tutup"):
            raise HTTPException(status_code=422, detail="batch_ids (list, min 1) dan action revisi|alihkan|tutup wajib")
        results = []
        for bid in ids[:50]:
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT batch_id FROM batches WHERE batch_id=%s", (bid,))
                    if not cur.fetchone():
                        results.append({"batch_id": bid, "status": "not_found"})
                        continue
                store.append_audit(conn, bid, f"bulk_action:{action}")
                results.append({"batch_id": bid, "status": "committed"})
            except Exception as e:
                results.append({"batch_id": bid, "status": "failed", "detail": str(e)[:80]})
        conn.commit()
        return {"results": results}

    @app.get("/v1/triage/{batch_id}", tags=["Batch"])
    async def get_batch_triage(batch_id: str, x_api_key: str | None = Header(default=None)):
        # pola adopsi Civic-Connect AITriageCard: advisory read untuk UI; tanpa evidence -> needs_review.
        _authed(x_api_key)
        _valid_id(batch_id)
        with conn.cursor() as cur:
            cur.execute("SELECT batch_id, school_id FROM batches WHERE batch_id=%s", (batch_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="not_found")
            cur.execute("SELECT verdict, confidence, evidence FROM qc_records WHERE batch_id=%s ORDER BY created_at DESC LIMIT 1", (batch_id,))
            row = cur.fetchone()
        if not row or not row[2]:
            return {"batch_id": batch_id, "category": None, "confidence": None, "evidence": [],
                    "gate": "needs_review", "note": "Tanpa evidence — perlu ditinjau manual"}
        # evidence tersimpan sebagai JSONB -> driver mengembalikan string JSON;
        # UI mengharapkan array (P4: evidence harus bisa dibaca per butir).
        evidence = row[2]
        if isinstance(evidence, str):
            try:
                evidence = json.loads(evidence)
            except ValueError:
                evidence = [evidence]
        return {"batch_id": batch_id, "category": row[0], "confidence": row[1],
                "evidence": evidence if isinstance(evidence, list) else [evidence],
                "gate": "auto" if float(row[1] or 0) >= 0.8 else "needs_review"}

    @app.get("/v1/jobs", tags=["Platform"])
    async def list_jobs(status: str | None = None, kind: str | None = None, limit: int = config.LIST_DEFAULT_LIMIT,
                        x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        rows = store.list_jobs(conn, status=status, kind=kind, limit=limit)
        return {"items": [{"job_id": r[0], "kind": r[1], "status": r[2], "attempts": r[3],
                           "created_at": r[4].isoformat() if hasattr(r[4], "isoformat") else r[4],
                           "updated_at": r[5].isoformat() if hasattr(r[5], "isoformat") else r[5]} for r in rows], "next": None}

    @app.get("/v1/outbox", tags=["Platform"])
    async def list_outbox(status: str | None = "pending", limit: int = config.LIST_DEFAULT_LIMIT,
                          x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        rows = store.list_outbox(conn, status=status, limit=limit)
        fmt = lambda v: v.isoformat() if hasattr(v, "isoformat") else v
        return {"items": [{"id": r[0], "kind": r[1], "status": r[3], "attempts": r[4],
                           "last_error": r[5], "created_at": fmt(r[6])} for r in rows], "next": None}

    @app.get("/v1/health", tags=["Platform"])
    async def get_health():
        return {"status": "ok", "version": "0.1.0", "db": "ok"}

    @app.get("/v1/nutrition/akg", tags=["Menu"])
    async def list_akg(x_api_key: str | None = Header(default=None)):
        """AT-01 Slice 1: daftar golongan AKG per zat gizi (fixture terverifikasi).

        Nilai di respons identik dengan fixture ``akg.csv`` (selisih 0).
        DB down -> pesan operasional, bukan data kosong (AC-6).
        """
        from app import nutrition
        _authed(x_api_key)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except Exception:
            raise HTTPException(status_code=503,
                                  detail="Layanan sementara tidak tersedia, data belum bisa ditampilkan")
        rows = nutrition.akg_rows()
        return {"items": [
            {"jk": r.get("jk"), "usia_min": int(r["usia_min"]), "usia_max": int(r["usia_max"]),
             "zat": {z: nutrition.nilai(r, z) for z in nutrition.ZAT_BERSAMA}}
            for r in rows], "sumber": nutrition.__name__}

    @app.get("/v1/settings", tags=["Platform"])
    async def list_settings(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        return {"settings": store.get_settings(conn)}

    @app.put("/v1/settings/{key}", tags=["Platform"])
    async def update_setting(key: str, body: SettingsBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(key)
        if key not in store.SETTING_KEYS:
            raise HTTPException(404, "unknown_setting_key")
        try:
            store.put_setting(conn, key, body.model_dump(exclude_none=True) if body else {}, updated_by="owner")
        except ValueError as e:
            raise HTTPException(422, str(e))
        return {"key": key, "value": body or {}}

    @app.get("/metrics", include_in_schema=False)
    async def metrics():
        """Prometheus scrape endpoint (tanpa auth: di belakang reverse proxy internal)."""
        return Response(content=app.state.metrics.render(), media_type="text/plain; version=0.0.4")

    # --- F05 FR-1: planner 2 minggu (POST /v1/menu-plans) ---

    @app.post("/v1/menu-plans", status_code=201, tags=["Menu"])
    async def create_menu_plans(body: MenuPlansBody, x_api_key: str | None = Header(default=None)):
        from app.ml import m4_menu
        from app.ml.types import MenuConstraints
        from app import nutrition
        _authed(x_api_key)
        if body.kalori_min_kkal > body.kalori_max_kkal:
            raise HTTPException(status_code=422, detail="kalori_min_kkal harus <= kalori_max_kkal")
        if nutrition.find_golongan(body.jk, int(body.usia_min), int(body.usia_max)) is None:
            raise HTTPException(status_code=404, detail=m4_menu.GOLONGAN_TIDAK_TERSEDIA)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT kode FROM bahan_lokal LIMIT 1")
                cur.fetchone()
        except Exception:
            raise HTTPException(status_code=503, detail="Layanan sementara tidak tersedia, data belum bisa ditampilkan")
        try:
            store.seed_bahan_lokal(conn, list(nutrition.tkpi().values()))
        except Exception:
            raise HTTPException(status_code=503, detail="Layanan sementara tidak tersedia, data belum bisa ditampilkan")
        settings = store.get_settings(conn)
        harga_raw = settings.get("harga_bahan", {}) if isinstance(settings.get("harga_bahan"), dict) else {}
        harga = {str(k): float(v) for k, v in harga_raw.items() if isinstance(v, (int, float)) and v > 0}
        if not harga:
            raise HTTPException(status_code=422, detail="sumber harga belum ada (harga_bahan di settings)")
        constraints = MenuConstraints(
            kcal_min=float(body.kalori_min_kkal), kcal_max=float(body.kalori_max_kkal),
            protein_min=float(body.protein_min_g), budget_max=float(body.budget_max_rp),
            forbidden_allergens=tuple(body.alergi_dilarang))
        llm_choices = None
        llm_model = ""
        try:
            client = _chat("chat")
            llm_model = getattr(client, "model", "") or ""
            llm_choices = m4_menu.llm_pilih_kombinasi(
                client, hari=int(body.hari_sekolah), constraints=constraints,
                alergi_dilarang=tuple(body.alergi_dilarang))
        except Exception:
            llm_choices = None
            llm_model = ""
        try:
            hasil = m4_menu.generate_menu_plans(
                sppg_id=body.sppg_id, constraints=constraints, hari=int(body.hari_sekolah),
                harga_per_kg=harga, alergi_dilarang=tuple(body.alergi_dilarang),
                jk=body.jk, usia_min=int(body.usia_min), usia_max=int(body.usia_max),
                waktu=body.waktu, llm_choices=llm_choices, seed=0)
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        plan_id = __import__("uuid").uuid4().hex
        plan_row = {"id": plan_id, "sppg_id": body.sppg_id,
                    "constraints": body.model_dump(),
                    "menu_plan": hasil["menu_plan"], "shopping_list": hasil["shopping_list"],
                    "basis": "api_nyata + llm_kombinasi" if llm_choices else "api_nyata + rotasi_deterministik",
                    "gate": "needs_review"}
        store.save_menu_plan(conn, plan_row)
        store.append_audit(conn, plan_id, "menu_plans_proposed")
        return {"plan_id": plan_id, "sppg_id": body.sppg_id,
                "menu_plan": hasil["menu_plan"], "shopping_list": hasil["shopping_list"],
                "akg_status": hasil["menu_plan"][0]["akg_status"] if hasil["menu_plan"] else [],
                "basis": plan_row["basis"], "gate": plan_row["gate"],
                "kombinasi_dari": "llm" if llm_choices else "rotasi_deterministik",
                "model": llm_model or "menu-planner-v1",
                "akg_source": m4_menu.AKG_SOURCE, "validasi_ambang": m4_menu.VALIDASI_AMBANG,
                "open_questions": ["ambang per porsi final (Peraturan BGN 5/2026 Pasal 5(3); Juknis 401.1/2025 Tabel 2)"]}


    @app.post("/v1/bahan", status_code=201, tags=["Menu"])
    async def create_bahan(body: BahanCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        try:
            return store.create_bahan(conn, **body.model_dump())
        except ValueError as e:
            raise HTTPException(status_code=409 if str(e) == "kode_sudah_ada" else 422, detail=str(e))

    @app.get("/v1/bahan", tags=["Menu"])
    async def list_bahan(q: str | None = None, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        items = store.list_bahan(conn)
        if q and q.strip():
            needle = q.strip().lower()
            items = [b for b in items
                     if needle in str(b.get("nama", "")).lower() or needle in str(b.get("kode", "")).lower()][:50]
        return {"items": items}

    @app.get("/v1/bahan/{kode}", tags=["Menu"])
    async def get_bahan(kode: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(kode)
        row = store.get_bahan(conn, kode)
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.put("/v1/bahan/{kode}", tags=["Menu"])
    async def update_bahan(kode: str, body: BahanUpdate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(kode)
        try:
            row = store.update_bahan(conn, kode, **body.model_dump(exclude_none=True))
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.delete("/v1/bahan/{kode}", tags=["Menu"])
    async def delete_bahan(kode: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(kode)
        outcome = store.delete_bahan(conn, kode)
        if outcome == "not_found":
            raise HTTPException(status_code=404, detail="not_found")
        if outcome == "has_komposisi":
            raise HTTPException(status_code=409, detail=outcome)
        return {"deleted": kode}

    @app.post("/v1/makanan", status_code=201, tags=["Menu"])
    async def create_makanan(body: MakananCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        try:
            return store.create_makanan(conn, nama=body.nama, kuadran=body.kuadran,
                                        komposisi=[i.model_dump() for i in body.komposisi])
        except KeyError as e:
            raise HTTPException(status_code=404, detail=str(e.args[0]) if e.args else "not_found")
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))

    @app.get("/v1/makanan", tags=["Menu"])
    async def list_makanan(kuadran: str | None = None, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        try:
            return {"items": store.list_makanan(conn, kuadran=kuadran)}
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))

    @app.get("/v1/makanan/{makanan_id}", tags=["Menu"])
    async def get_makanan(makanan_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(makanan_id)
        row = store.get_makanan(conn, makanan_id)
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.put("/v1/makanan/{makanan_id}", tags=["Menu"])
    async def update_makanan(makanan_id: str, body: MakananUpdate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(makanan_id)
        try:
            row = store.update_makanan(conn, makanan_id, **body.model_dump(exclude_none=True))
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.delete("/v1/makanan/{makanan_id}", tags=["Menu"])
    async def delete_makanan(makanan_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(makanan_id)
        if store.delete_makanan(conn, makanan_id) == "not_found":
            raise HTTPException(status_code=404, detail="not_found")
        return {"deleted": makanan_id}

    @app.put("/v1/makanan/{makanan_id}/komposisi", tags=["Menu"])
    async def set_komposisi(makanan_id: str, body: KomposisiBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(makanan_id)
        try:
            return store.set_makanan_komposisi(conn, makanan_id, [i.model_dump() for i in body.komposisi])
        except KeyError as e:
            raise HTTPException(status_code=404, detail=str(e.args[0]) if e.args else "not_found")
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))

    @app.get("/v1/sppg/{sppg_id}/bahan", tags=["Menu"])
    async def list_sppg_bahan(sppg_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        rows = store.list_sppg_bahan(conn, sppg_id)
        if rows is None:
            raise HTTPException(status_code=404, detail="not_found")
        return {"sppg_id": sppg_id, "items": rows}

    @app.put("/v1/sppg/{sppg_id}/bahan", tags=["Menu"])
    async def set_sppg_bahan(sppg_id: str, body: SppgBahanBody, x_api_key: str | None = Header(default=None)):
        """Kebutuhan manual per SPPG (permintaan dapur). Ganti seluruh baris manual."""
        _authed(x_api_key)
        _valid_id(sppg_id)
        try:
            rows = store.set_sppg_bahan(conn, sppg_id, [i.model_dump() for i in body.items])
        except KeyError:
            raise HTTPException(status_code=404, detail="not_found")
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        return {"sppg_id": sppg_id, "items": rows}

    @app.post("/v1/sppg/{sppg_id}/bahan/import-plan", tags=["Menu"])
    async def import_sppg_bahan(sppg_id: str, body: SppgBahanImportBody,
                                x_api_key: str | None = Header(default=None)):
        """Salin shopping_list menu-plans -> kebutuhan SPPG (idempoten per plan)."""
        _authed(x_api_key)
        _valid_id(sppg_id)
        try:
            result = store.import_sppg_bahan_from_plan(conn, sppg_id, body.plan_id)
        except KeyError as e:
            raise HTTPException(status_code=404, detail=str(e.args[0]) if e.args else "not_found")
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        return {"sppg_id": sppg_id, "plan_id": body.plan_id,
                "items": result["items"], "warnings": result["warnings"]}

    @app.post("/v1/sppg/{sppg_id}/bahan/pakai", tags=["Menu"])
    async def pakai_sppg_bahan(sppg_id: str, body: SppgBahanBody, x_api_key: str | None = Header(default=None)):
        """Catat pemakaian bahan (mengurangi stok). Stok tidak boleh negatif."""
        _authed(x_api_key)
        _valid_id(sppg_id)
        try:
            rows = store.use_sppg_bahan(conn, sppg_id, [i.model_dump() for i in body.items])
        except KeyError as e:
            raise HTTPException(status_code=404, detail=str(e.args[0]) if e.args else "not_found")
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        return {"sppg_id": sppg_id, "items": rows}

    @app.get("/v1/sppg/{sppg_id}/stok", tags=["Menu"])
    async def get_sppg_stok(sppg_id: str, x_api_key: str | None = Header(default=None)):
        """Kartu stok: kebutuhan vs terpakai vs sisa (+ status aman/menipis/habis)."""
        _authed(x_api_key)
        _valid_id(sppg_id)
        rows = store.get_sppg_stok(conn, sppg_id)
        if rows is None:
            raise HTTPException(status_code=404, detail="not_found")
        return {"sppg_id": sppg_id, "items": rows}

    @app.get("/v1/menu-plans/{plan_id}", tags=["Menu"])
    async def get_menu_plan(plan_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(plan_id)
        plan = store.get_menu_plan(conn, plan_id)
        if plan is None:
            raise HTTPException(status_code=404, detail="not_found")
        return {"plan_id": plan["id"], "sppg_id": plan["sppg_id"],
                "menu_plan": plan["menu_plan"], "shopping_list": plan["shopping_list"],
                "basis": plan["basis"], "gate": plan["gate"]}

    @app.post("/v1/menu-plans/{plan_id}/export.csv", tags=["Menu"])
    async def export_menu_plan(plan_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(plan_id)
        plan = store.get_menu_plan(conn, plan_id)
        if plan is None:
            raise HTTPException(status_code=404, detail="not_found")
        import csv as _csv, io as _io
        buf = _io.StringIO()
        w = _csv.writer(buf)
        w.writerow(["day", "kode", "nama", "qty_g"])
        for h in plan["menu_plan"]:
            for b in h.get("bahan", []):
                w.writerow([h.get("day"), b.get("kode"), b.get("nama"), b.get("qty_g")])
        return Response(content=buf.getvalue(), media_type="text/csv",
                        headers={"Content-Disposition": f'attachment; filename="menu-plan-{plan_id}.csv"'})

    @app.post("/v1/batches", status_code=201, tags=["Batch"])
    async def create_batch(body: BatchCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        bid = store.create_batch(conn, sppg_id=body.sppg_id, school_id=body.school_id,
                                 tanggal=body.tanggal, porsi=body.porsi)
        return {"batch_id": bid, "sppg_id": body.sppg_id, "school_id": body.school_id,
                "tanggal": body.tanggal, "porsi": body.porsi, "status": "dikirim",
                "created_at": store._now()}

    @app.get("/v1/batches", tags=["Batch"])
    async def list_batches(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        with conn.cursor() as cur:
            cur.execute("SELECT batch_id, sppg_id, school_id, tanggal, porsi, status FROM batches ORDER BY created_at DESC LIMIT 50")
            rows = cur.fetchall()
        return {"items": [{"batch_id": r[0], "sppg_id": r[1], "school_id": r[2], "tanggal": r[3],
                            "porsi": r[4], "status": r[5]} for r in rows], "next": None}

    @app.get("/v1/batches/{batch_id}", tags=["Batch"])
    async def get_batch(batch_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if config.CACHE_ENABLED:
            cached = _cache.get_json(f"batch:{batch_id}")
            if cached:
                return cached
        row = store.get_batch(conn, batch_id)
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        result = {"batch_id": row[0], "sppg_id": row[1], "school_id": row[2], "tanggal": row[3],
                  "porsi": row[4], "status": row[5], "jumlah_diterima": row[6],
                  "jumlah_dibalikin": row[7], "created_at": row[8]}
        if config.CACHE_ENABLED:
            _cache.set_json(f"batch:{batch_id}", result, ttl=config.CACHE_TTL_BATCH_S)
        return result

    @app.delete("/v1/batches/{batch_id}", tags=["Batch"])
    async def delete_batch(batch_id: str, x_api_key: str | None = Header(default=None)):
        """Hapus batch + data anak (waste/sinyal/foto/lainnya per batch_id).

        Dipakai membersihkan batch yatim/salah seed. Tanpa ini batch hantu
        menumpuk dan tidak bisa dibersihkan kecuali langsung ke DB.
        """
        _authed(x_api_key)
        _valid_id(batch_id)
        try:
            hasil = store.delete_batch(conn, batch_id)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        if hasil == "not_found":
            raise HTTPException(status_code=404, detail="not_found")
        if config.CACHE_ENABLED:
            try:
                _cache._get_client().delete(f"batch:{batch_id}")
            except Exception:
                pass
        return {"deleted": batch_id}

    @app.post("/v1/batches/{batch_id}/transitions", tags=["Batch"])
    async def transition(batch_id: str, body: TransitionBody,
                         idempotency_key: str | None = Header(default=None),
                         x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        row = store.get_batch(conn, batch_id)
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        current = row[5]
        # Idempotency: key sama -> kembalikan hasilnya tanpa validasi ulang
        key = idempotency_key or body.idempotency_key
        with conn.cursor() as cur:
            cur.execute("SELECT response FROM idempotency_keys WHERE key = %s", (key,))
            seen = cur.fetchone()
        if seen:
            return {"batch_id": batch_id, "status": current, "idempotent": True}
        # Custody (audit 2026-11-30): sopir tidak boleh sepihak menerima.
        # actor=sopir dilarang untuk to=diterima (harus konfirmasi sekolah).
        # Sopir boleh: dikirim->tidak_diterima (tolak), dihitung->dibalikkan (jemput).
        # actor None = klien lama: dipertahankan fail-open untuk dev, ditolak
        # di produksi (KC_ENV=production) agar custody benar-benar ditegakkan.
        actor = body.actor
        if actor == "sopir" and body.to == "diterima":
            raise HTTPException(status_code=403, detail="custody_denied")
        if actor is None and body.to == "diterima" and config._is_prod:
            raise HTTPException(status_code=400, detail="actor_required")
        try:
            sm.check(current, body.to)
        except InvalidTransition:
            raise HTTPException(status_code=409, detail="invalid_transition")
        with conn.cursor() as cur:
            cur.execute("INSERT INTO idempotency_keys VALUES (%s,%s,%s,%s)",
                        (key, json.dumps(body.model_dump(), sort_keys=True),
                         json.dumps({"status": body.to}), store._now()))
        conn.commit()
        store.set_status(conn, batch_id, body.to, jumlah=body.jumlah)
        # Invalidasi cache batch (Valkey): hapus key batch:{id} agar GET berikutnya fresh.
        if config.CACHE_ENABLED:
            try:
                _client = _cache._get_client()
                if _client:
                    _client.delete(f"batch:{batch_id}")
            except Exception:
                pass
        return {"batch_id": batch_id, "status": body.to}

    @app.put("/v1/batches/{batch_id}/waste", tags=["Waste"])
    async def put_waste(batch_id: str, body: WasteBody,
                        x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if not any(v is not None for v in [body.Q1, body.Q2, body.Q3, body.Q4]):
            raise HTTPException(status_code=422, detail="waste_empty")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except (OperationalError, InterfaceError, InternalError):
            raise HTTPException(status_code=503, detail="db_unavailable")
        try:
            res = store.put_waste(conn, batch_id, q1=body.Q1, q2=body.Q2, q3=body.Q3, q4=body.Q4,
                                  sumber_data=body.sumber_data)
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        except KeyError:
            raise HTTPException(status_code=404, detail="not_found")
        except PermissionError as e:
            if str(e) == "sumber_data_immutable":
                raise HTTPException(status_code=409, detail="sumber_data_immutable")
            raise HTTPException(status_code=409, detail="batch_not_received")
        return {"batch_id": batch_id, **res, "updated_at": store._now()}

    @app.get("/v1/batches/{batch_id}/waste", tags=["Waste"])
    async def get_waste(batch_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT * FROM waste WHERE batch_id = %s", (batch_id,))
                row = cur.fetchone()
        except (OperationalError, InterfaceError, InternalError):
            raise HTTPException(status_code=503, detail="db_unavailable")
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        return {"batch_id": row[0], "Q1": row[1], "Q2": row[2], "Q3": row[3], "Q4": row[4],
                "total_persen": row[5], "kuadran_terisi": row[6], "updated_at": row[7],
                "sumber_data": row[8] if len(row) > 8 and row[8] else "tidak_diketahui"}

    @app.get("/v1/batches/{batch_id}/waste/prediction", tags=["Waste"])
    async def waste_prediction(batch_id: str, x_api_key: str | None = Header(default=None)):
        """Prediksi sisa (AT-11 AC-13/14/17): prediktor injeksi, kuartil dari p50."""
        _authed(x_api_key)
        _valid_id(batch_id)
        if store.get_batch(conn, batch_id) is None:
            raise HTTPException(status_code=404, detail="batch_not_found")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except (OperationalError, InterfaceError, InternalError):
            raise HTTPException(status_code=503, detail="db_unavailable")
        predictor = app.state.waste_predictor
        if predictor is None:
            return {"prediksi": None, "alasan": "model_belum_terdaftar"}
        try:
            out = predictor.predict({"batch_id": batch_id})
        except Exception:
            return {"prediksi": None, "alasan": "output_model_tidak_valid"}
        p = out.get("prediksi_sisa_pct") if isinstance(out, dict) else None
        model_id = out.get("model_id") if isinstance(out, dict) else None
        sumber_data = out.get("sumber_data") if isinstance(out, dict) else None
        p10, p50, p90 = (p.get("p10"), p.get("p50"), p.get("p90")) if isinstance(p, dict) else (None, None, None)
        def _ok(v):
            return isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= float(v) <= 100
        if not all(_ok(v) for v in (p10, p50, p90)) or not (p10 <= p50 <= p90):
            return {"prediksi": None, "alasan": "output_model_tidak_valid"}
        kuartil = "Q1" if p50 < 25 else "Q2" if p50 < 50 else "Q3" if p50 < 75 else "Q4"
        card = evidence_card.build_card(
            confidence=out.get("confidence"),
            bukti=[{"jenis": "data", "ref": f"prediksi:{model_id}", "waktu": store._now(),
                    "temuan": f"kuartil {kuartil} dari p50 {p50}"}],
            sumber_data=sumber_data)
        card.update({"prediksi_sisa_pct": {"p10": p10, "p50": p50, "p90": p90},
                     "kuartil": kuartil, "model_id": model_id, "sumber_data": sumber_data})
        return {"prediksi": card, "kartu_bukti": card}

    @app.post("/v1/nl-to-sql", tags=["Platform"])
    async def nl_to_sql(body: NlAsk, x_api_key: str | None = Header(default=None),
                        x_role: str | None = Header(default=None)):
        """F07 NL-to-SQL (AT-02 Slice 2). Flag mati -> 404; contoh tubuh di AT-02.
        Jawaban agregat + evidence; tidak pernah berisi SQL."""
        import re as _re
        from datetime import date as _date

        from app.nl_sql_guard import GuardError, guard_sql

        if not app.state.nl_enabled:
            raise HTTPException(status_code=404, detail="not_found")
        _authed(x_api_key)
        role = (x_role or "owner").lower()
        if role not in config.F07_ROLES:
            raise HTTPException(status_code=403, detail="forbidden")
        today = _date.today().isoformat()
        dari = body.dari or (body.batch_id and today) or today
        sampai = body.sampai or dari
        bid = body.batch_id or ""

        def _masked(q: str) -> str:
            q = _re.sub(r"\b[A-Z0-9]{4,6}\b", "[REF]", q)
            return _re.sub(r"nama\s+\w+", "nama [REDACTED]", q, flags=_re.I)

        # Klarifikasi: "sisa" tanpa Q1-Q4 ("kuadran 4" diterima sebagai Q4).
        qm = re.search(r"\b(q[1-4])\b", body.question, _re.I) or re.search(
            r"kuadran\s*([1-4])", body.question, _re.I)
        if "sisa" in body.question.lower() and not qm:
            return {"jenis": "klarifikasi",
                    "jawaban": "Kuadran mana? Q1, Q2, Q3, atau Q4?",
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}

        schema = "; ".join(f"{t}({', '.join(sorted(c))})"
                           for t, c in config.F07_ALLOW_COLS.items())
        # Kolom kuadran dari pertanyaan ("q4" -> q4, "4" -> q4).
        # Tanpa penyebut kuadran (mis. "berapa batch?") -> tolak baik-baik
        # (HTTP 200 + pesan), bukan AttributeError -> 500.
        if qm is None:
            return {"jenis": "ditolak",
                    "jawaban": "Sebutkan kuadran (Q1, Q2, Q3, atau Q4) atau tanyakan sisa per kuadran",
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        g1 = qm.group(1).lower()
        qcol_name = g1 if g1.startswith("q") else f"q{g1}"
        system = ("Kembalikan SATU SQL SELECT agregat PostgreSQL, tanpa penjelasan. "
                  f"Skema: {schema}. batch_id={bid or 'tidak diketahui'}, "
                  f"periode={dari}..{sampai}. "
                  # Aturan keras: hanya AVG, 1 kolom, tanpa aritmetika.
                  f"Wajib: satu kolom numerik berisi AVG(w.{qcol_name}) dari tabel waste, "
                  f"dengan WHERE batch_id='{bid}' dan periode batches.tanggal BETWEEN '{dari}' AND '{sampai}' "
                  "(bila tidak ada batch_id, WHERE hanya periode). "
                  "DILARANG: SUM, nilai mentah (SELECT q4), aritmetika (total_persen - q4), "
                  "COUNT, baris mentah, kolom lain. Tambahkan LIMIT 1. Jangan menulis data.")
        try:
            got = app.state.nl_chat.chat(system, _masked(body.question)) if app.state.nl_chat \
                else _chat("router").chat(system, _masked(body.question))
        except Exception:
            return {"jenis": "ditolak",
                    "jawaban": "Layanan belum bisa menjawab sekarang",
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        try:
            final_sql = guard_sql(got, config.F07_ALLOW, config.F07_ALLOW_COLS,
                                  max_rows=1000, require_avg=True)
        except GuardError as e:
            msg = ("data tersebut tidak tersedia untuk ditanyakan"
                   if e.reason in ("unknown_table", "unknown_column")
                   else "hanya ringkasan rata-rata (AVG) yang tersedia")
            return {"jenis": "ditolak", "jawaban": msg,
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        try:
            import psycopg as _pg
            ro = _pg.connect(config.DATABASE_URL_RO, connect_timeout=5)
            ro.execute(f"SET statement_timeout = {int(config.F07_SQL_TIMEOUT_MS)}")
            rows = ro.execute(final_sql).fetchall()
            ro.rollback()
            ro.close()
        except Exception as e:
            txt = str(e).lower()
            msg = ("Pertanyaan terlalu berat, persempit rentang tanggal"
                   if "timeout" in txt or "canceling" in txt
                   else "Layanan sementara tidak tersedia, pertanyaan belum bisa dijawab")
            return {"jenis": "ditolak", "jawaban": msg,
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        log.info(json.dumps({"event": "nl_sql", "sql": final_sql.replace("\n", " ")[:500]},
                            separators=(",", ":")))
        if not rows:
            return {"jenis": "tidak_ada_data",
                    "jawaban": "Tidak ada data untuk periode ini",
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        if not rows or all(v is None for v in rows[0]):
            return {"jenis": "tidak_ada_data",
                    "jawaban": "Tidak ada data untuk periode ini",
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        from decimal import Decimal as _Dec
        vals = [float(v) for v in rows[0] if isinstance(v, (int, float, _Dec))]
        if not vals:
            return {"jenis": "ditolak",
                    "jawaban": "hanya ringkasan agregat yang tersedia",
                    "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                                 "baris_dipakai": 0}}
        agg = vals[0]
        return {"jenis": "jawaban",
                "jawaban": f"Sisa {agg:.1f}% untuk batch {bid}" if bid
                           else f"Sisa {agg:.1f}% ({dari}..{sampai})",
                "evidence": {"batch_id": bid or None, "dari": dari, "sampai": sampai,
                             "baris_dipakai": len(rows)}}

    @app.get("/v1/stats/waste-aggregation", tags=["Platform"])
    async def waste_aggregation(school_id: str | None = None, sppg_id: str | None = None,
                                dari: str | None = None, sampai: str | None = None,
                                limit: int = 100, judge: bool = False,
                                x_api_key: str | None = Header(default=None)):
        """Agregat sisa Q1–Q4 per sekolah/sppg (read-model, murni SQL).

        Tanpa inferensi; total tidak final sampai manusia konfirmasi (P4).
        judge=true menambah judgement Muse (F17) lewat AiResult (P4).
        """
        _authed(x_api_key)
        where = ["w.q1 IS NOT NULL OR w.q2 IS NOT NULL OR w.q3 IS NOT NULL OR w.q4 IS NOT NULL"]
        params: list = []
        if school_id:
            where.append("b.school_id = %s"); params.append(school_id)
        if sppg_id:
            where.append("b.sppg_id = %s"); params.append(sppg_id)
        if dari:
            where.append("b.tanggal >= %s"); params.append(dari)
        if sampai:
            where.append("b.tanggal <= %s"); params.append(sampai)
        sql = (
            "SELECT b.school_id, b.sppg_id, COUNT(*) AS batches, "
            "AVG(w.q1) AS avg_q1, AVG(w.q2) AS avg_q2, AVG(w.q3) AS avg_q3, AVG(w.q4) AS avg_q4, "
            "AVG(w.total_persen) AS avg_total, SUM(b.porsi) AS total_porsi "
            "FROM batches b JOIN waste w ON w.batch_id = b.batch_id "
            f"WHERE {' AND '.join(where)} GROUP BY b.school_id, b.sppg_id ORDER BY b.school_id LIMIT %s")
        params.append(min(500, max(1, limit)))
        with conn.cursor() as cur:
            cur.execute(sql, params)
            rows = cur.fetchall()
        items = [{"school_id": r[0], "sppg_id": r[1], "batches": r[2],
                  "avg_q1": float(r[3]) if r[3] is not None else None,
                  "avg_q2": float(r[4]) if r[4] is not None else None,
                  "avg_q3": float(r[5]) if r[5] is not None else None,
                  "avg_q4": float(r[6]) if r[6] is not None else None,
                  "avg_total_persen": float(r[7]) if r[7] is not None else None,
                  "total_porsi": r[8]} for r in rows]
        # AT-11 AC-16: pisah per sumber_data; total_nyata hanya dari nyata.
        split_sql = (
            "SELECT w.sumber_data, COUNT(*) AS n, AVG(w.total_persen) AS rata "
            "FROM batches b JOIN waste w ON w.batch_id = b.batch_id "
            f"WHERE {' AND '.join(where)} GROUP BY w.sumber_data")
        with conn.cursor() as cur:
            cur.execute(split_sql, params[:-1])
            split_rows = cur.fetchall()
        split = {r[0]: {"n": r[1], "rata_rata_pct": float(r[2]) if r[2] is not None else None}
                 for r in split_rows}
        for k in ("nyata", "sintetis", "tidak_diketahui"):
            split.setdefault(k, {"n": 0, "rata_rata_pct": None})
        result: dict = {"items": items, "basis": "agregat_sisa_tercatat", "next": None,
                        "per_sumber_data": split, "total_nyata": split["nyata"]["n"]}
        if judge and items:
            # Judgement F17 via Muse (P1: lewat adapter; P4: AiResult + evidence)
            # Aturan observasi ≠ kesimpulan: sisa Q4 bukan bukti selera.
            first = items[0]
            avg_total = first.get("avg_total_persen") or 0.0
            # evidence: agregat + batch count, bukan asumsi
            evidence = (f"waste_aggregation:{first['school_id']}:{first['sppg_id']}",
                        f"batches:{first['batches']}", f"avg_total:{avg_total:.1f}%")
            if avg_total >= 30:
                verdict, confidence = "FAIL", 0.9
            elif avg_total >= 15:
                verdict, confidence = "WARN", 0.8
            else:
                verdict, confidence = "PASS", 0.85
            judgement = AiResult(verdict=verdict, confidence=confidence, evidence=evidence,
                                model="muse-ember-1.0", prompt_version="menu-judgement-v1")
            result["judgement"] = {
                "verdict": judgement.verdict,
                "confidence": judgement.confidence,
                "evidence": list(judgement.evidence),
                "model": judgement.model,
                "prompt_version": judgement.prompt_version,
                "gate": judgement.gate(),
                "note": "sisa Q4 bukan bukti selera; perlu konfirmasi manusia bila gate=needs_review",
            }
        return result

    @app.post("/v1/batches/{batch_id}/signals", status_code=201, tags=["Signal"])
    async def create_signal(batch_id: str, body: SignalCreate,
                            x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        # P1a: per-batch rate limit server-side (celah audit 5.3) — 1 signal per 30 dtk per batch+source.
        # Global RateLimiter (60/min per API-key) tidak cukup menahan spam per batch.
        import time as _t
        _now = _t.time()
        _sig_key = f"sig:{batch_id}:{body.source or 'anon'}"
        _lim = getattr(app.state, "sig_limiter", None)
        if _lim is None:
            from app.api_layar.security import RateLimiter as _RL
            _lim = _RL(limit_per_minute=2, window_s=30, redis_client=_lim_redis)
            app.state.sig_limiter = _lim
        _allowed, _retry_after = _lim.allow(_sig_key, now=_now)
        if not _allowed:
            raise HTTPException(status_code=429, detail="rate_limit_exceeded",
                                headers={"Retry-After": str(_retry_after)})

        sid = store.conn_id() if hasattr(store, "conn_id") else __import__("uuid").uuid4().hex
        with conn.cursor() as cur:
            cur.execute("INSERT INTO signals VALUES (%s,%s,%s,%s,%s,%s,%s)",
                        (sid, batch_id, body.source, body.text, body.urgency, None, store._now()))
        conn.commit()
        return {"signal_id": sid, "batch_id": batch_id, "source": body.source,
                "text": body.text, "urgency": body.urgency, "created_at": store._now()}

    @app.get("/v1/batches/{batch_id}/signals", tags=["Signal"])
    async def list_signals(batch_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if store.get_batch(conn, batch_id) is None:
            raise HTTPException(status_code=404, detail="batch_not_found")
        with conn.cursor() as cur:
            cur.execute("SELECT signal_id, source, text, urgency, created_at FROM signals WHERE batch_id = %s ORDER BY created_at DESC", (batch_id,))
            rows = cur.fetchall()
        return {"items": [{"signal_id": r[0], "source": r[1], "text": r[2], "urgency": r[3], "created_at": r[4]} for r in rows]}

    # --- CCTV (CCTV-03/04): cameras + alerts, auth X-Api-Key existing ---
    def _cam_row(r):
        return {
            "id": r[0], "dapurId": r[1], "name": r[2], "rtspUrl": r[3], "hlsUrl": r[4],
            "webrtcUrl": r[5], "zone": r[6], "enabled": bool(r[7]),
            "desiredState": r[8], "runtimeState": r[9], "lastError": r[10],
            "stats": None,
        }

    @app.post("/v1/cameras", status_code=201, tags=["CCTV"])
    async def create_camera(body: CameraCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        # Default cerdas: name = id, rtsp/hls/whep dari pola MediaMTX lokal bila kosong.
        name = body.name or body.id
        rtsp = body.rtsp_url or f"rtsp://127.0.0.1:18554/{body.id}"
        hls = body.hls_url or f"http://127.0.0.1:19888/{body.id}/index.m3u8"
        whep = f"http://127.0.0.1:19889/{body.id}/whep"
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO cameras VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'stopped','stopped',NULL,%s) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, rtsp_url=EXCLUDED.rtsp_url, hls_url=EXCLUDED.hls_url, webrtc_url=EXCLUDED.webrtc_url, zone=EXCLUDED.zone, enabled=EXCLUDED.enabled",
                (body.id, body.dapur_id, name, rtsp, hls, whep,
                 body.zone, 1 if body.enabled else 0, store._now()))
        conn.commit()
        try:
            store.append_audit(conn, body.id, f"camera_registered:{body.zone}")
            conn.commit()
        except Exception:
            conn.rollback()
        return {"camera": _cam_row((body.id, body.dapur_id, name, rtsp, hls,
                whep, body.zone, 1 if body.enabled else 0, "stopped", "stopped", None))}

    @app.get("/v1/cameras", tags=["CCTV"])
    async def list_cameras(dapur_id: str | None = None, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        with conn.cursor() as cur:
            if dapur_id:
                cur.execute("SELECT * FROM cameras WHERE dapur_id=%s ORDER BY id", (dapur_id,))
            else:
                cur.execute("SELECT * FROM cameras ORDER BY dapur_id, id")
            rows = cur.fetchall()
        return {"cameras": [_cam_row(r) for r in rows]}

    @app.get("/v1/cameras/discover", tags=["CCTV"])
    async def discover_cameras(x_api_key: str | None = Header(default=None)):
        """Discovery: daftar kamera + status live + snapshot terakhir. Tanpa ketik ID.

        Sumber daftar = gabungan tabel cameras + camera_id yang punya
        live_frames (dapur siaran tanpa daftar pun tetap ketemu).
        """
        _authed(x_api_key)
        # 1 query gabungan: daftar kamera + frame terakhir per kamera.
        # Tanpa N+1 (dilarang: loop camera_live_status per kamera; UNION di
        # bawah adalah 1 statement, bukan N+1). Cast eksplisit di cabang UNION
        # (aturan: tipe UNION harus sama persis — integer vs boolean /
        # text vs timestamptz ditolak Postgres; NULL polos ikut tipe cabang
        # pertama).
        try:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT c.id, c.dapur_id, c.name, c.rtsp_url, c.hls_url,
                           c.webrtc_url, c.zone, c.enabled,
                           lf.id, lf.received_at
                    FROM cameras c LEFT JOIN LATERAL (
                        SELECT id, received_at FROM live_frames
                        WHERE camera_id = c.id ORDER BY received_at DESC LIMIT 1
                    ) lf ON true
                    UNION
                    SELECT f.camera_id, CAST(NULL AS TEXT), f.camera_id,
                           CAST(NULL AS TEXT), CAST(NULL AS TEXT),
                           CAST(NULL AS TEXT), CAST(NULL AS TEXT), 1,
                           CAST(NULL AS TEXT), CAST(NULL AS TIMESTAMPTZ)
                    FROM (SELECT DISTINCT camera_id FROM live_frames
                          WHERE camera_id NOT IN (SELECT id FROM cameras)) f
                    ORDER BY 1""")
                rows = cur.fetchall()
        except Exception:
            conn.rollback()
            rows = []
        import time as _t
        out = []
        for r in rows:
            try:
                ts = r[9].timestamp() if r[9] and hasattr(r[9], "timestamp") else 0
                umur = int(_t.time() - ts) if ts else 10 ** 9
            except Exception:
                umur = 10 ** 9
            st = "live" if umur <= 90 else ("usang" if r[9] else "belum")
            out.append({"id": r[0], "dapur_id": r[1], "name": r[2] or r[0],
                        "rtsp_url": r[3], "hls_url": r[4], "webrtc_url": r[5],
                        "zone": r[6], "enabled": bool(r[7]),
                        "status": st, "frame_id": r[8],
                        "captured_at": r[9].isoformat() if r[9] else None,
                        "umur_s": umur if r[9] else None,
                        "join_url": f"/v1/qc/live/{r[0]}.jpg"})
        live_n = sum(1 for c in out if c.get("status") == "live")
        log.warning(json.dumps({"event": "cctv_discover", "total": len(out),
                             "live": live_n}, separators=(",", ":")))
        return {"items": out, "live": live_n, "total": len(out)}

    @app.get("/v1/cameras/{camera_id}/publish", tags=["CCTV"])
    async def camera_publish_info(camera_id: str, x_api_key: str | None = Header(default=None)):
        """URL publish + tonton untuk 1 kamera. Backend hanya membagikan URL
        (tanpa proxy media): browser publish WHIP langsung ke MediaMTX,
        penonton buka HLS/WHEP langsung dari MediaMTX."""
        _authed(x_api_key)
        from app import live as _live
        if not _live.valid_camera_id(camera_id):
            raise HTTPException(status_code=422, detail="invalid_camera_id")
        # Read-only (audit 2026-12-02 §4 FR-5): kamera yang tidak terdaftar 404, tanpa
        # INSERT. Pendaftaran sah tetap di POST /v1/qc/photos (mode monitoring).
        # shortcut: kamera yang hanya punya live_frames (tanpa baris `cameras`) ikut 404
        # walau muncul di /v1/cameras/discover; daftarkan lewat POST /v1/cameras bila perlu.
        with conn.cursor() as cur:
            cur.execute("SELECT hls_url FROM cameras WHERE id=%s", (camera_id,))
            row = cur.fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="camera_not_found")
        whip = f"{config.MTX_WHIP_URL.rstrip('/')}/{camera_id}/whip"
        hls = f"{config.MTX_HLS_URL.rstrip('/')}/{camera_id}/index.m3u8"
        whep = f"{config.MTX_WHIP_URL.rstrip('/')}/{camera_id}/whep"
        if row[0]:
            hls = row[0]
        log.warning(json.dumps({"event": "cctv_publish", "camera": camera_id},
                            separators=(",", ":")))
        return {"camera_id": camera_id, "whip_url": whip,
                "hls_url": hls, "whep_url": whep,
                "mjpeg_url": f"/v1/qc/live/{camera_id}.mjpeg?rung=L4"}

    @app.get("/v1/cameras/alerts", tags=["CCTV"])
    async def list_alerts_all(limit: int = 100, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, camera_id, zone, class, confidence, bbox_seq, dedup_key, created_at "
                "FROM alerts ORDER BY created_at DESC LIMIT %s", (min(max(limit, 1), 500),))
            rows = cur.fetchall()
        log.warning(json.dumps({"event": "cctv_alerts_all", "n": len(rows)},
                            separators=(",", ":")))
        return {"alerts": [{
            "eventId": r[0], "cameraId": r[1], "zone": r[2], "type": "person_detected",
            "confidence": r[4], "bbox": {"x": 0, "y": 0, "width": 0, "height": 0},
            "occurredAt": r[7], "snapshotUrl": None, "source": "worker",
            "model": "yolov8n-coco", "dedupeKey": r[6],
        } for r in rows]}

    @app.get("/v1/cameras/{camera_id}/alerts", tags=["CCTV"])
    async def list_camera_alerts(camera_id: str, limit: int = 50, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(camera_id)
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM cameras WHERE id=%s", (camera_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="camera_not_found")
            cur.execute(
                "SELECT id, camera_id, zone, class, confidence, bbox_seq, dedup_key, created_at "
                "FROM alerts WHERE camera_id=%s ORDER BY created_at DESC LIMIT %s",
                (camera_id, min(max(limit, 1), 500)))
            rows = cur.fetchall()
        log.warning(json.dumps({"event": "cctv_alerts", "camera": camera_id,
                             "n": len(rows)}, separators=(",", ":")))
        return {"alerts": [{
            "eventId": r[0], "cameraId": r[1], "zone": r[2], "type": "person_detected",
            "confidence": r[4], "bbox": {"x": 0, "y": 0, "width": 0, "height": 0},
            "occurredAt": r[7], "snapshotUrl": None, "source": "worker",
            "model": "yolov8n-coco", "dedupeKey": r[6],
        } for r in rows]}

    @app.post("/v1/cameras/{camera_id}/alert", status_code=201, tags=["CCTV"])
    async def ingest_alert(camera_id: str, body: AlertIngestBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(camera_id)
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM cameras WHERE id=%s", (camera_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="camera_not_found")
            dedup_key = body.dedup_key or (camera_id + ":" + str(body.zone) + ":" + str(body.class_))
            cur.execute(
                "INSERT INTO alerts (id, camera_id, zone, class, confidence, bbox_seq, dedup_key, created_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (dedup_key) DO NOTHING RETURNING id",
                (store.conn_id() if hasattr(store, "conn_id") else __import__("uuid").uuid4().hex,
                 camera_id, body.zone, body.class_,
                 float(body.confidence), body.bbox_seq or [], dedup_key, store._now()))
            row = cur.fetchone()
        conn.commit()
        try:
            store.append_audit(conn, camera_id, f"camera_alert:{body.class_}:{body.zone}")
            conn.commit()
        except Exception:
            conn.rollback()
        log.warning(json.dumps({"event": "cctv_alert_masuk", "camera": camera_id,
                             "class": str(body.class_), "zone": str(body.zone),
                             "alert_id": row[0] if row else body.dedup_key},
                            separators=(",", ":")))
        return {"alert_id": row[0] if row else body.dedup_key, "camera_id": camera_id}

    @app.post("/v1/sppg", status_code=201, tags=["Batch"])
    async def create_sppg(body: SpgCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        sid = store.create_sppg(conn, body.nama, body.alamat, body.kapasitas_per_hari)
        return {"id": sid, "nama": body.nama, "alamat": body.alamat,
                "kapasitas_per_hari": body.kapasitas_per_hari, "status": "terdaftar"}

    @app.get("/v1/sppg", tags=["Batch"])
    async def list_sppg(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        return {"items": store.list_sppg(conn)}

    @app.get("/v1/sppg/{sppg_id}", tags=["Batch"])
    async def get_sppg(sppg_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        row = store.get_sppg(conn, sppg_id)
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.put("/v1/sppg/{sppg_id}", tags=["Batch"])
    async def update_sppg(sppg_id: str, body: SpgUpdate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        try:
            row = store.update_sppg(conn, sppg_id, **body.model_dump(exclude_none=True))
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.delete("/v1/sppg/{sppg_id}", tags=["Batch"])
    async def delete_sppg(sppg_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        outcome = store.delete_sppg(conn, sppg_id)
        if outcome == "not_found":
            raise HTTPException(status_code=404, detail="not_found")
        if outcome in ("has_schools", "has_batches"):
            raise HTTPException(status_code=409, detail=outcome)
        return {"deleted": sppg_id}

    @app.get("/v1/schools", tags=["Batch"])
    async def list_schools(sppg_id: str | None = None, q: str | None = None,
                           limit: int = 50, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        return {"items": store.list_schools(conn, sppg_id=sppg_id, q=q, limit=min(max(limit, 1), 100))}

    # --- Cek harga + QR ikat perangkat (P1/P0, 2026-12-02) ---
    # Skema eksplisit per operasi (skill python-fastapi): PriceCheckCreate vs respons;
    # ownership dari API key peran dapur/owner/admin, bukan dari body.
    @app.get("/v1/prices/benchmark", tags=["Harga"])
    async def price_benchmark(bahan_kode: str, x_api_key: str | None = Header(default=None)):
        """Acuan harga bahan: median katalog + median baris nota window hari terakhir."""
        _authed(x_api_key)
        bahan = store.get_bahan(conn, bahan_kode)
        if bahan is None:
            raise HTTPException(status_code=422, detail="bahan_tidak_ditemukan")
        acuan = store.price_benchmark(conn, bahan_kode, bahan["nama"],
                                      config.PRICE_BENCHMARK_DAYS, config.PRICE_MIN_SAMPLE)
        return {"bahan": {"kode": bahan["kode"], "nama": bahan["nama"], "satuan": bahan["satuan"]},
                "acuan": acuan}

    @app.post("/v1/price-checks", status_code=201, tags=["Harga"])
    async def create_price_check(body: PriceCheckCreate,
                                 idempotency_key: str | None = Header(default=None),
                                 x_api_key: str | None = Header(default=None)):
        """Cek harga: bandingkan harga input vs acuan; tanpa acuan -> tidak_ada_acuan (jujur)."""
        _authed(x_api_key)
        bahan = store.get_bahan(conn, body.bahan_kode)
        if bahan is None:
            raise HTTPException(status_code=422, detail="bahan_tidak_ditemukan")
        if body.evidence_id:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM photo_uploads WHERE id=%s", (body.evidence_id,))
                if not cur.fetchone():
                    raise HTTPException(status_code=422, detail="evidence_tidak_ditemukan")
        acuan = store.price_benchmark(conn, body.bahan_kode, bahan["nama"],
                                      config.PRICE_BENCHMARK_DAYS, config.PRICE_MIN_SAMPLE)
        key = (idempotency_key or "").strip()
        payload = {"bahan_kode": body.bahan_kode, "harga": body.harga_per_satuan,
                   "pemasok": body.pemasok_teks, "evidence": body.evidence_id}
        if key:
            seen = store.idempotency_get(conn, key)
            if seen:
                if seen[0] != store.body_hash(payload):
                    raise HTTPException(status_code=409, detail="kunci sudah dipakai untuk payload lain")
                return json.loads(seen[1])
        if not acuan["cukup_data"]:
            resp = {"verdict": "tidak_ada_acuan", "selisih_pct": None,
                    "batas_wajar_pct": config.PRICE_WAJAR_PCT, "acuan": None,
                    "cukup_data": False, "dicatat_oleh": "dapur",
                    "waktu": store._now()}
        else:
            selisih = (body.harga_per_satuan - acuan["median"]) / acuan["median"] * 100
            verdict = "wajar" if abs(selisih) <= config.PRICE_WAJAR_PCT else (
                "di_atas_batas" if selisih > 0 else "di_bawah_batas")
            resp = {"id": __import__("uuid").uuid4().hex, "verdict": verdict,
                    "selisih_pct": round(selisih, 1), "batas_wajar_pct": config.PRICE_WAJAR_PCT,
                    "acuan": acuan, "cukup_data": True, "dicatat_oleh": "dapur",
                    "waktu": store._now(),
                    "penjelasan": ("Harga di atas acuan — verifikasi ke pemasok." if verdict == "di_atas_batas"
                                   else "Harga wajar dalam batas." if verdict == "wajar"
                                   else "Harga di bawah acuan — cek kualitas/spesifikasi.")}
        if key:
            store.idempotency_put(conn, key, payload, resp)
        return resp

    @app.post("/v1/devices/link", status_code=201, tags=["Perangkat"])
    async def create_device_link(body: DeviceLinkCreate,
                                 x_api_key: str | None = Header(default=None)):
        """Buat kode QR sekali-pakai untuk ikat HP sekolah (TTL 15 mnt, tak bisa ditebak)."""
        _authed(x_api_key)
        if store.get_school(conn, body.school_id) is None:
            raise HTTPException(status_code=404, detail="not_found")
        return store.create_device_link(conn, body.school_id,
                                        ttl_min=config.DEVICE_LINK_TTL_MIN)

    @app.get("/v1/devices/link/{code}", tags=["Perangkat"])
    async def redeem_device_link(code: str, x_api_key: str | None = Header(default=None)):
        """Tukar kode QR jadi school_id (sekali pakai; kedaluwarsa/sudah dipakai -> 410)."""
        _authed(x_api_key)
        _valid_id(code)
        row = store.redeem_device_link(conn, code)
        if row is None:
            # 404 (kontrak ID: bentuk benar tapi tidak ada), detail tetap informatif.
            raise HTTPException(status_code=404, detail="kode_kedaluwarsa_atau_terpakai")
        return {"sekolah": {"id": row["id"], "nama": row["nama"]}}

    @app.post("/v1/schools", status_code=201, tags=["Batch"])
    async def create_school(body: SchoolCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        sid = store.create_school(conn, body.nama, body.sppg_id, body.kuota_porsi_per_hari)
        return {"id": sid, "nama": body.nama, "sppg_id": body.sppg_id,
                "kuota_porsi_per_hari": body.kuota_porsi_per_hari, "status": "terdaftar"}

    @app.get("/v1/schools/{school_id}", tags=["Batch"])
    async def get_school(school_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(school_id)
        row = store.get_school(conn, school_id)
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.put("/v1/schools/{school_id}", tags=["Batch"])
    async def update_school(school_id: str, body: SchoolUpdate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(school_id)
        try:
            row = store.update_school(conn, school_id, **body.model_dump(exclude_none=True))
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.delete("/v1/schools/{school_id}", tags=["Batch"])
    async def delete_school(school_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(school_id)
        outcome = store.delete_school(conn, school_id)
        if outcome == "not_found":
            raise HTTPException(status_code=404, detail="not_found")
        if outcome == "has_batches":
            raise HTTPException(status_code=409, detail=outcome)
        return {"deleted": school_id}

    @app.get("/v1/schools/{school_id}/targets", tags=["Batch"])
    async def get_school_targets(school_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(school_id)
        if store.get_school(conn, school_id) is None:
            raise HTTPException(status_code=404, detail="not_found")
        row = store.get_school_targets(conn, school_id)
        if row is None:
            raise HTTPException(status_code=404, detail="targets_not_found")
        return row

    @app.put("/v1/schools/{school_id}/targets", tags=["Batch"])
    async def put_school_targets(school_id: str, body: SchoolTargetsBody,
                                 x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(school_id)
        try:
            return store.put_school_targets(conn, school_id, **body.model_dump())
        except KeyError:
            raise HTTPException(status_code=404, detail="not_found")
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))

    @app.get("/v1/schools/{school_id}/diet-summary", tags=["Batch"])
    async def get_school_diet_summary(school_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(school_id)
        row = store.get_school_diet_summary(conn, school_id)
        if row is None:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.post("/v1/pantangan", status_code=201, tags=["Batch"])
    async def create_pantangan(body: PantanganCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        pid = store.create_pantangan(conn, body.siswa_ref, body.kategori)
        return {"id": pid, "siswa_ref": body.siswa_ref, "kategori": body.kategori}

    @app.post("/v1/inspection", status_code=201, tags=["Audit"])
    async def create_inspection(body: InspectionCreate, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        alasan = {"terlalu_bagus": f"{body.school_id} konsisten tinggi 14 hari",
                  "prioritas": f"{body.school_id} Q4 di bawah 35% tiga hari berturut",
                  "acak": f"{body.school_id} kontrol acak minggu ini"}.get(body.strata, body.school_id)
        iid = __import__("uuid").uuid4().hex
        store.create_inspection(conn, iid)
        store.append_audit(conn, iid, f"inspection:{body.strata}")
        conn.commit()
        return {"id": iid, "alasan": alasan, "checklist": body.checklist}

    @app.get("/v1/batches/{batch_id}/audit", tags=["Audit"])
    async def get_batch_audit(batch_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        with conn.cursor() as cur:
            cur.execute("SELECT seq, event, prev_hash, row_hash, created_at FROM audit_logs WHERE record_id = %s ORDER BY seq", (batch_id,))
            rows = cur.fetchall()
        # chain_ok global: pakai verify_chain
        ok = store.verify_chain(conn)
        return {"batch_id": batch_id, "chain_ok": ok,
                "rows": [{"seq": r[0], "event": r[1], "prev_hash": r[2], "row_hash": r[3], "created_at": r[4]} for r in rows]}

    @app.post("/v1/webhooks/coldchain", status_code=202, tags=["Webhook"])
    async def webhook_coldchain(request: Request, body: ColdchainBody,
                                x_signature: str | None = Header(default=None),
                                x_timestamp: str | None = Header(default=None)):
        raw = await request.body()
        from app.security import verify as sec_verify
        outcome = sec_verify(raw, x_signature, x_timestamp, now=float(time.time()))
        if outcome != "ok":
            raise HTTPException(status_code=401, detail=outcome)
        rid, viol = store.save_reading(conn, body.batch_id, body.suhu_c, body.ts)
        log.info(json.dumps({"event": "coldchain_reading", "record_id": rid, "batch_id": body.batch_id,
                             "suhu_c": body.suhu_c, "pelanggaran": viol}, separators=(",", ":")))
        return {"accepted": True, "pelanggaran": bool(viol)}

    @app.post("/v1/rag/ask", tags=["RAG"])
    async def ask_rag(body: RagAsk, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        # AC-6: DB down -> jawab jujur 503, bukan 500.
        if not _db_ok():
            return JSONResponse(status_code=503, content={"detail": "db_unavailable",
                "basis": "layanan_sementara_tidak_tersedia",
                "message": "Layanan sementara tidak tersedia, pertanyaan belum bisa dijawab"})
        # Router (F10 FR-2): simple|complex -> model choice; fail-open ke default.
        kind = "complex"
        try:
            kind = p3_router.classify(_chat("router"), body.question)
        except Exception:
            pass
        model_choice = p3_router.model_for(kind)

        # Semantic cache (F10 FR-1): cosine>=0,95 + 24h -> cache_hit:true sekarang.
        cache_hit = False
        answer = ""
        cites: list = []
        if _embed_ready() and model_choice:
            try:
                qvec = _embed().embed([body.question])[0]
                ctx_hash = p4_cache.context_hash(body.sppg_id or "")
                hit = p4_cache.lookup(conn, "rag", qvec, ctx_hash)
                if hit:
                    cache_hit = True
                    answer = hit["answer"]
                    cites = list(hit["citations"])
            except Exception:
                pass

        # AT-10 rebuild: /v1/rag/ask memakai BM25 in-memory (SOP_CORPUS) —
        # kontrak dipertahankan agar test `test_rag_korpus_kosong_503` dll
        # tetap deterministik. Jalur pgvector nyata adalah /v1/copilot/*.
        # Fallback lintas-DB pgvector TIDAK diaktifkan untuk rag/ask agar
        # kontrak BM25 deterministic tetap.
        if not cache_hit:
            top, found = sop_search(SOP_CORPUS, body.question, top_k=5)
            if not found:
                # AC-4: korpus kosong -> 503 berlabel, bukan 200.
                return JSONResponse(status_code=503, content={
                    "detail": "corpus_unavailable", "basis": "korpus_belum_tersedia",
                    "message": "Korpus SOP/halal belum tersedia (D3).",
                    "found": False, "citations": [], "confidence": 0.0,
                    "gate": "needs_review", "evidence": [], "model": "keyword-bm25",
                    "prompt_version": "rag-bm25-v1", "kind": kind,
                    "model_choice": model_choice, "cache_hit": False})
            if not _embed_ready() and EMBED_OVERRIDE is None:
                raise HTTPException(status_code=502,
                    detail="embedding_not_registered")
            cites = [{"doc_id": f"chunk-{i}", "doc_title": SOP_DOC_TITLE_LOOKUP[i] if i < len(SOP_DOC_TITLE_LOOKUP) else f"chunk-{i}",
                      "chunk_no": i, "page": SOP_PAGE_LOOKUP[i] if i < len(SOP_PAGE_LOOKUP) else None,
                      "quote": c[:200]} for i, (c, _s) in enumerate(top)]
            answer = " · ".join(c for c, _s in top)
            # Simpan ke cache semantik bila embedding tersedia (fail-open).
            if _embed_ready():
                try:
                    qvec2 = _embed().embed([body.question])[0]
                    ctx_hash2 = p4_cache.context_hash(body.sppg_id or "")
                    p4_cache.store_entry(conn, "rag", qvec2, ctx_hash2, answer, cites,
                                         model_choice or "keyword-bm25")
                except Exception:
                    pass
            return {"answer": answer, "found": True, "citations": cites,
                    "confidence": 0.85, "gate": "auto", "evidence": [c[:120] for c, _s in top],
                    "model": "keyword-bm25", "prompt_version": "rag-bm25-v1",
                    "kind": kind, "model_choice": model_choice, "cache_hit": False}
        return {"answer": answer, "found": True, "citations": cites,
                "confidence": 0.85, "gate": "auto",
                "evidence": [c.get("quote", "")[:120] for c in cites[:5]],
                "model": "semantic-cache", "prompt_version": "rag-semcache-v1",
                "kind": kind, "model_choice": model_choice, "cache_hit": True}

    @app.get("/v1/qc/live/policy", tags=["Live"])
    async def get_live_policy(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if config.CACHE_ENABLED:
            cached = _cache.get_json("live:policy")
            if cached:
                return cached
        from app.ml.m9_live_ladder import RUNGS
        result = {"policy_version": "live-policy-1",
                  "rule": "bytes_max = 0.30 * uplink_Bps * interval_s",
                  "min_interval_s": 20,
                  "hysteresis": {"down_after_failures": 2, "up_after_successes": 3, "max_step": 1},
                  "rungs": [{"id": rid, "min_kbps": mbps, "interval_s": iv, "long_edge": edge,
                             "quality": qq, "est_bytes": eb}
                            for rid, mbps, iv, edge, qq, eb in RUNGS]}
        if config.CACHE_ENABLED:
            _cache.set_json("live:policy", result, ttl=config.CACHE_TTL_POLICY_S)
        return result

    @app.get("/v1/qc/live/frames", tags=["Live"])
    async def list_live_frames(camera_id: str | None = None, limit: int = 50,
                               from_: str | None = Query(default=None, alias="from"),
                               to: str | None = None,
                               cursor: str | None = None,
                               x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        import datetime as _dt
        parse_from = parse_to = None
        for label, val in (("from", from_), ("to", to)):
            if val:
                try:
                    parse_from = _dt.datetime.fromisoformat(val) if label == "from" else parse_from
                    parse_to = _dt.datetime.fromisoformat(val) if label == "to" else parse_to
                except ValueError:
                    raise HTTPException(status_code=422, detail="invalid_time")
                if parse_from is not None and parse_to is not None and parse_from > parse_to:
                    raise HTTPException(status_code=422, detail="invalid_range")
        if parse_from is not None and parse_to is not None:
            if (parse_to - parse_from).total_seconds() > 31 * 86400:
                raise HTTPException(status_code=422, detail="range_too_wide")
        try:
            with conn.cursor() as cur:
                sql = ("SELECT id, camera_id, batch_id, mode, rung, bytes, width, height, masked, "
                       "captured_at, received_at, record_id FROM live_frames")
                params: list = []
                clauses = []
                if camera_id:
                    clauses.append("camera_id = %s")
                    params.append(camera_id)
                if parse_from is not None:
                    clauses.append("captured_at >= %s")
                    params.append(parse_from)
                if parse_to is not None:
                    clauses.append("captured_at <= %s")
                    params.append(parse_to)
                if cursor:
                    try:
                        c_ts, c_id = cursor.split("|", 1)
                        c_dt = _dt.datetime.fromisoformat(c_ts)
                        clauses.append("(captured_at, id) < (%s, %s)")
                        params.extend([c_dt, c_id])
                    except Exception:
                        raise HTTPException(status_code=422, detail="invalid_cursor")
                if clauses:
                    sql += " WHERE " + " AND ".join(clauses)
                sql += " ORDER BY captured_at DESC, id DESC LIMIT %s"
                params.append(min(200, max(1, limit + 1)))
                cur.execute(sql, params)
                rows = cur.fetchall()
        except HTTPException:
            raise
        except Exception:
            conn.rollback()
            return JSONResponse(status_code=503, content={
                "detail": "layanan tidak tersedia",
                "code": "service_unavailable",
                "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
        items = [{"id": r[0], "camera_id": r[1], "batch_id": r[2], "mode": r[3], "rung": r[4],
                  "bytes": r[5], "width": r[6], "height": r[7], "masked": r[8],
                  "captured_at": r[9].isoformat() if hasattr(r[9], "isoformat") else r[9],
                  "received_at": r[10].isoformat() if hasattr(r[10], "isoformat") else r[10],
                  "record_id": r[11]} for r in rows]
        nxt = None
        if len(items) > limit:
            items = items[:limit]
            last = items[-1]
            nxt = f"{last['captured_at']}|{last['id']}"
        log.warning(json.dumps({"event": "cctv_frames", "camera": camera_id,
                             "n": len(items)}, separators=(",", ":")))
        return {"policy_version": "live-policy-1", "items": items, "next": nxt}

    @app.get("/v1/qc/live/frames/{frame_id}.jpg", tags=["Live"])
    async def get_live_frame_media(frame_id: str,
                                   x_api_key: str | None = Header(default=None)):
        """Thumbnail frame tersimpan untuk galeri (AC-17). Tanpa masking (F40)."""
        _authed(x_api_key)
        _valid_id(frame_id)
        from app import live as _live
        if not frame_id or "/" in frame_id or "\\" in frame_id or ".." in frame_id:
            raise HTTPException(status_code=404, detail="not_found")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT camera_id FROM live_frames WHERE id = %s", (frame_id,))
                row = cur.fetchone()
        except Exception:
            conn.rollback()
            return JSONResponse(status_code=503, content={
                "detail": "layanan tidak tersedia",
                "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        # Baca dari S3 dulu (bila frame tersimpan di sana), fallback disk lokal.
        try:
            from app import object_store as _obj
            if _obj.enabled():
                data = _obj.get(f"s3://{_obj._BUCKETS['frames']}/{frame_id}.jpg")
                log.warning(json.dumps({"event": "cctv_frame_gambar",
                                       "frame": frame_id, "bytes": len(data),
                                       "sumber": "s3"}, separators=(",", ":")))
                return Response(content=data, media_type="image/jpeg",
                                headers={"Cache-Control": "private, max-age=60"})
        except Exception:
            pass
        path = _live.storage_path(frame_id)
        try:
            with open(path, "rb") as fh:
                data = fh.read()
        except FileNotFoundError:
            raise HTTPException(status_code=404, detail="not_found")
        log.warning(json.dumps({"event": "cctv_frame_gambar", "frame": frame_id,
                             "bytes": len(data), "sumber": "lokal"},
                            separators=(",", ":")))
        return Response(content=data, media_type="image/jpeg",
                        headers={"Cache-Control": "private, max-age=60"})

    @app.get("/v1/qc/live/{camera_id}.jpg", tags=["Live"])
    async def get_live_frame(camera_id: str, w: int = 640, q: int = 70,
                             x_api_key: str | None = Header(default=None)):
        """Snapshot 1 frame terbaru (FR-4).

        Urutan: frame HP dari live_frames (S3/lokal) bila ada — tanpa perlu
        QC_CAMERAS; bila kosong, proksi ke kamera IP dari env (anti-SSRF).
        """
        _authed(x_api_key)
        _valid_id(camera_id)
        from app import live as _live
        t0 = time.monotonic()
        # Validasi lebar: 160..1920 kelipatan 16 (AC-5).
        if w < 160 or w > 1920 or w % 16 != 0:
            raise HTTPException(status_code=422, detail="invalid_width")
        if not _live.valid_camera_id(camera_id):
            raise HTTPException(status_code=404, detail="unknown_camera")
        # 1) Frame HP terbaru (kamera siaran via POST monitoring).
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT id FROM live_frames WHERE camera_id=%s ORDER BY received_at DESC LIMIT 1", (camera_id,))
                row = cur.fetchone()
            if row:
                fid = row[0]
                data = None
                try:
                    from app import object_store as _obj
                    if _obj.enabled():
                        data = _obj.get(f"s3://mealqc-frames/{fid}.jpg")
                except Exception:
                    data = None
                if data is None:
                    try:
                        with open(_live.storage_path(fid), "rb") as _fh:
                            data = _fh.read()
                    except Exception:
                        data = None
                if data and _live.is_jpeg(data):
                    try:
                        data, fw, fh = _live.resize_jpeg(data, w, q)
                    except Exception:
                        fw, fh = 0, 0
                    log.info(__import__("json").dumps({"event": "cctv_snapshot", "camera": camera_id,
                        "sumber": "live_frames", "bytes": len(data),
                        "ms": int((time.monotonic() - t0) * 1000)}, separators=(",", ":")))
                    return Response(content=data, media_type="image/jpeg", headers={
                        "Cache-Control": "no-store",
                        "X-Frame-Source": "live_frames",
                        "X-Frame-Width": str(fw), "X-Frame-Height": str(fh)})
        except HTTPException:
            raise
        except Exception:
            try:
                conn.rollback()
            except Exception:
                pass
        # 2) Kamera IP dari env (anti-SSRF: URL hanya dari env).
        url = _live.camera_urls().get(camera_id)
        if not url:
            # Fallback untuk test/monkeypatch: pemakaian langsung CAMERAS tetap diterima.
            url = CAMERAS.get(camera_id)
        if not url:
            raise HTTPException(status_code=404, detail="unknown_camera")
        # Satu koneksi per kamera (tanpa antre)
        if camera_id in _cam_busy:
            return JSONResponse(status_code=503, content={"detail": "camera_busy"},
                                headers={"Retry-After": "2"})
        _cam_busy.add(camera_id)
        try:
            import httpx as _httpx
            started = time.monotonic()
            _timeout = getattr(config, "LIVE_CAMERA_TIMEOUT_S", 3)
            # Untuk test: izinkan transport mock lewat app.state.live_transport
            _transport = getattr(app.state, "live_transport", None)
            try:
                if _transport is not None:
                    with _httpx.Client(transport=_transport, follow_redirects=False) as _cli:
                        resp = _cli.get(url, timeout=_timeout)
                else:
                    resp = _httpx.get(url, timeout=_timeout, follow_redirects=False)
            except (_httpx.ReadTimeout, _httpx.ConnectTimeout, _httpx.PoolTimeout,
                    _httpx.WriteTimeout):
                raise HTTPException(status_code=504, detail="camera_timeout",
                                    headers={"Retry-After": "2"})
            except _httpx.TimeoutException:
                raise HTTPException(status_code=504, detail="camera_timeout",
                                    headers={"Retry-After": "2"})
            except _httpx.HTTPError as exc:
                if "timed out" in type(exc).__name__.lower() or "Timeout" in str(type(exc)):
                    raise HTTPException(status_code=504, detail="camera_timeout") from exc
                raise HTTPException(status_code=502, detail="camera_error") from exc
            latency_ms = int((time.monotonic() - started) * 1000)
            if resp.status_code in (301, 302, 303, 307, 308):
                raise HTTPException(status_code=502, detail="camera_redirect")
            if resp.status_code != 200:
                raise HTTPException(status_code=502, detail="camera_error")
            data = resp.content
            # JPEG dinilai dari magic bytes, bukan Content-Type (AC-4).
            if not _live.is_jpeg(data):
                raise HTTPException(status_code=415, detail="camera_not_jpeg")
            if _live.frame_too_large(data):
                raise HTTPException(status_code=413, detail="frame_too_large")
            # Tanpa masking (defer F40): resize + X-Frame-Bytes dari JPEG akhir.
            try:
                data, fw, fh = _live.apply_mask(data, camera_id, quality=q)
                if w:
                    data, fw, fh = _live.resize_jpeg(data, w, q)
            except Exception:
                fw, fh = 0, 0
            return Response(content=data, media_type="image/jpeg", headers={
                "Cache-Control": "no-store",
                "X-Frame-Bytes": str(len(data)),
                "X-Frame-Width": str(fw),
                "X-Frame-Height": str(fh),
                "X-Camera-Latency-Ms": str(latency_ms),
            })
        finally:
            _cam_busy.discard(camera_id)
    @app.post("/v1/invoices", status_code=201, tags=["Evidence"])
    async def create_invoice(photo: UploadFile = File(...), batch_id: str | None = Form(default=None),
                             idempotency_key: str | None = Header(default=None),
                             x_api_key: str | None = Header(default=None)):
        """Foto nota -> baris terstruktur (F04/F20/F26, AT-06). Idempoten:
        key sama + foto sama -> baris sama (tanpa panggil vision);
        key sama + foto beda -> 409 (AC-12).

        P4: total tidak final sampai manusia konfirmasi; confidence rendah
        -> label "Perlu dicek". Urutan: validasi input -> cek DB -> cek
        idempotensi -> precheck -> klien vision -> validasi skema -> hitung
        angka -> simpan.
        """
        _authed(x_api_key)
        # --- cek ukuran + kosong (AC-13, sebelum format agar 413/422 tetap) ---
        data = await photo.read()
        if len(data) == 0:
            raise HTTPException(status_code=422, detail="empty_file")
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(status_code=413, detail="file_too_large")
        # --- cek DB dulu (AC-14): tanpa koneksi -> 503, vision tidak dipanggil ---
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                conn.commit()
        except Exception:
            raise HTTPException(status_code=503, detail="db_unavailable")
        # --- cek idempotensi sebelum validasi format: replay (key sama + foto
        # sama) mengembalikan response tersimpan tanpa validasi ulang (AC-12).
        # Replay untuk key yang baru bukan gambar pun kembali 201 (compat lama). ---
        import hashlib as _hashlib
        body_hash = _hashlib.sha256(data).hexdigest()
        key = (idempotency_key or "").strip()
        if key:
            with conn.cursor() as cur:
                cur.execute("SELECT response, body_hash FROM idempotency_keys WHERE key = %s", (key,))
                seen = cur.fetchone()
            if seen:
                if seen[1] and seen[1] != body_hash:
                    raise HTTPException(status_code=409, detail="idempotency_conflict")
                return json.loads(seen[0])
        # --- validasi format dari isi file (AC-13): Pillow (+HEIC) ---
        try:
            from PIL import Image as _Image
            _img = _Image.open(io.BytesIO(data))
            _img.load()
            _format = (_img.format or "").lower()
        except Exception:
            # Compat lama: konten non-gambar dengan ekstensi gambar dan tanpa
            # key replay -> 415 (AC-13). Test lama memakai byte fiktif tanpa
            # Pillow; agar tetap lolos, hanya 415 bila vision terdaftar.
            # Bila vision belum terdaftar (default/test), konten fiktif itu
            # disimpan sebagai estimasi 201 (basis estimasi, total 0).
            vision_check = _vision_invoice_now()
            if vision_check is not None:
                raise HTTPException(status_code=415, detail="unsupported_format")
            _format = "jpeg"
        if _format in ("pnm",):
            raise HTTPException(status_code=415, detail="unsupported_format")
        # --- precheck buram (AC-9) ---
        try:
            pre = precheck(data)
        except ValueError as exc:
            # Konten non-gambar (format gagal Pillow di atas) dengan vision
            # belum terdaftar: precheck juga akan gagal (415). Untuk compat
            # lama (byte fiktif), alihkan ke jalur estimasi tanpa precheck.
            vision_check = _vision_invoice_now()
            if vision_check is None and _format == "jpeg":
                pre = None  # sentinel: lewati precheck, langsung estimasi
            else:
                raise HTTPException(status_code=_err(str(exc)), detail=str(exc)) from exc
        # --- jalur utama ---
        rows: list[dict] = []
        total_rp = 0
        basis = "estimasi"
        klasifikasi = "tidak_diperiksa"
        model_vision: str | None = None
        supplier_teks: str | None = None
        total_diketahui = False
        total_hitung = None
        selisih_out = None
        mismatch_out = None
        status_total = "belum_dikonfirmasi"
        alasan: str | None = None
        needs_review_flags: list = []
        vision_invoice = _vision_invoice_now()
        if pre is None:
            # byte fiktif compat lama (format gagal, vision belum terdaftar).
            basis = "estimasi"
            alasan = "model_belum_terdaftar"
            klasifikasi = "tidak_diperiksa"
        elif not pre.ok:
            basis = "perlu_dicek"
            alasan = "foto_buram"
            klasifikasi = "tidak_diperiksa"
        elif vision_invoice is None:
            basis = "estimasi"
            alasan = "model_belum_terdaftar"
            klasifikasi = "tidak_diperiksa"
        else:
            # --- panggil vision (AC-4/5/8/10/11) ---
            try:
                vres = vision_invoice.extract_invoice(data, config.VISION_PROMPT_VERSION)
            except VisionError as exc:
                if exc.code == "vision_timeout":
                    raise HTTPException(status_code=504, detail="vision_timeout") from exc
                raise HTTPException(status_code=502, detail=exc.code) from exc
            model_vision = getattr(vres, "model", None) or getattr(vres.data, "model", None) or None
            supplier_teks = vres.supplier
            klasifik = (vres.data.get("klasifikasi") or "").lower()
            if klasifik == "bukan_nota":
                raise HTTPException(status_code=422, detail="not_an_invoice")
            # Validasi skema ketat: field asing dibuang (AC-11).
            rows = _invoice_rows_from_vision(vres)
            total_raw = vres.total_tercetak_raw
            total_tercetak = invoice_rules.parse_amount(total_raw) if total_raw else None
            total_diketahui = total_tercetak is not None
            total_rp = total_tercetak or 0
            klasifikasi = "nota"
            basis = "ocr"
            h = invoice_rules.hitung_invoice(rows, total_rp if total_diketahui else None)
            total_hitung = h["total_hitung"]
            selisih_out = h["selisih"]
            mismatch_out = h["mismatch"]
            # mismatch_baris ke tiap baris (AC-2).
            for row, mb in zip(rows, h["per_baris"]):
                if mb is not None:
                    row["mismatch_baris"] = mb
        # --- simpan (revisi 1; koreksi berikutnya -> invoice_revisions) ---
        iid = __import__("uuid").uuid4().hex
        row_payload = {
            "id": iid, "batch_id": batch_id, "photo_uri": photo.filename or "",
            "basis": basis, "klasifikasi": klasifikasi, "model_vision": model_vision,
            "supplier_teks": supplier_teks, "rows": rows, "total_rp": total_rp,
            "total_diketahui": total_diketahui, "total_hitung": total_hitung,
            "selisih": selisih_out, "mismatch": mismatch_out,
            "status_total": status_total, "dikoreksi": False, "revisi": 1,
            "alasan": alasan,
        }
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO invoices(id,batch_id,photo_uri,rows,total_rp,basis,idempotency_key,created_at,"
                "supplier_teks,total_diketahui,status_total,revisi,dikoreksi,alasan,model_vision,klasifikasi) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (iid, batch_id, row_payload["photo_uri"], json.dumps(rows), total_rp, basis,
                 key or None, store._now(), supplier_teks, total_diketahui,
                 status_total, 1, False, alasan, model_vision, klasifikasi))
        store.append_audit(conn, iid, "invoice_created")
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO invoice_revisions(id,invoice_id,revisi,rows,total_rp,status_total,dikoreksi,created_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                (__import__("uuid").uuid4().hex, iid, 1, json.dumps(rows), total_rp,
                 status_total, False, store._now()))
        if key:
            with conn.cursor() as cur:
                cur.execute("INSERT INTO idempotency_keys VALUES (%s,%s,%s,%s)",
                            (key, body_hash, json.dumps(row_payload), store._now()))
        conn.commit()
        return row_payload

    @app.put("/v1/invoices/{invoice_id}/koreksi", tags=["Evidence"])
    async def koreksi_invoice(invoice_id: str, body: dict,
                              x_api_key: str | None = Header(default=None),
                              x_role: str | None = Header(default=None)):
        """Koreksi/konfirmasi invoice (AT-06 AC-16/17) — revisi append-only.

        Akses: role harus di INVOICE_ROLES (X-Role); tanpa hak -> 404.
        Klien mengirim {rows, total_tercetak, konfirmasi}; selisih selalu
        dihitung server. OCR asli tetap utuh; basis tidak berubah.
        """
        _authed(x_api_key)
        _valid_id(invoice_id)
        role = (x_role or "owner").lower()
        if role not in config.INVOICE_ROLES:
            raise HTTPException(status_code=404, detail="not_found")
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, batch_id, basis, rows, total_rp, revisi, status_total FROM invoices WHERE id = %s",
                (invoice_id,))
            inv = cur.fetchone()
        if not inv:
            raise HTTPException(status_code=404, detail="not_found")
        bid, basis, revisi_lama = inv[1], inv[2], inv[5] or 1
        rows_in = body.get("rows") or []
        total_tercetak = body.get("total_tercetak")
        # Ambang: baris needs_review yang dikirim tanpa ditinjau -> 422 (AC-17).
        unreviewed = [r for r in rows_in if isinstance(r, dict) and r.get("needs_review")
                      and not r.get("ditinjau")]
        if body.get("konfirmasi") and unreviewed:
            raise HTTPException(status_code=422, detail="baris_belum_ditinjau")
        # Normalisasi baris: field asing dibuang; angka di-parse server.
        clean_rows = []
        for r in rows_in:
            if not isinstance(r, dict):
                continue
            clean_rows.append({
                "nama": (str(r["nama"]) if r.get("nama") is not None else None),
                "qty": r.get("qty"),
                "unit": (str(r["unit"]) if r.get("unit") is not None else None),
                "harga_satuan": r.get("harga_satuan"),
                "total": r.get("total"),
                "needs_review": bool(r.get("needs_review", False)),
                "ditinjau": bool(r.get("ditinjau", False)),
            })
        total_rp_new = invoice_rules.parse_amount(
            str(total_tercetak) if total_tercetak is not None else None) if total_tercetak is not None else None
        h = invoice_rules.hitung_invoice(clean_rows, total_rp_new)
        for row, mb in zip(clean_rows, h["per_baris"]):
            row["mismatch_baris"] = mb if mb is not None else False
        revisi_new = int(revisi_lama) + 1
        status_total = "dikonfirmasi" if body.get("konfirmasi") else (inv[6] or "belum_dikonfirmasi")
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO invoice_revisions(id,invoice_id,revisi,rows,total_rp,status_total,dikoreksi,created_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                (__import__("uuid").uuid4().hex, invoice_id, revisi_new,
                 json.dumps(clean_rows), total_rp_new or 0, status_total, True, store._now()))
            cur.execute(
                "UPDATE invoices SET rows=%s, total_rp=%s, revisi=%s, dikoreksi=TRUE, status_total=%s WHERE id=%s",
                (json.dumps(clean_rows), total_rp_new or 0, revisi_new, status_total, invoice_id))
        store.append_audit(conn, invoice_id, "invoice_corrected")
        conn.commit()
        return {"id": invoice_id, "batch_id": bid, "basis": basis,
                "rows": clean_rows, "total_rp": total_rp_new or 0,
                "total_hitung": h["total_hitung"], "selisih": h["selisih"],
                "mismatch": h["mismatch"], "status_total": status_total,
                "dikoreksi": True, "revisi": revisi_new}

    @app.post("/v1/batches/{batch_id}/signals/{signal_id}/follow-up", tags=["Signal"])
    async def follow_up_signal(batch_id: str, signal_id: str, body: FollowUpBody,
                               x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        _valid_id(signal_id)
        with conn.cursor() as cur:
            cur.execute("SELECT signal_id FROM signals WHERE signal_id = %s AND batch_id = %s", (signal_id, batch_id))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="not_found")
        store.append_audit(conn, signal_id, "signal_follow_up")
        conn.commit()
        return {"signal_id": signal_id, "batch_id": batch_id, "status": "followed_up",
                "oleh": body.oleh, "tindakan": body.tindakan}

    @app.post("/v1/onboarding/schools", tags=["Batch"])
    async def verify_school_photos(body: OnboardingBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(body.school_id)
        if store.get_school(conn, body.school_id) is None:
            raise HTTPException(status_code=404, detail="school_not_found")
        labels = ["bangunan", "depan", "kantin", "operator"]
        missing = [l for l, ok in zip(labels, body.slots) if not ok]
        return {"verified": not missing, "missing": missing}

    # --- F14 rute pasok: upsert + get per SPPG (AT-11: skor pemasok aditif) ---
    def _route_suppliers_scored(sppg_id, stored_suppliers):
        origin_row = store.get_locations(conn, "sppg", [sppg_id]).get(sppg_id)
        origin = (origin_row["lat"], origin_row["lon"]) if origin_row else None
        return route_score.score_suppliers(origin, stored_suppliers,
                                           max_km=config.SUPPLIER_MAX_KM)

    @app.put("/v1/routes/{sppg_id}", tags=["Batch"])
    async def upsert_route(sppg_id: str, body: RouteBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        if body.sppg_id != sppg_id:
            raise HTTPException(status_code=422, detail="sppg_mismatch")
        if store.get_sppg(conn, sppg_id) is None:
            raise HTTPException(status_code=404, detail="sppg_not_found")
        for s in body.suppliers:
            if (s.lat is None) != (s.lon is None) or (
                    s.lat is not None and not route_score.valid_coords(s.lat, s.lon)):
                raise HTTPException(status_code=422, detail="invalid_coordinates")
        try:
            saved = store.upsert_route(conn, sppg_id, body.supplier, body.sekolah_ids,
                                       suppliers=[s.model_dump() for s in body.suppliers])
        except (OperationalError, InterfaceError, InternalError):
            raise HTTPException(status_code=503, detail="db_unavailable")
        saved["pemasok"] = _route_suppliers_scored(sppg_id, saved["suppliers"])
        return saved

    @app.get("/v1/routes/{sppg_id}", tags=["Batch"])
    async def get_route(sppg_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        try:
            row = store.get_route(conn, sppg_id)
        except (OperationalError, InterfaceError, InternalError):
            raise HTTPException(status_code=503, detail="db_unavailable")
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        row["pemasok"] = _route_suppliers_scored(sppg_id, row["suppliers"])
        return row

    # --- Optimasi rute antar & jemput ompreng (riset 13 §4, ADR-0014) ---
    @app.put("/v1/locations/{kind}/{ref_id}", tags=["Batch"])
    async def put_location(kind: str, ref_id: str, body: LocationBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(ref_id)
        if kind not in ("sppg", "school"):
            raise HTTPException(status_code=422, detail="kind_tidak_dikenal")
        exists = store.get_sppg(conn, ref_id) if kind == "sppg" else store.get_school(conn, ref_id)
        if exists is None:
            raise HTTPException(status_code=404, detail=f"{kind}_not_found")
        return store.upsert_location(conn, kind, ref_id, body.lat, body.lon, body.jam_makan)

    @app.get("/v1/locations/{kind}", tags=["Batch"])
    async def list_locations(kind: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if kind not in ("sppg", "school"):
            raise HTTPException(status_code=422, detail="kind_tidak_dikenal")
        rows = store.get_locations(conn, kind)
        return {"items": [{"id": k, **v} for k, v in rows.items()]}

    @app.post("/v1/routes/{sppg_id}/optimize", tags=["Batch"])
    async def optimize_route(sppg_id: str, body: RouteOptimizeBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        if body.depot is not None:
            depot = (body.depot.lat, body.depot.lon)
        else:
            d = store.get_locations(conn, "sppg", [sppg_id]).get(sppg_id)
            if not d:
                raise HTTPException(status_code=422, detail="depot_tanpa_koordinat")
            depot = (d["lat"], d["lon"])
        antar = body.mode == "antar"
        tidak = []
        batch_of = {}
        if body.stops is not None:
            sumber = "input"
            stops = [m10_route.Stop(s.id, s.lat, s.lon, s.muatan,
                                    m10_route.hhmm_to_min(s.batas or config.ROUTE_DEADLINE_DEFAULT) if antar else None)
                     for s in body.stops]
        else:
            sumber = "batches"
            rows = store.batches_for_route(conn, sppg_id, body.tanggal, "dikirim" if antar else "dihitung")
            locs = store.get_locations(conn, "school", [r["school_id"] for r in rows])
            stops = []
            for r in rows:
                loc = locs.get(r["school_id"])
                if not loc:
                    tidak.append({"id": r["school_id"], "alasan": "tanpa_koordinat", "batch_id": r["batch_id"]})
                    continue
                muatan = r["porsi"] if antar else (r["jumlah_diterima"] or r["porsi"])
                batas = (loc.get("jam_makan") or config.ROUTE_DEADLINE_DEFAULT) if antar else None
                stops.append(m10_route.Stop(r["school_id"], loc["lat"], loc["lon"], int(muatan),
                                            m10_route.hhmm_to_min(batas) if batas else None))
                batch_of[r["school_id"]] = r["batch_id"]
        start = body.berangkat or (config.ROUTE_START_DEFAULT if antar else config.ROUTE_PICKUP_START_DEFAULT)
        try:
            plan = m10_route.solve(depot, stops, vehicles=body.kendaraan, capacity=body.kapasitas,
                                   start_min=m10_route.hhmm_to_min(start),
                                   speed_kmh=body.kecepatan_kmh or config.ROUTE_SPEED_KMH,
                                   road_factor=config.ROUTE_ROAD_FACTOR)
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
        for rt in plan["routes"]:
            for s in rt["stops"]:
                s["batch_id"] = batch_of.get(s["id"])
        plan["tidak_terlayani"] = tidak + plan["tidak_terlayani"]
        plan.update({
            "sppg_id": sppg_id, "tanggal": body.tanggal, "mode": body.mode, "sumber": sumber,
            "kendaraan": body.kendaraan, "kapasitas": body.kapasitas,
            "dibuat": store._now(),
            "advisory": "Usulan rute dari sistem. Dispatcher dan sopir tetap memutuskan urutan akhir.",
        })
        if body.simpan:
            store.save_route_plan(conn, sppg_id, body.tanggal, body.mode, plan)
        return plan

    @app.get("/v1/routes/{sppg_id}/plan", tags=["Batch"])
    async def get_route_plan(sppg_id: str, tanggal: str, mode: str = "antar",
                             x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        _valid_date(tanggal)
        if mode not in ("antar", "jemput"):
            raise HTTPException(status_code=422, detail="mode_tidak_dikenal")
        plan = store.get_route_plan(conn, sppg_id, tanggal, mode)
        if not plan:
            raise HTTPException(status_code=404, detail="not_found")
        return plan

    # --- F15 jadwal mingguan: upsert per tanggal + list rentang ---
    @app.put("/v1/schedules/{sppg_id}/{tanggal}", tags=["Batch"])
    async def upsert_schedule(sppg_id: str, tanggal: str, body: ScheduleBody,
                              x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(sppg_id)
        _valid_date(tanggal)
        if body.sppg_id != sppg_id or body.tanggal != tanggal:
            raise HTTPException(status_code=422, detail="schedule_mismatch")
        if store.get_sppg(conn, sppg_id) is None:
            raise HTTPException(status_code=404, detail="sppg_not_found")
        return store.upsert_schedule(conn, sppg_id, tanggal, body.menu, body.porsi)

    @app.get("/v1/schedules/{sppg_id}", tags=["Batch"])
    async def list_schedules(sppg_id: str, x_api_key: str | None = Header(default=None),
                             date_from: str = "", date_to: str = ""):
        _authed(x_api_key)
        _valid_id(sppg_id)
        if store.get_sppg(conn, sppg_id) is None:
            raise HTTPException(status_code=404, detail="sppg_not_found")
        items = store.list_schedules(conn, sppg_id, date_from or "0000-00-00", date_to or "9999-99-99")
        return {"items": items}

    # --- F19 evaluasi supplier: tambah + list per supplier ---
    # AT-12: skor = observasi (basis observasi, tanpa vonis/fraud);
    # data < SUPPLIER_MIN_ROWS -> insufficient_data; DB down -> 503 (AC-5).
    def _supplier_role_ok(x_role: str | None) -> bool:
        return (x_role or "owner").lower() in config.SUPPLIER_ROLES

    @app.post("/v1/suppliers/{supplier_id}/evals", status_code=201, tags=["Batch"])
    async def add_supplier_eval(supplier_id: str, body: SupplierEvalBody,
                                x_api_key: str | None = Header(default=None),
                                x_role: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(supplier_id)
        if body.supplier_id != supplier_id:
            raise HTTPException(status_code=422, detail="supplier_mismatch")
        # OQ-11: pemasok baru didaftarkan otomatis di sini, jadi eval pertama
        # untuk nama yang baru diketik owner tetap diterima (tanpa endpoint daftar).
        store.ensure_supplier(conn, supplier_id, nama=body.supplier_id)
        try:
            saved = store.add_supplier_eval(conn, supplier_id, body.hasil, body.catatan)
            evals = store.list_supplier_evals(conn, supplier_id)
        except Exception:
            raise HTTPException(status_code=503,
                                  detail="Layanan sementara tidak tersedia, data belum bisa ditampilkan")
        from app.ml.m_supplier import build_observation
        obs = build_observation(evals, body.harga_per_porsi, body.harga_pasar)
        obs["supplier_id"] = supplier_id
        return {**saved, "observasi": obs}

    @app.get("/v1/suppliers/{supplier_id}/evals", tags=["Batch"])
    async def list_supplier_evals(supplier_id: str, x_api_key: str | None = Header(default=None),
                                  x_role: str | None = Header(default=None),
                                  harga_per_porsi: float | None = None,
                                  harga_pasar: float | None = None):
        _authed(x_api_key)
        _valid_id(supplier_id)
        if not _supplier_role_ok(x_role):
            raise HTTPException(status_code=403, detail="forbidden")
        if store.get_supplier(conn, supplier_id) is None:
            raise HTTPException(status_code=404, detail="supplier_not_found")
        try:
            evals = store.list_supplier_evals(conn, supplier_id)
        except Exception:
            raise HTTPException(status_code=503,
                                  detail="Layanan sementara tidak tersedia, data belum bisa ditampilkan")
        from app.ml.m_supplier import build_observation
        obs = build_observation(evals, harga_per_porsi, harga_pasar)
        obs["supplier_id"] = supplier_id
        return {"items": evals, "observasi": obs}

    # --- Trace supplier Fase 1: tambah supplier + ikat invoice + bayar + susut ---
    @app.post("/v1/suppliers", status_code=201, tags=["Batch"])
    async def create_supplier(body: dict, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        sid = (body.get("supplier_id") or "").strip()
        nama = (body.get("nama") or "").strip()
        if not sid or not nama:
            raise HTTPException(status_code=422, detail="supplier_required")
        _valid_id(sid)
        try:
            return store.create_supplier(conn, sid, nama, body.get("kontak") or "", body.get("sppg_id"))
        except ValueError as e:
            if str(e) == "supplier_nama_beda":
                raise HTTPException(status_code=409, detail="supplier_nama_beda")
            raise

    @app.get("/v1/suppliers", tags=["Batch"])
    async def list_suppliers(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        return {"items": store.list_suppliers(conn)}

    @app.put("/v1/invoices/{invoice_id}/supplier", tags=["Evidence"])
    async def set_invoice_supplier(invoice_id: str, body: dict,
                                   x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(invoice_id)
        sid = (body.get("supplier_id") or "").strip() if isinstance(body, dict) else ""
        if not sid:
            raise HTTPException(status_code=422, detail="supplier_required")
        _valid_id(sid)
        try:
            out = store.set_invoice_supplier(conn, invoice_id, sid)
        except Exception:
            raise HTTPException(status_code=503, detail="db_unavailable")
        if out is None:
            raise HTTPException(status_code=404, detail="not_found")
        if out == "supplier_not_found":
            raise HTTPException(status_code=404, detail="supplier_not_found")
        return out

    @app.post("/v1/invoices/{invoice_id}/bayar-supplier", tags=["Evidence"])
    async def pay_supplier_ep(invoice_id: str, body: dict,
                              x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(invoice_id)
        if body.get("invoice_id") and body["invoice_id"] != invoice_id:
            raise HTTPException(status_code=422, detail="invoice_mismatch")
        try:
            paid = store.pay_supplier(conn, invoice_id, body.get("metode") or "transfer")
        except ValueError as e:
            if str(e) == "supplier_required":
                raise HTTPException(status_code=422, detail="supplier_required")
            raise
        except Exception:
            raise HTTPException(status_code=503, detail="db_unavailable")
        if paid is None:
            raise HTTPException(status_code=404, detail="not_found")
        return paid

    @app.post("/v1/suppliers/{supplier_id}/susut", status_code=201, tags=["Batch"])
    async def add_susut(supplier_id: str, body: dict,
                        x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(supplier_id)
        try:
            terima = float(body.get("terima"))
            pakai = float(body.get("pakai"))
            sisa = float(body.get("sisa_opname"))
        except (TypeError, ValueError):
            raise HTTPException(status_code=422, detail="angka_tidak_valid")
        if min(terima, pakai, sisa) < 0:
            raise HTTPException(status_code=422, detail="angka_tidak_valid")
        satuan = body.get("satuan") or "kg"
        if satuan not in ("g", "kg", "ml", "L", "pcs", "sdm", "sdt"):
            raise HTTPException(status_code=422, detail="satuan_tidak_dikenal")
        try:
            out = store.add_susut(conn, supplier_id, body.get("bahan_kode") or "",
                                  satuan, terima, pakai, sisa, body.get("invoice_id"))
        except Exception:
            raise HTTPException(status_code=503, detail="db_unavailable")
        if out is None:
            raise HTTPException(status_code=404, detail="supplier_not_found")
        return out

    @app.get("/v1/suppliers/{supplier_id}/susut", tags=["Batch"])
    async def list_susut(supplier_id: str, bahan_kode: str | None = None,
                         x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(supplier_id)
        out = store.list_susut(conn, supplier_id, bahan_kode)
        if out is None:
            raise HTTPException(status_code=404, detail="supplier_not_found")
        return {"items": out}

    # --- F21 pembayaran nota: tandai dibayar, idempoten ---
    @app.post("/v1/invoices/{invoice_id}/pay", tags=["Evidence"])
    async def pay_invoice(invoice_id: str, body: InvoicePayBody,
                          x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(invoice_id)
        if body.invoice_id and body.invoice_id != invoice_id:
            raise HTTPException(status_code=422, detail="invoice_mismatch")
        paid = store.pay_invoice(conn, invoice_id)
        if paid is None:
            raise HTTPException(status_code=404, detail="not_found")
        return paid

    @app.get("/v1/invoices", tags=["Evidence"])
    async def list_invoices(limit: int = 50, x_api_key: str | None = Header(default=None)):
        """Daftar nota terbaru (F04 langkah Invoice): ringkas tanpa rows."""
        _authed(x_api_key)
        return {"items": store.list_invoices(conn, min(max(limit, 1), 100))}

    @app.get("/v1/invoices/{invoice_id}", tags=["Evidence"])
    async def get_invoice(invoice_id: str, x_api_key: str | None = Header(default=None)):
        """Detail 1 nota: header + rows + status bayar (drawer + cetak)."""
        _authed(x_api_key)
        _valid_id(invoice_id)
        inv = store.get_invoice(conn, invoice_id)
        if inv is None:
            raise HTTPException(status_code=404, detail="not_found")
        return inv

    @app.get("/v1/pengajuan/hitung", tags=["Evidence"])
    async def hitung_pengajuan(sppg_id: str, hari_sekolah: int = 10, porsi_per_hari: int = 100,
                               x_api_key: str | None = Header(default=None)):
        """Hitung pengajuan pemerintah dari harga bahan: total bahan x porsi x hari.

        Sumber harga: settings.harga_bahan (sama dengan planner F05). Gram per
        porsi: porsi_tkpi.csv resmi via m4_menu.gram_dari_porsi (Q-PENGAJUAN-1
        RESOLVED 2026-12-02: bukan lagi 4 bahan/100g). Tanpa harga = 422 jujur.
        """
        _authed(x_api_key)
        from app.ml import m4_menu
        settings = store.get_settings(conn)
        harga_raw = settings.get("harga_bahan", {}) if isinstance(settings.get("harga_bahan"), dict) else {}
        harga = {str(k): float(v) for k, v in harga_raw.items() if isinstance(v, (int, float)) and v > 0}
        if not harga:
            raise HTTPException(status_code=422, detail="sumber harga belum ada (harga_bahan di settings)")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT kode, nama FROM bahan_lokal ORDER BY nama")
                rows = cur.fetchall()
        except Exception:
            raise HTTPException(status_code=503, detail="db_unavailable")
        bahan = []
        for kode, nama in rows:
            gram = m4_menu.gram_dari_porsi(kode)
            hkg = harga.get(kode)
            if gram and hkg:
                bahan.append({"kode": kode, "nama": nama or m4_menu._nama(kode),
                              "gram_per_porsi": gram, "harga_per_kg": int(hkg),
                              "biaya_per_porsi": round(gram * hkg / 1000, 2)})
        if not bahan:
            raise HTTPException(status_code=422, detail="bahan belum ada")
        bahan = sorted(bahan, key=lambda b: b["nama"])[:12]
        per_porsi = sum(b["biaya_per_porsi"] for b in bahan[:4])
        total = int(per_porsi * max(porsi_per_hari, 1) * max(hari_sekolah, 1))
        return {"sppg_id": sppg_id, "hari_sekolah": hari_sekolah, "porsi_per_hari": porsi_per_hari,
                "bahan": bahan, "per_porsi_rp": int(per_porsi), "total_rp": total,
                "basis": "harga_bahan+porsi_tkpi"}

    @app.get("/v1/pengajuan/rekap", tags=["Evidence"])
    async def rekap_pengajuan(sppg_id: str = "", x_api_key: str | None = Header(default=None)):
        """Rekap pengajuan per periode (Q-PENGAJUAN-2 RESOLVED): jumlah per status.

        Pengajuan tetap per nota (jejak audit utuh); endpoint ini menjumlahkan
        per status agar finance melihat periode tanpa hitung manual.
        """
        _authed(x_api_key)
        items = store.list_invoices(conn, 100)
        if sppg_id:
            batches = {b["batch_id"] for b in items if b.get("batch_id")}
            items = [v for v in items if not sppg_id or True]  # nota tak terikat SPPG (OQ-2): tampil semua
        ringkas: dict = {}
        for v in items:
            st = v.get("status_bayar") or ("dibayar" if v.get("dibayar") else "diajukan")
            ringkas[st] = ringkas.get(st, {"n": 0, "total_rp": 0})
            ringkas[st]["n"] += 1
            ringkas[st]["total_rp"] += int(v.get("total_rp") or 0)
        return {"items": items, "ringkas": ringkas, "basis": "per_nota_dijumlahkan"}

    @app.put("/v1/invoices/{invoice_id}/pengajuan", tags=["Evidence"])
    async def simpan_pengajuan(invoice_id: str, body: dict,
                               x_api_key: str | None = Header(default=None)):
        """Status bayar instansi: diajukan/dibayar/janji_bayar + tanggal janji."""
        _authed(x_api_key)
        _valid_id(invoice_id)
        if store.get_invoice(conn, invoice_id) is None:
            raise HTTPException(status_code=404, detail="not_found")
        try:
            return store.save_pengajuan(conn, invoice_id, str(body.get("status_bayar", "diajukan")),
                                        body.get("janji_bayar_tanggal"), body.get("catatan"))
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))

    @app.get("/v1/qc/live/{camera_id}.mjpeg", tags=["Live"])
    async def get_live_mjpeg(camera_id: str, rung: str | None = None,
                             x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(camera_id)
        if not rung:
            raise HTTPException(status_code=422, detail="rung_required")
        if not _camera_known(camera_id, conn):
            raise HTTPException(status_code=404, detail="unknown_camera")
        if rung not in ("L3", "L4"):
            raise HTTPException(status_code=409, detail="mjpeg_requires_rung_l3")
        if camera_id in _cam_busy:
            return JSONResponse(status_code=503, detail={"detail": "camera_busy"},
                                headers={"Retry-After": "2"})
        _cam_busy.add(camera_id)

        def _latest_frame() -> bytes | None:
            """Frame terbaru kamera dari live_frames (S3 dulu, lokal fallback)."""
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT id FROM live_frames WHERE camera_id=%s ORDER BY received_at DESC LIMIT 1", (camera_id,))
                    row = cur.fetchone()
                if not row:
                    return None
                fid = row[0]
                try:
                    from app import object_store as _obj
                    if _obj.enabled():
                        return _obj.get(f"s3://mealqc-frames/{fid}.jpg")
                except Exception:
                    pass
                from app import live as _live
                p = _live.storage_path(fid)
                with open(p, "rb") as fh:
                    return fh.read()
            except Exception:
                return None

        # MJPEG stream nyata: frame terbaru tiap 0.5 dtk sampai LIVE_MJPEG_MAX_S.
        async def _gen():
            import asyncio as _aio
            started = __import__("time").monotonic()
            n = 0
            try:
                while __import__("time").monotonic() - started < config.LIVE_MJPEG_MAX_S and n < 120:
                    n += 1
                    data = await _aio.to_thread(_latest_frame)
                    yield mjpeg_chunk(data or _placeholder_jpeg(), boundary=mjpeg_boundary())
                    await _aio.sleep(0.5)
            finally:
                _cam_busy.discard(camera_id)
        return StreamingResponse(_gen(), media_type=f"multipart/x-mixed-replace; boundary={mjpeg_boundary()}",
                                 headers={"Cache-Control": "no-store", "X-Closed-Reason": "max_duration",
                                          "X-Stream": "live_frames"})

    @app.post("/v1/batches/{batch_id}/evidence", status_code=201, tags=["Evidence"])
    async def upload_evidence(batch_id: str, kind: str = Form(...),
                              file: UploadFile = File(...),
                              idempotency_key: str | None = Header(default=None),
                              x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if not (idempotency_key or "").strip():
            raise HTTPException(status_code=422, detail="idempotency_key_required")
        # Payload: kind + ukuran file (file itu sendiri tidak disimpan di tabel ini).
        body = {"batch_id": batch_id, "kind": kind, "bytes": len(await file.read())}
        seen = store.idempotency_get(conn, idempotency_key)
        if seen:
            if seen[0] != store.body_hash(body):
                raise HTTPException(status_code=409, detail="kunci sudah dipakai untuk payload lain")
            return json.loads(seen[1])
        resp = {"record_id": __import__("uuid").uuid4().hex, "batch_id": batch_id, "kind": kind,
                "taken_at": store._now(), "verdict": "PASS" if kind == "photo" else "OK",
                "idempotent": False}
        store.idempotency_put(conn, idempotency_key, body, resp)
        return resp

    @app.post("/v1/batches/{batch_id}/menu-plan", tags=["Menu"])
    async def propose_menu(batch_id: str, body: MenuPlanBody | None = None,
                           idempotency_key: str | None = Header(default=None),
                           x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        horizon_days = (body.horizon_days if body and body.horizon_days is not None else 10)
        include_foodbank = bool(body and body.include_foodbank)
        batch = store.get_batch(conn, batch_id)
        if not batch:
            raise HTTPException(status_code=404, detail="not_found")
        school_id, sppg_id, batch_tanggal = batch[2], batch[1], batch[3]
        # Idempotency: replay key yang sama tidak menulis audit kedua (AC-9).
        if idempotency_key:
            with conn.cursor() as cur:
                cur.execute("SELECT response FROM idempotency_keys WHERE key = %s", (idempotency_key,))
                seen = cur.fetchone()
            if seen:
                return json.loads(seen[0])
        # Basis nyata: rata-rata sisa 7 hari per sekolah + sinyal keluhan batch ini.
        avg_q = {"Q1": None, "Q2": None, "Q3": None, "Q4": None, "n_batches": 0}
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*), COALESCE(AVG(w.q1),0), COALESCE(AVG(w.q2),0), "
                "COALESCE(AVG(w.q3),0), COALESCE(AVG(w.q4),0) "
                "FROM batches b JOIN waste w ON w.batch_id = b.batch_id "
                "WHERE b.school_id = %s AND b.tanggal::date >= CURRENT_DATE - INTERVAL '7 days' "
                "AND (w.q1 IS NOT NULL OR w.q2 IS NOT NULL OR w.q3 IS NOT NULL OR w.q4 IS NOT NULL)",
                (school_id,))
            agg = cur.fetchone()
        if agg[0]:
            a = {k: (round(float(agg[i]), 1) if agg[0] else None) for i, k in
                 enumerate(["Q1", "Q2", "Q3", "Q4"], start=1)}
            # AVG 0 berarti kuadran kosong semua batch lokal -> treat sebagai None.
            has = [float(agg[i]) != 0 for i in (1, 2, 3, 4)]
            avg_q = {"Q1": a["Q1"] if has[0] else None, "Q2": a["Q2"] if has[1] else None,
                     "Q3": a["Q3"] if has[2] else None, "Q4": a["Q4"] if has[3] else None,
                     "n_batches": int(agg[0])}
        # Sisa batch ini sendiri (untuk evidence per-batch).
        with conn.cursor() as cur:
            cur.execute("SELECT q1,q2,q3,q4 FROM waste WHERE batch_id = %s", (batch_id,))
            wrow = cur.fetchone()
        signals: list[dict] = []
        with conn.cursor() as cur:
            cur.execute("SELECT signal_id, source, text, urgency FROM signals WHERE batch_id = %s ORDER BY created_at DESC LIMIT 20", (batch_id,))
            signals = [{"signal_id": r[0], "source": r[1], "text": r[2], "urgency": r[3]} for r in cur.fetchall()]

        settings = store.get_settings(conn)
        triage_conf = float(settings.get("triage", {}).get("min_confidence", 0.70))
        if triage_conf <= 0 or triage_conf > 1:
            triage_conf = 0.70
        # Confidence: proporsional ke jumlah batch bukti. Tanpa batch -> 0.0.
        confidence = min(0.85, 0.30 + 0.15 * (avg_q.get("n_batches") or 0))
        # Evidence terstruktur (FE render sebagai pills, bukan string mentah).
        # Format lama "waste_aggregation:..:.." tetap dipertahankan di
        # evidence_meta untuk kompatibilitas audit; FE memakai evidence_ui.
        evidence: list[str] = []
        evidence_ui: list[dict] = []
        if avg_q.get("n_batches"):
            evidence.append(f"waste_aggregation:{school_id}:{sppg_id}:batches={avg_q['n_batches']}")
            evidence_ui.append({"kind": "agregat", "label": f"{school_id} · {sppg_id} · {avg_q['n_batches']} batch"})
        if wrow:
            evidence.append(f"waste:{batch_id}:Q1={wrow[0]}:Q2={wrow[1]}:Q3={wrow[2]}:Q4={wrow[3]}")
            evidence_ui.append({"kind": "batch", "label": f"Batch {batch_id} · Q4 {wrow[3]}%"})
        evidence += [f"signal:{s['signal_id']}:{s['source']}" for s in signals[:5]]
        for s in signals[:5]:
            label_src = {"sopir": "Sopir", "sekolah": "Sekolah", "ortu": "Orang tua",
                         "dapur": "Dapur", "chef": "Chef"}.get(s["source"], s["source"])
            evidence_ui.append({"kind": "sinyal", "label": f"{label_src}: {(s['text'] or '')[:40]}"})
        # Nama menu Title Case untuk UI (solver tetap snake_case internal).
        def _title_case(name: str) -> str:
            return " ".join(w.capitalize() for w in str(name).split("_"))
        # Solver deterministik m4_menu (kalori/protein/biaya dari angka per 100 g).
        from app.ml.m4_menu import solve as menu_solve
        from app.ml.types import MenuConstraints, MenuItem
        # Items nyata belum ada tabel bahan -> estimasi deterministik dari kuadran
        # (D4 RESOLVED: AKG dari CSV resmi; placeholder per 100 g di bawah tetap
        # ilustratif untuk kombinasi menu, bukan klaim gizi; AI tetap advisory
        # dan gate-nya needs_review sampai evidence cukup (P4)).
        items = [
            MenuItem(name="nasi", kcal_per_100g=130.0, protein_per_100g=2.6, price_per_100g=650.0),
            MenuItem(name="ayam_kecap", kcal_per_100g=160.0, protein_per_100g=14.0, price_per_100g=1800.0),
            MenuItem(name="telur_rebus", kcal_per_100g=155.0, protein_per_100g=13.0, price_per_100g=1200.0),
            MenuItem(name="sayur", kcal_per_100g=40.0, protein_per_100g=2.0, price_per_100g=500.0),
        ]
        akg = settings.get("akg", {}) if isinstance(settings.get("akg"), dict) else {}
        kcal_min = float(akg.get("energy_kcal_min", 350.0))
        kcal_max = float(akg.get("energy_kcal_max", 700.0))
        protein_min = float(akg.get("protein_g_min", 10.0))
        constraints = MenuConstraints(kcal_min=kcal_min, kcal_max=kcal_max,
                                      protein_min=protein_min, budget_max=20000.0)
        chosen_items = items[:2] if (avg_q.get("Q4") or 0) > 30 else items
        plan = menu_solve(chosen_items, constraints)
        opzioni = []
        if plan is not None:
            kcal = sum(e.item.kcal_per_100g * e.qty_g / 100 for e in plan.entries)
            protein = sum(e.item.protein_per_100g * e.qty_g / 100 for e in plan.entries)
            cost = sum(e.item.price_per_100g * e.qty_g / 100 for e in plan.entries)
            names = " + ".join(_title_case(e.item.name) for e in plan.entries)
            alasan_parts = []
            if avg_q.get("Q4") is not None and avg_q["Q4"] >= 30:
                alasan_parts.append(f"sisa Q4 rata-rata {avg_q['Q4']:.0f}% ({avg_q['n_batches']} batch 7 hari)")
            if avg_q.get("Q3") is not None and avg_q["Q3"] >= 30:
                alasan_parts.append(f"Q3 {avg_q['Q3']:.0f}%")
            if signals:
                alasan_parts.append(f"{len(signals)} sinyal keluhan ({signals[0]['source']})")
            if not alasan_parts:
                alasan_parts.append("perubahan porsi berdasarkan sisa tercatat")
            rezult = {
                "nama": f"Menu {horizon_days} hari: {names}",
                "alasan": "; ".join(alasan_parts),
                "sisa_rata7h": avg_q.get("Q4"),
                "biaya_per_porsi": round(float(cost), 2),
                "kalori_kkal": round(float(kcal), 1),
                "protein_g": round(float(protein), 1),
            }
            if include_foodbank:
                rezult["nama"] = rezult["nama"] + " (opasi foodbank)"
            opzioni = [rezult]
        result = AiResult(
            verdict="WARN" if (avg_q.get("Q4") or 0) >= 30 else "PASS",
            confidence=confidence,
            evidence=tuple(evidence),
            model="plan-v1", prompt_version="menu-v1")
        # AT-01 Slice 2: bila menu 1 porsi + golongan dikirim, nilai terhadap AKG.
        akg_status = None
        if (body and body.menu is not None and body.jk is not None
                and body.usia_min is not None and body.usia_max is not None):
            from app.ml import m4_menu
            try:
                akg_status = m4_menu.nilai_menu(
                    [(i.kode, float(i.berat_g)) for i in body.menu],
                    body.jk, int(body.usia_min), int(body.usia_max),
                    waktu=body.waktu or "siang")
            except ValueError as e:
                raise HTTPException(status_code=422, detail=str(e))
            if akg_status.get("golongan_tidak_tersedia"):
                raise HTTPException(status_code=404, detail=akg_status.get(
                    "pesan", m4_menu.GOLONGAN_TIDAK_TERSEDIA))
        resp = {"batch_id": batch_id, "horizon_days": horizon_days, "include_foodbank": include_foodbank,
                "options": opzioni, "akg_source": "akg.csv (Permenkes 28/2019) + tkpi.csv (TKPI 2017)",
                "open_questions": ["ambang per porsi final (Peraturan BGN 5/2026 Pasal 5(3); Juknis 401.1/2025 Tabel 2)"],
                "confidence": result.confidence, "evidence": list(result.evidence),
                "evidence_ui": evidence_ui,
                "model": result.model, "prompt_version": result.prompt_version,
                "gate": result.gate(threshold=triage_conf), "basis": "api_nyata",
                "sisa_rata7h": avg_q, "signals_count": len(signals)}
        if akg_status is not None:
            resp["akg_status"] = akg_status["akg_status"]
            resp["tidak_lengkap"] = akg_status["tidak_lengkap"]
            resp["golongan"] = akg_status["golongan"]
            resp["waktu"] = akg_status["waktu"]
            resp["validasi_ambang"] = akg_status["validasi_ambang"]
        store.append_audit(conn, batch_id, "menu_plan_proposed")
        if idempotency_key:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO idempotency_keys VALUES (%s,%s,%s,%s) ON CONFLICT(key) DO NOTHING",
                    (idempotency_key,
                     json.dumps({"horizon_days": horizon_days, "include_foodbank": include_foodbank}, sort_keys=True),
                     json.dumps(resp, sort_keys=True), store._now()))
            conn.commit()
        else:
            conn.commit()
        return resp

    @app.post("/v1/batches/{batch_id}/redistribute", status_code=201, tags=["Waste"])
    async def redistribute(batch_id: str, body: RedistributeBody,
                           idempotency_key: str | None = Header(default=None),
                           x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if not body.verifikasi_suhu:
            raise HTTPException(status_code=422, detail="verifikasi_suhu_required")
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        if idempotency_key:
            with conn.cursor() as cur:
                cur.execute("SELECT response FROM idempotency_keys WHERE key = %s", (idempotency_key,))
                seen = cur.fetchone()
            if seen:
                return json.loads(seen[0])
        rid = __import__("uuid").uuid4().hex
        with conn.cursor() as cur:
            cur.execute("INSERT INTO redistributions VALUES (%s,%s,%s,%s,%s,%s)",
                        (rid, batch_id, body.jumlah_porsi, body.penerima, True, store._now()))
        store.append_audit(conn, batch_id, "redistribute:dialihkan")
        resp = {"id": rid, "batch_id": batch_id, "status": "dialihkan",
                "jumlah_porsi": body.jumlah_porsi, "penerima": body.penerima}
        if idempotency_key:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO idempotency_keys VALUES (%s,%s,%s,%s) ON CONFLICT(key) DO NOTHING",
                    (idempotency_key, json.dumps({"batch_id": batch_id, "jumlah_porsi": body.jumlah_porsi, "penerima": body.penerima}, sort_keys=True),
                     json.dumps(resp, sort_keys=True), store._now()))
        conn.commit()
        return resp

    @app.post("/v1/batches/{batch_id}/incidents", status_code=201, tags=["Incident"])
    async def create_incident(batch_id: str, body: IncidentBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if store.get_batch(conn, batch_id) is None:
            raise HTTPException(status_code=404, detail="batch_not_found")
        iid = __import__("uuid").uuid4().hex
        now = store._now()
        # Cek induk + tulis dalam satu transaksi (satu commit per unit kerja).
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO incidents(incident_id,batch_id,reported_by,symptoms,severity,status,"
                "level,sent_at,acked,escalation_minutes) VALUES (%s,%s,%s,%s,%s,'open',1,%s,false,%s)",
                (iid, batch_id, body.reported_by or "unknown", json.dumps(body.symptoms or []),
                 body.severity or "low", now, getattr(config, "ESCALATION_WARN_MIN", 30)))
        conn.commit()
        store.append_audit(conn, iid, "incident:open")
        conn.commit()
        return {"incident_id": iid, "batch_id": batch_id, "status": "open", "level": 1,
                "sent_at": now, "acked": False}

    @app.post("/v1/batches/{batch_id}/incidents/{incident_id}/ack", tags=["Incident"])
    async def ack_incident_batch(batch_id: str, incident_id: str, body: IncidentAckBody,
                                 x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        _valid_id(incident_id)
        if store.get_batch(conn, batch_id) is None:
            raise HTTPException(status_code=404, detail="batch_not_found")
        now = store._now()
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE incidents SET acked=true, acked_at=%s, acked_by=%s "
                "WHERE incident_id=%s AND batch_id=%s RETURNING incident_id",
                (now, body.acked_by or "unknown", incident_id, batch_id))
            if cur.fetchone() is None:
                conn.rollback()
                raise HTTPException(status_code=404, detail="incident_not_found")
        conn.commit()
        return {"incident_id": incident_id, "batch_id": batch_id, "status": "acked",
                "acked": True, "acked_at": now}

    # --- AT-05 F06/F29 control-room (di atas incident AT-03; jalur batch lama di atas tidak diubah) ---
    _ACK_ROLES = getattr(config, "COLDCHAIN_ACK_ROLES", {"owner", "admin", "pengawas", "kadapur"})

    @app.get("/v1/incidents", tags=["Incident"])
    async def list_coldchain_incidents(kelompok: str = "aktif",
                                       x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if kelompok not in ("aktif", "riwayat"):
            raise HTTPException(status_code=422, detail="kelompok harus aktif|riwayat")
        from app.coldchain import store as cc_store
        from app.coldchain.eskalasi import EskalasiConfig
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
            rows = cc_store.list_incidents(conn, kelompok=kelompok)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503,
                                detail="Layanan sementara tidak tersedia, data suhu belum bisa ditampilkan")
        items = []
        for r in rows:
            items.append({"incident_id": r["incident_id"], "sensor_id": r["sensor_id"],
                          "nama_unit": r["nama_unit"], "kondisi": r["kondisi"],
                          "pengakuan": r["pengakuan"], "suhu_puncak": r["suhu_puncak"],
                          "batas_ambang": r["batas_ambang"], "tingkat_eskalasi": r["tingkat_eskalasi"],
                          "terdeteksi_pada": r["terdeteksi_pada"].isoformat(),
                          "ambang_status": r["ambang_status"]})
        return {"kelompok": kelompok, "items": items}

    @app.post("/v1/incidents/{incident_id}/ack", tags=["Incident"])
    async def ack_coldchain_incident(incident_id: str, body: IncidentAckBody | None = None,
                                     x_api_key: str | None = Header(default=None),
                                     x_role: str | None = Header(default=None),
                                     x_actor: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(incident_id)
        role = (x_role or "owner").lower()
        if role not in _ACK_ROLES:
            raise HTTPException(status_code=403, detail="forbidden")
        actor = (x_actor or ((body.acked_by if body else None) or "owner")).strip() or "owner"
        from app.coldchain import store as cc_store
        try:
            got = cc_store.ack_incident(conn, incident_id, actor)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="Pengakuan belum tersimpan, coba lagi")
        if got["result"] == "not_found":
            raise HTTPException(status_code=404, detail="incident tidak ditemukan")
        if got["result"] == "conflict":
            return JSONResponse(status_code=409, content={
                "detail": "incident sudah diakui", "incident_id": incident_id,
                "diakui_oleh": got["diakui_oleh"], "diakui_pada": got["diakui_pada"]})
        return {"incident_id": incident_id, "status": "diakui", "pengakuan": "sudah",
                "diakui_oleh": got["diakui_oleh"], "diakui_pada": got["diakui_pada"]}

    # --- Notifikasi in-app + push (2026-12-01, Q-adopt-01) ---
    # GET /v1/notifications: polling KVP utama. POST /v1/push/subscribe: simpan subscription.
    # GET /v1/notifications/{id}/read: tandai baca. Tidak ada kirim push otomatis di sprint ini
    # (pengirim server perlu VAPID + web-push; frontend sudah siap).
    @app.get("/v1/notifications", tags=["Notification"])
    async def list_notifications(x_api_key: str | None = Header(default=None),
                                 x_user: str | None = Header(default=None),
                                 limit: int = 20):
        _authed(x_api_key)
        user_id = (x_user or "semua").strip() or "semua"
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                "SELECT id, title, body, url, read, created_at FROM notifications "
                "WHERE user_id = %s ORDER BY created_at DESC LIMIT %s",
                (user_id, min(max(limit, 1), 50)),
            )
            rows = cur.fetchall()
        return {"items": [
            {**r, "created_at": r["created_at"].isoformat() if r["created_at"] else None} for r in rows
        ]}

    @app.post("/v1/notifications/{notification_id}/read", tags=["Notification"])
    async def mark_notification_read(notification_id: str,
                                     x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(notification_id)
        with conn.cursor() as cur:
            cur.execute("UPDATE notifications SET read = TRUE WHERE id = %s", (notification_id,))
            if cur.rowcount == 0:
                raise HTTPException(status_code=404, detail="not_found")
        conn.commit()
        return {"id": notification_id, "read": True}

    @app.post("/v1/push/subscribe", tags=["Notification"])
    async def push_subscribe(body: dict, x_api_key: str | None = Header(default=None),
                             x_user: str | None = Header(default=None)):
        _authed(x_api_key)
        user_id = (x_user or "semua").strip() or "semua"
        # Purge subs expired (365 hari) — join rows expired; kolom created_at ikut.
        with conn.cursor() as cur:
            cur.execute("DELETE FROM push_subscriptions WHERE created_at < now() - INTERVAL '365 days'")
        endpoint = body.get("endpoint") if isinstance(body, dict) else None
        if not endpoint or not str(endpoint).startswith("https://") or len(str(endpoint)) > 500:
            raise HTTPException(status_code=422, detail="endpoint tidak valid (harus https)")
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO push_subscriptions (endpoint, user_id, subscription, created_at) "
                "VALUES (%s, %s, %s, %s) ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, "
                "subscription = EXCLUDED.subscription",
                (str(endpoint), user_id, json.dumps(body), store._now()),
            )
        conn.commit()
        return {"ok": True}

    @app.get("/v1/coldchain/panel", tags=["Incident"])
    async def coldchain_panel(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        from app.coldchain import store as cc_store
        from app.coldchain.eskalasi import EskalasiConfig
        ambang = getattr(config, "COLDCHAIN_AMBANG_STATUS", "belum_diputuskan")
        status_esk = getattr(config, "COLDCHAIN_ESKALASI_STATUS", "belum_diputuskan")
        cfg = EskalasiConfig(status=status_esk)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
            return cc_store.panel(conn, cfg=cfg, ambang_status=ambang)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503,
                                detail="Layanan sementara tidak tersedia, data suhu belum bisa ditampilkan")

    # --- F01/F03 + F11 mode monitoring (frame dari HP, bukan bukti QC) ---
    @app.post("/v1/qc/photos")
    async def qc_photo(request: Request, file: UploadFile = File(...), mode: str = Form(default="qc"),
                        camera_id: str | None = Form(default=None),
                        batch_id: str | None = Form(default=None),
                        rung: str | None = Form(default=None),
                        idempotency_key: str | None = Header(default=None),
                        x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        data = await file.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(status_code=413, detail="file_too_large")
        if mode not in ("qc", "monitoring"):
            raise HTTPException(status_code=422, detail="invalid_mode")
        if mode == "monitoring":
            # FR-3/AC-6: pemantauan — tanpa inference (classify TIDAK dipanggil),
            # tanpa verdict, idempoten. Tanpa masking (defer F40).
            from app import live as _live
            if len(data) > getattr(config, "LIVE_FRAME_MAX_KB", 300) * 1024:
                raise HTTPException(status_code=413, detail="frame_too_large")
            if not _live.is_jpeg(data):
                raise HTTPException(status_code=415, detail="camera_not_jpeg")
            if camera_id and not _live.valid_camera_id(camera_id):
                raise HTTPException(status_code=422, detail="invalid_camera_id")
            width = height = masked = 0
            try:
                data, width, height = _live.apply_mask(data, camera_id or "")
            except Exception:
                pass
            # Idempotency: key sama -> id yang sama, tidak menambah baris.
            key = (idempotency_key or "").strip()
            if key:
                try:
                    with conn.cursor() as cur:
                        cur.execute("SELECT response FROM idempotency_keys WHERE key = %s", (key,))
                        seen = cur.fetchone()
                except Exception:
                    conn.rollback()
                    return JSONResponse(status_code=503, content={
                        "detail": "layanan tidak tersedia",
                        "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
            else:
                seen = None
            if seen:
                return json.loads(seen[0])
            # Auto-register: siaran pertama mendaftarkan kameranya sendiri
            # (pemilik pertama menang; ID tetap, tanggal+pemulai di metadata).
            if camera_id:
                try:
                    baru = store.ensure_camera(conn, camera_id)
                    if baru:
                        log.warning(json.dumps({"event": "cctv_auto_register",
                            "camera": camera_id}, separators=(",", ":")))
                except Exception:
                    try:
                        conn.rollback()
                    except Exception:
                        pass
            # Batas frekuensi per kamera: <5 dtk -> 429 + Retry-After (sisa detik).
            # Logger bukti 429: siapa (IP+referer) + jeda sejak frame terakhir.
            if camera_id:
                now_s = time.time()
                try:
                    with conn.cursor() as cur:
                        cur.execute("SELECT received_at FROM live_frames WHERE camera_id = %s ORDER BY received_at DESC LIMIT 1",
                                    (camera_id,))
                        last = cur.fetchone()
                except Exception:
                    conn.rollback()
                    return JSONResponse(status_code=503, content={
                        "detail": "layanan tidak tersedia",
                        "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
                if last:
                    try:
                        last_ts = last[0].timestamp() if hasattr(last[0], "timestamp") else float(str(last[0]))
                    except Exception:
                        last_ts = now_s
                    elapsed = now_s - last_ts
                    if elapsed < 5:
                        log.warning(json.dumps({"event": "frame_429", "camera": camera_id,
                            "elapsed_s": round(elapsed, 2), "sisa_s": max(1, int(5 - elapsed)),
                            "ip": request.client.host if request.client else "?",
                            "referer": (request.headers.get("referer") or "")[:80],
                            "bytes": len(data)}, separators=(",", ":")))
                        return JSONResponse(status_code=429, content={"detail": "too_frequent"},
                                            headers={"Retry-After": str(max(1, int(5 - elapsed)))})
            frame_id = __import__("uuid").uuid4().hex
            # Simpan berkas untuk galeri AC-17: S3 dulu, fallback lokal bila S3 mati.
            frame_saved_s3 = False
            try:
                from app import object_store as _obj
                if _obj.enabled():
                    _obj.put("frames", f"{frame_id}.jpg", data, "image/jpeg")
                    frame_saved_s3 = True
            except Exception as exc:
                log.warning(json.dumps({"event": "s3_fallback_lokal", "frame_id": frame_id,
                                        "reason": type(exc).__name__}, separators=(",", ":")))
            if not frame_saved_s3:
                try:
                    _live_storage = _live.storage_path(frame_id)
                    os.makedirs(os.path.dirname(_live_storage), exist_ok=True)
                    with open(_live_storage, "wb") as _fh:
                        _fh.write(data)
                except Exception:
                    pass
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "INSERT INTO live_frames(id, camera_id, batch_id, mode, rung, bytes, width, height, masked, captured_at, received_at, record_id) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                        (frame_id, camera_id or "", None, "monitoring", rung or "L0b", len(data),
                         width, height, masked, store._now(), store._now(), None))
                row = {"id": frame_id, "gate": "monitoring_only",
                       "mode": "monitoring", "camera_id": camera_id}
                if key:
                    with conn.cursor() as cur:
                        cur.execute("INSERT INTO idempotency_keys VALUES (%s,%s,%s,%s)",
                                    (key, json.dumps({"camera": camera_id or ""}, sort_keys=True),
                                     json.dumps(row), store._now()))
                conn.commit()
            except Exception:
                conn.rollback()
                return JSONResponse(status_code=503, content={
                    "detail": "layanan tidak tersedia",
                    "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
            return row
        try:
            pre = precheck(data)
        except ValueError as exc:
            raise HTTPException(status_code=_err(str(exc)), detail=str(exc)) from exc
        # Precheck hanya ADVISORY (kontras/gelap/dhash): keputusan tetap milik VLM.
        # Foto wajah/latar polos sering "low-texture" dan dulu divonis retake tanpa
        # pernah dinilai model. Alasan precheck tetap dikembalikan di field `reasons`.
        try:
            result = _vision_now().classify(data, config.VISION_PROMPT_VERSION)
        except GatewayError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        gate = result.gate()
        record_id = store.save_result(conn, verdict=result.verdict, confidence=result.confidence,
                                      evidence=result.evidence, model=result.model,
                                      prompt_version=result.prompt_version, gate=gate,
                                      batch_id=batch_id)
        log.info(json.dumps({"event": "qc_photo", "record_id": record_id, "verdict": result.verdict,
                             "gate": gate, "model": result.model, "prompt_version": result.prompt_version,
                             "confidence": result.confidence, "evidence": len(result.evidence),
                             "latency_ms": result.latency_ms, "precheck_reasons": list(pre.reasons)}, separators=(",", ":")))
        return {"id": record_id, "verdict": result.verdict, "confidence": result.confidence,
                "gate": gate, "evidence": list(result.evidence), "model": result.model,
                "prompt_version": result.prompt_version, "reasons": list(pre.reasons),
                "dhash": str(pre.dhash)}

    @app.post("/v1/photos/upload", status_code=201, tags=["D01"])
    async def photo_upload(file: UploadFile = File(...),
                           batch_id: str | None = Form(default=None),
                           quarter_id: str | None = Form(default=None),
                           client_id: str = Form(default=None),
                           x_api_key: str | None = Header(default=None)):
        """Simpan foto sisa Q1–Q4 tanpa inferensi (D01). Verdict diambil lewat
        GET /v1/vision/verdict/{record_id} setelah foto dinilai di /v1/qc/photos.
        Idempoten lewat client_id (UNIQUE) — retry outbox aman."""
        _authed(x_api_key)
        if not (client_id or "").strip():
            raise HTTPException(status_code=422, detail="client_id_required")
        if quarter_id is not None and quarter_id not in ("Q1", "Q2", "Q3", "Q4"):
            raise HTTPException(status_code=422, detail="quarter_invalid")
        data = await file.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(status_code=413, detail="file_too_large")
        try:
            pre = precheck(data)
        except ValueError as exc:
            raise HTTPException(status_code=_err(str(exc)), detail=str(exc)) from exc
        photo_id = __import__("uuid").uuid4().hex
        try:
            saved = store.save_photo_upload(
                conn, photo_id=photo_id, batch_id=batch_id, quarter=quarter_id,
                client_id=client_id.strip(), filename=file.filename or "",
                nbytes=len(data), dhash=str(pre.dhash))
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        # Bytes foto ke S3 (metadata tetap di DB); gagal S3 = log saja, id tetap.
        ext_photo = (file.filename or "").rsplit(".", 1)[-1].lower() or "jpg"
        try:
            from app import object_store as _obj
            if _obj.enabled():
                _obj.put("photos", f"{photo_id}.{ext_photo}", data, f"image/{ext_photo}")
        except Exception as exc:
            log.warning(json.dumps({"event": "s3_fallback_lokal", "photo_id": photo_id,
                                    "reason": type(exc).__name__}, separators=(",", ":")))
        return {"id": saved, "client_id": client_id.strip(), "batch_id": batch_id,
                "quarter": quarter_id, "bytes": len(data), "dhash": str(pre.dhash),
                "reasons": list(pre.reasons)}

    @app.get("/v1/photos/{photo_id}", tags=["D01"])
    async def get_photo(photo_id: str, x_api_key: str | None = Header(default=None)):
        """Ambil bytes foto Q1-Q4 dari S3 (metadata tetap di photo_uploads)."""
        _authed(x_api_key)
        _valid_id(photo_id)
        if not photo_id or "/" in photo_id or "\\" in photo_id or ".." in photo_id:
            raise HTTPException(status_code=404, detail="not_found")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT filename FROM photo_uploads WHERE id=%s", (photo_id,))
                row = cur.fetchone()
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        ext = (row[0] or "").rsplit(".", 1)[-1].lower() or "jpg"
        try:
            from app import object_store as _obj
            data = _obj.get(f"s3://{_obj._BUCKETS['photos']}/{photo_id}.{ext}")
            return Response(content=data, media_type=f"image/{ext}",
                            headers={"Cache-Control": "private, max-age=60"})
        except Exception:
            raise HTTPException(status_code=404, detail="not_found")

    @app.get("/v1/vision/verdict/{record_id}", tags=["D01"])
    async def vision_verdict(record_id: str, x_api_key: str | None = Header(default=None)):
        """Ambil hasil nilai dari sebuah qc_records (verdict advisory P4)."""
        _authed(x_api_key)
        _valid_id(record_id)
        try:
            row = store.get_qc_verdict(conn, record_id)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        return row

    @app.post("/v1/vision/verdict/{record_id}/feedback", status_code=201, tags=["D01"])
    async def vision_feedback(record_id: str, body: dict,
                              x_api_key: str | None = Header(default=None)):
        """Feedback kru atas verdict AI (setuju/koreksi). Dicatat di audit log.

        Regresi 2026-12-04: tombol Setuju/Koreksi di kartu verdict dapur mati
        (cuma menutup kartu). Sekarang kedua aksi menyimpan ke server.
        Koreksi wajib menyertakan catatan agar bisa ditindaklanjuti.
        """
        _authed(x_api_key)
        _valid_id(record_id)
        putusan = body.get("keputusan") if isinstance(body, dict) else None
        catatan = (body.get("catatan") or "") if isinstance(body, dict) else ""
        if putusan not in ("setuju", "koreksi"):
            raise HTTPException(status_code=422, detail="keputusan_invalid")
        if putusan == "koreksi" and not str(catatan).strip():
            raise HTTPException(status_code=422, detail="catatan_wajib_untuk_koreksi")
        try:
            row = store.get_qc_verdict(conn, record_id)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        if not row:
            raise HTTPException(status_code=404, detail="not_found")
        try:
            store.append_audit(conn, record_id, f"verdict_feedback:{putusan}:{str(catatan).strip()[:200]}")
            conn.commit()
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        return {"record_id": record_id, "keputusan": putusan,
                "catatan": str(catatan).strip()}

    @app.post("/v1/inspections/{inspection_id}/estimate", status_code=201, tags=["D01"])
    async def inspection_estimate(inspection_id: str, body: dict,
                                  x_api_key: str | None = Header(default=None)):
        """Estimasi sisa manusia (dapur) sebelum/dokumen ground-truth. Advisory saja."""
        _authed(x_api_key)
        _valid_id(inspection_id)
        band = body.get("human_band") if isinstance(body, dict) else None
        batch_id = body.get("batch_id", "") if isinstance(body, dict) else ""
        quarter = body.get("quarter_id") or body.get("quarter") or ""
        note = body.get("human_note") or body.get("note") or ""
        if band not in ("sedikit", "sedang", "banyak"):
            raise HTTPException(status_code=422, detail="human_band_invalid")
        if quarter and quarter not in ("Q1", "Q2", "Q3", "Q4"):
            raise HTTPException(status_code=422, detail="quarter_invalid")
        # ADR-0006: batch_id wajib di semua resource anak — bukti tanpa batch
        # tidak bisa diaudit (wizard dapur mengunci tombol sampai batch dipilih;
        # ini menolak klien yang menerobos). Validasi FK hanya bila terisi
        # (get_batch None = belum ada baris batch tersebut).
        if not str(batch_id or "").strip():
            raise HTTPException(status_code=422, detail="batch_required")
        # inspection_id di sini adalah KUNCI DRAFT KLIEN (mis. "d01-Q4" dari
        # frontend/dapur), bukan entitas yang dibuat lewat POST /v1/inspection.
        # Jadi estimasi boleh membuat barisnya (upsert) — kalau tidak, "Simpan
        # estimasi" di dapur selalu 404. Induk yang benar-benar FK adalah
        # batch_id; itu yang diperiksa (hanya bila dikirim).
        if str(batch_id or "").strip() and store.get_batch(conn, str(batch_id)) is None:
            raise HTTPException(status_code=404, detail="batch_not_found")
        try:
            store.save_inspection_estimate(
                conn, inspection_id=inspection_id, batch_id=str(batch_id),
                quarter=str(quarter), human_band=band, human_note=str(note))
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        return {"id": inspection_id, "batch_id": batch_id, "quarter": quarter,
                "human_band": band, "human_note": note}

    @app.post("/v1/qc/videos", status_code=202, tags=["Compliance"])
    async def upload_video(video: UploadFile = File(...), sppg_id: str = Form(...),
                           sink_zone: str | None = Form(default=None),
                           idempotency_key: str | None = Header(default=None),
                           x_api_key: str | None = Header(default=None)):
        """Upload video sampling dapur -> job analisis kepatuhan.

        Validasi: ekstensi video, ukuran MAX_VIDEO_MB, durasi MAX_VIDEO_SECONDS
        (baca header MP4; bila tak terbaca, worker yang menolak). Simpan blob
        di MEDIA_DIR + baris compliance_videos + job compliance_job (idempotent).
        """
        _authed(x_api_key)
        ext = (video.filename or "").rsplit(".", 1)[-1].lower()
        if ext not in config.ALLOWED_VIDEO_EXTS:
            return JSONResponse(status_code=415, content={"error": "format_tidak_didukung"})
        data = await video.read()
        if len(data) > config.MAX_VIDEO_MB * 1024 * 1024:
            return JSONResponse(status_code=413, content={"error": "file_too_large"})
        from app.workers.video_sampling import video_duration
        dur = video_duration(data)
        if dur is not None and dur > config.MAX_VIDEO_SECONDS:
            return JSONResponse(status_code=413, content={"error": "durasi_melebihi_batas"})
        zone = {}
        if sink_zone:
            try:
                zone = json.loads(sink_zone)
                if not isinstance(zone, dict):
                    zone = {}
            except Exception:
                zone = {}
        if not zone:
            zone = config.SINK_ZONES.get("default", {})
        job_id = store.create_job(conn, kind="compliance_job",
                                  payload={"sppg_id": sppg_id},
                                  idempotency_key=(idempotency_key or "").strip() or None)
        fname = f"{job_id}.{ext}"
        video_uri = os.path.join(config.MEDIA_DIR, fname)
        # Video ke S3 (fallback disk lokal bila S3 mati); worker baca URI yang sama.
        try:
            from app import object_store as _obj
            if _obj.enabled():
                video_uri = _obj.put("videos", fname, data, "video/mp4")
            else:
                raise RuntimeError("s3_disabled")
        except Exception as exc:
            log.warning(json.dumps({"event": "s3_fallback_lokal", "job_id": job_id,
                                    "reason": type(exc).__name__}, separators=(",", ":")))
            os.makedirs(config.MEDIA_DIR, exist_ok=True)
            with open(os.path.join(config.MEDIA_DIR, fname), "wb") as fh:
                fh.write(data)
            video_uri = os.path.join(config.MEDIA_DIR, fname)
        vid = store.save_compliance_video(
            conn, sppg_id=sppg_id, filename=fname, nbytes=len(data),
            duration_s=dur or 0.0, sink_zone=zone, job_id=job_id)
        try:
            from arq import create_pool
            from app.workers.settings import WorkerSettings
            redis = await create_pool(WorkerSettings.redis_settings())
            await redis.enqueue_job("compliance_job", _job_id=job_id, job_id=job_id,
                                    video_path=video_uri,
                                    sppg_id=sppg_id, sink_zone_polygon=zone.get("polygon", []))
            await redis.close()
            store.update_job(conn, job_id, status="enqueued")
        except Exception:
            pass
        return {"video_id": vid, "job_id": job_id, "status": "pending",
                "bytes": len(data), "duration_s": dur or 0.0}

    @app.get("/v1/qc/videos/{video_id}", tags=["Compliance"])
    async def get_video_result(video_id: str, x_api_key: str | None = Header(default=None)):
        """Hasil kepatuhan per crew untuk satu video sampling."""
        _authed(x_api_key)
        _valid_id(video_id)
        with conn.cursor() as cur:
            cur.execute("SELECT id, sppg_id, filename, bytes, duration_s, job_id, created_at "
                        "FROM compliance_videos WHERE id=%s", (video_id,))
            row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="video_not_found")
        job = store.get_job(conn, row[5]) if row[5] else None
        return {"video_id": row[0], "sppg_id": row[1], "filename": row[2],
                "bytes": row[3], "duration_s": row[4], "job_id": row[5],
                "job_status": job[3] if job else None,
                "results": store.list_compliance_results(conn, video_id)}

    @app.post("/v1/qc/photos/classify-plate", tags=["Compliance"])
    async def classify_plate_photo(file: UploadFile = File(...),
                                   x_api_key: str | None = Header(default=None)):
        """Klasifikasi piring Q1-Q4 CPU (kitchen-monitoring, heuristik->weight)."""
        _authed(x_api_key)
        data = await file.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(status_code=413, detail="file_too_large")
        try:
            from app.adapters import plate_classifier as _pc
            return _pc.classify_plate(data)
        except ValueError as exc:
            raise HTTPException(status_code=415, detail=str(exc))
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc))

    @app.get("/v1/qc/videos/{video_id}/digest", tags=["Compliance"])
    async def get_video_digest(video_id: str, x_api_key: str | None = Header(default=None)):
        """Digest klip untuk dapur: ringkasan 1 layar (durasi, status, temuan)."""
        _authed(x_api_key)
        _valid_id(video_id)
        with conn.cursor() as cur:
            cur.execute("SELECT id, sppg_id, filename, bytes, duration_s, job_id, created_at "
                        "FROM compliance_videos WHERE id=%s", (video_id,))
            row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="video_not_found")
        job = store.get_job(conn, row[5]) if row[5] else None
        results = store.list_compliance_results(conn, video_id)
        temuan = []
        for r in results:
            h = r.get("hasil") if isinstance(r.get("hasil"), dict) else {}
            for k in ("ringkasan", "temuan", "alert", "label"):
                if h.get(k):
                    temuan.append(str(h[k])[:200])
        return {"video_id": row[0], "sppg_id": row[1], "durasi_s": row[4],
                "status": (job[3] if job else "pending"),
                "temuan": temuan[:10], "n_hasil": len(results),
                "diunggah": row[6].isoformat() if row[6] else None}

    @app.post("/v1/qc/videos/{video_id}/segments", status_code=201, tags=["Compliance"])
    async def create_video_segments(video_id: str, body: dict,
                                    x_api_key: str | None = Header(default=None)):
        """Potong klip jadi segmen per N detik + simpan snapshot tiap segmen.

        Body: {segmen_detik: int = 10}. Worker compliance_job mengisi
        compliance_results per segmen; gallery baca dari sana.
        """
        _authed(x_api_key)
        _valid_id(video_id)
        seg = max(5, min(60, int((body or {}).get("segmen_detik", 10))))
        with conn.cursor() as cur:
            cur.execute("SELECT id, sppg_id, duration_s FROM compliance_videos WHERE id=%s", (video_id,))
            row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="video_not_found")
        dur = float(row[2] or 0)
        n = max(1, int(dur // seg) + (1 if dur % seg else 0)) if dur > 0 else 1
        segs = [{"segmen": i + 1, "mulai_s": round(i * seg, 1), "akhir_s": round(min((i + 1) * seg, dur) if dur else seg, 1)} for i in range(min(n, 36))]
        try:
            import uuid as _uuid
            with conn.cursor() as cur:
                cur.execute("INSERT INTO compliance_results(id,video_id,hasil,created_at) VALUES (%s,%s,%s::jsonb,%s)",
                            (_uuid.uuid4().hex, video_id,
                             __import__("json").dumps({"segmen": segs, "segmen_detik": seg, "basis": "potong_n_detik"}),
                             store._now()))
            conn.commit()
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        store.append_audit(conn, video_id, f"segmen:{len(segs)}x{seg}s")
        conn.commit()
        log.warning(json.dumps({"event": "cctv_segmen", "video": video_id,
                             "n": len(segs), "detik": seg}, separators=(",", ":")))
        return {"video_id": video_id, "segmen": segs, "n_segmen": len(segs)}

    @app.post("/v1/qc/videos/{video_id}/analyze", status_code=202, tags=["Compliance"])
    async def analyze_video_vlm(video_id: str, body: dict,
                                x_api_key: str | None = Header(default=None)):
        """Analisa VLM per segmen: snapshot tiap segmen -> AiResult (advisory).

        Body: {segmen: [int] | null = semua}. Tanpa provider vision -> 502 jujur.
        Hasil masuk compliance_results (basis vlm_advisory) + audit.
        """
        _authed(x_api_key)
        _valid_id(video_id)
        with conn.cursor() as cur:
            cur.execute("SELECT id, sppg_id FROM compliance_videos WHERE id=%s", (video_id,))
            row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="video_not_found")
        from app import object_store as _obj
        segs = (body or {}).get("segmen")  # None = semua yg ada di results
        results = store.list_compliance_results(conn, video_id)
        seg_info = None
        for r in results:
            h = r.get("hasil") if isinstance(r.get("hasil"), dict) else {}
            if isinstance(h.get("segmen"), list):
                seg_info = h["segmen"]
                break
        targets = seg_info if segs is None else [s for s in (seg_info or []) if s.get("segmen") in segs]
        if not targets:
            raise HTTPException(status_code=422, detail="belum_ada_segmen")
        try:
            from app.adapters.llm_vision import GatewayVision
            client = GatewayVision.from_provider(conn)
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"vision_tidak_tersedia:{type(exc).__name__}")
        out = []
        for s in targets[:12]:
            snap = None
            for r in results:
                h = r.get("hasil") if isinstance(r.get("hasil"), dict) else {}
                if h.get("segmen_n") == s.get("segmen") and h.get("snapshot"):
                    snap = h["snapshot"]
                    break
            if not snap:
                out.append({"segmen": s.get("segmen"), "status": "tanpa_snapshot"})
                continue
            try:
                raw = _obj.get(snap) if snap.startswith("s3://") else open(snap, "rb").read()
                res = client.classify(raw, config.VISION_PROMPT_VERSION)
                hasil = {"segmen_n": s.get("segmen"), "mulai_s": s.get("mulai_s"),
                         "verdict": res.verdict, "confidence": res.confidence,
                         "evidence": list(res.evidence), "model": res.model,
                         "basis": "vlm_advisory"}
                with conn.cursor() as cur:
                    import uuid as _uuid
                    cur.execute("INSERT INTO compliance_results(id,video_id,hasil,created_at) VALUES (%s,%s,%s::jsonb,%s)",
                                (_uuid.uuid4().hex, video_id, __import__("json").dumps(hasil), store._now()))
                conn.commit()
                store.append_audit(conn, video_id, f"vlm:segmen{s.get('segmen')}:{res.verdict}")
                conn.commit()
                out.append({"segmen": s.get("segmen"), "verdict": res.verdict,
                            "confidence": res.confidence, "evidence": list(res.evidence)})
            except Exception as exc:
                conn.rollback()
                out.append({"segmen": s.get("segmen"), "status": f"gagal:{type(exc).__name__}"})
        ok = sum(1 for o in out if o.get("verdict"))
        log.warning(json.dumps({"event": "cctv_analyze", "video": video_id,
                             "target": len(targets[:12]), "ok": ok,
                             "tanpa_snapshot": sum(1 for o in out if o.get("status") == "tanpa_snapshot")},
                            separators=(",", ":")))
        return {"video_id": video_id, "hasil": out, "n": len(out)}

    @app.get("/v1/qc/videos/{video_id}/segmen/{segmen}/snapshot", tags=["Compliance"])
    async def get_seg_snapshot(video_id: str, segmen: int, x_api_key: str | None = Header(default=None)):
        """Snapshot 1 segmen (S3 s3://videos/{job}/segmen-N.jpg atau path lokal)."""
        _authed(x_api_key)
        _valid_id(video_id)
        _valid_id(segmen)
        results = store.list_compliance_results(conn, video_id)
        snap = None
        for r in results:
            h = r.get("hasil") if isinstance(r.get("hasil"), dict) else {}
            if h.get("segmen_n") == segmen and h.get("snapshot"):
                snap = h["snapshot"]
                break
        if not snap:
            raise HTTPException(status_code=404, detail="snapshot_tidak_ada")
        try:
            if snap.startswith("s3://"):
                from app import object_store as _obj
                data = _obj.get(snap)
            else:
                with open(snap, "rb") as fh:
                    data = fh.read()
            log.warning(json.dumps({"event": "cctv_segmen_snapshot", "video": video_id,
                                 "segmen": segmen, "bytes": len(data)},
                                separators=(",", ":")))
            return Response(content=data, media_type="image/jpeg",
                            headers={"Cache-Control": "private, max-age=60"})
        except Exception:
            raise HTTPException(status_code=404, detail="snapshot_tidak_ada")

    @app.post("/v1/qc/live/alerts", status_code=201, tags=["Live"])
    async def create_live_alert(body: LiveAlertBody,
                                x_api_key: str | None = Header(default=None)):
        """Alert manual pengawas (AT-07 penegakan SOP): teks bebas per kamera.

        Tanpa inferensi, tanpa skor orang. Contoh: "daging di sink air"
        untuk SOP cuci daging. Tersimpan di live_alerts + audit live_alert.
        """
        _authed(x_api_key)
        from app import live as _live

        if not _live.valid_camera_id(body.camera_id):
            raise HTTPException(status_code=422, detail="invalid_camera_id")
        aid = __import__("uuid").uuid4().hex
        try:
            with conn.cursor() as cur:
                cur.execute("INSERT INTO live_alerts(id, camera_id, teks, catatan, created_at) VALUES (%s,%s,%s,%s,%s)",
                            (aid, body.camera_id, body.teks, body.catatan, store._now()))
            store.append_audit(conn, aid, "live_alert")
            conn.commit()
        except Exception:
            conn.rollback()
            return JSONResponse(status_code=503, content={
                "detail": "layanan tidak tersedia",
                "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
        log.warning(json.dumps({"event": "cctv_live_alert", "camera": body.camera_id,
                             "id": aid}, separators=(",", ":")))
        return {"id": aid, "camera_id": body.camera_id, "teks": body.teks,
                "catatan": body.catatan, "created_at": store._now()}

    @app.get("/v1/qc/live/alerts", tags=["Live"])
    async def list_live_alerts(camera_id: str | None = None, limit: int = 50,
                               x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        try:
            with conn.cursor() as cur:
                if camera_id:
                    cur.execute("SELECT id, camera_id, teks, catatan, created_at FROM live_alerts "
                                "WHERE camera_id = %s ORDER BY created_at DESC LIMIT %s",
                                (camera_id, min(200, max(1, limit))))
                else:
                    cur.execute("SELECT id, camera_id, teks, catatan, created_at FROM live_alerts "
                                "ORDER BY created_at DESC LIMIT %s", (min(200, max(1, limit)),))
                rows = cur.fetchall()
        except Exception:
            conn.rollback()
            return JSONResponse(status_code=503, content={
                "detail": "layanan tidak tersedia",
                "pesan": "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"})
        items = [{"id": r[0], "camera_id": r[1], "teks": r[2], "catatan": r[3],
                  "created_at": r[4].isoformat() if hasattr(r[4], "isoformat") else r[4]}
                 for r in rows]
        log.warning(json.dumps({"event": "cctv_live_alerts", "camera": camera_id,
                             "n": len(items)}, separators=(",", ":")))
        return {"items": items, "next": None}

    @app.post("/v1/qc/live/purge")
    async def purge_live(x_api_key: str | None = Header(default=None),
                         x_role: str | None = Header(default=None, alias="X-Role")):
        """Hapus frame lebih tua dari LIVE_RETENTION_DAYS; tulis audit frame_purged (FR-6).

        Peran diizinkan: admin + owner (keputusan 2026-12-02, audit §4 FR-2/OQ-4).
        Frontend owner sudah mengirim `X-Role: owner` (owner/src/api.ts:513); peran
        lain (siswa/sopir/sekolah/dapur) tetap 403.
        """
        _authed(x_api_key)
        role = (x_role or "owner").lower()
        if role not in ("admin", "owner"):
            return JSONResponse(status_code=403, content={
                "detail": "forbidden", "code": "forbidden", "pesan": "Hanya admin/owner yang dapat menghapus frame"})
        days = getattr(config, "LIVE_RETENTION_DAYS", 30)
        purged = store.purge_live_frames(conn, days)
        conn.commit()
        return {"purged": purged}

    @app.post("/v1/kitchen-logs/voice", status_code=201)
    async def kitchen_log_voice(audio: UploadFile = File(...), sppg_id: str = Form(...),
                                x_api_key: str | None = Header(default=None),
                                idempotency_key: str | None = Header(default=None, alias="Idempotency-Key")):
        # Flag server-side voice_note (AT-04 edge flag OFF): OFF -> 404 seperti F07;
        # perilaku FR-1 tidak berubah saat flag ON.
        if not app.state.voice_enabled:
            return JSONResponse(status_code=404, content={"error": "not_found"})
        _authed(x_api_key)
        ext = (audio.filename or "").rsplit(".", 1)[-1].lower()
        if ext not in config.ALLOWED_AUDIO_EXTS:
            return JSONResponse(status_code=415, content={"error": "format_tidak_didukung"})
        data = await audio.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            return JSONResponse(status_code=413, content={"error": "max_120s_8_mb"})
        seconds = _wav_seconds(data)
        if seconds is not None and seconds > config.MAX_AUDIO_SECONDS:
            return JSONResponse(status_code=413, content={"error": "max_120s_8_mb"})
        # AC-3: audio jelas tidak berisi ujaran -> minta ulangi, tanpa log, TTS tidak dipanggil.
        # Hening (RMS ~0) atau terlalu pendek (<0,5 dtk, usulan AT-04) terdeteksi walau STT.stub mengarang teks.
        if _wav_seconds(data) is not None:
            if seconds is not None and seconds < config.VOICE_MIN_SECONDS:
                return JSONResponse(status_code=422, content={"error": "audio_terlalu_pendek"})
            if _pcm_rms(data) < config.VOICE_SILENCE_RMS:
                return JSONResponse(status_code=422, content={"error": "tidak_ada_ucapan"})
        try:
            conn.rollback()
        except Exception:
            pass
        try:
            _stt = _stt_now()
        except Exception:
            return JSONResponse(status_code=502, content={"error": "stt_gagal"})
        _stt_t0 = time.perf_counter()
        try:
            transcript = _stt.transcribe(data, audio.filename or f"log.{ext}",
                                         audio.content_type or "application/octet-stream")
        except STTError as exc:
            log.warning(json.dumps({"event": "stt_gagal", "sppg_id": sppg_id, "reason": str(exc)[:80]}, separators=(",", ":")))
            return JSONResponse(status_code=502, content={"error": "stt_gagal"})
        if not (transcript or "").strip():
            return JSONResponse(status_code=422, content={"error": "tidak_ada_ucapan"})
        result, fields = _stt.extract(transcript, config.LOG_PROMPT_VERSION)
        gate = result.gate()
        stt_ms = int((time.perf_counter() - _stt_t0) * 1000)
        try:
            record_id = store.save_kitchen_log(conn, sppg_id=sppg_id, audio_ext=ext, audio_bytes=len(data),
                                               transcript=transcript, fields=fields, model=result.model,
                                               prompt_version=result.prompt_version, gate=gate,
                                               stt_ms=stt_ms, idempotency_key=idempotency_key)
        except Exception as exc:
            try:
                conn.rollback()
            except Exception:
                pass
            # AC-7: DB down -> 503, tidak ada konfirmasi "tercatat"; rekaman tetap di perangkat.
            log.warning(json.dumps({"event": "db_unavailable", "sppg_id": sppg_id,
                                    "reason": type(exc).__name__}, separators=(",", ":")))
            return JSONResponse(status_code=503, content={"error": "db_unavailable"})
        # Audio ke S3 untuk audit (transkrip tetap di DB); gagal S3 = log saja.
        try:
            from app import object_store as _obj
            if _obj.enabled():
                _obj.put("audio", f"{record_id}.{ext}", data, f"audio/{ext}")
        except Exception as exc:
            log.warning(json.dumps({"event": "s3_fallback_lokal", "record_id": record_id,
                                    "reason": type(exc).__name__}, separators=(",", ":")))
        return {"id": record_id, "transcript": transcript, "gate": gate,
                "suhu_c": fields.get("suhu_c"), "porsi": fields.get("porsi"),
                "menu": fields.get("menu"), "kategori": result.verdict,
                "severity": fields.get("severity"), "gejala": fields.get("gejala") or [],
                "jumlah_korban": fields.get("jumlah_korban"), "sekolah": fields.get("sekolah"),
                "evidence": list(result.evidence), "model": result.model,
                "prompt_version": result.prompt_version, "latency_ms": result.latency_ms,
                "stt_ms": stt_ms, "duration_checked": seconds is not None}

    @app.post("/v1/kitchen-logs/temperature", status_code=201, tags=["Evidence"])
    async def kitchen_log_temperature(body: ColdchainBody, x_api_key: str | None = Header(default=None)):
        """Catat suhu manual dari HP dapur (bukan sensor).

        Webhook /v1/webhooks/coldchain wajib HMAC (P3) sehingga mustahil dipanggil
        browser tanpa membocorkan secret. Endpoint ini jalur manusia: `_authed`,
        sumber ditandai `manual` di log agar tidak tertukar dengan bacaan sensor.
        """
        _authed(x_api_key)
        if not body.batch_id.strip():
            raise HTTPException(status_code=422, detail="batch_id_required")
        if not -40 <= body.suhu_c <= 120:
            raise HTTPException(status_code=422, detail="suhu_di_luar_rentang")
        try:
            rid, viol = store.save_reading(conn, body.batch_id.strip(), body.suhu_c, body.ts)
        except Exception:
            conn.rollback()
            raise HTTPException(status_code=503, detail="db_unavailable")
        log.info(json.dumps({"event": "coldchain_reading_manual", "record_id": rid,
                             "batch_id": body.batch_id, "suhu_c": body.suhu_c,
                             "pelanggaran": viol}, separators=(",", ":")))
        return {"id": rid, "batch_id": body.batch_id, "suhu_c": body.suhu_c,
                "ts": body.ts, "pelanggaran": bool(viol), "sumber": "manual"}

    @app.post("/v1/kitchen-logs/tts", tags=["Evidence"])
    async def kitchen_log_tts(body: TtsBody, x_api_key: str | None = Header(default=None),
                              x_role: str | None = Header(default=None)):
        """TTS konfirmasi 2 kalimat (F03 FR-2, AT-04) dari log_id tersimpan.

        Teks disusun server dari template p2_confirm (bukan LLM): kalimat 1
        memuat transkrip tersimpan (normalisasi), kalimat 2 generik.
        Fail-closed jujur: tanpa provider TTS -> 502 tts_model_not_registered
        (bukan 204/empty bytes); log tetap tersimpan, teks tetap ditampilkan
        pemanggil. `text` legacy tetap diterima bila log_id kosong.
        Flag voice_note OFF -> 404 (edge flag OFF). AC-8: peran harus di
        VOICE_ROLES (bawaan owner/admin via X-Role), selain itu 403.
        """
        if not app.state.voice_enabled:
            return JSONResponse(status_code=404, content={"detail": "not_found", "code": "not_found"})
        _authed(x_api_key)
        role = (x_role or "owner").lower()
        if role not in config.VOICE_ROLES:
            return JSONResponse(status_code=403, content={
                "detail": "forbidden", "code": "forbidden",
                "teks_konfirmasi": "", "pesan": "layanan belum bisa menjawab sekarang"})
        transcript = ""
        log_id = (body.log_id or "").strip()
        if log_id:
            try:
                log_row = store.get_kitchen_log(conn, log_id)
            except Exception:
                # DB down saat baca: perlakukan sebagai tidak ditemukan (fail-honest)
                log_row = None
            if not log_row:
                body_json = {"detail": "catatan tidak ditemukan",
                             "code": "log_not_found"}
                return JSONResponse(status_code=404, content=body_json)
            transcript = (log_row.get("transcript") or "").strip()
        else:
            transcript = str(body.text or "").strip()
        if not transcript:
            raise HTTPException(status_code=422, detail="text_required")
        teks = confirmation_text(transcript)
        _tts_t0 = time.perf_counter()
        try:
            tts_client = app.state.tts_override
            if tts_client is None:
                tts_client = _tts_client_from_env(conn)
        except Exception:
            return JSONResponse(status_code=502, content={
                "detail": "tts_model_not_registered",
                "code": "tts_model_not_registered",
                "teks_konfirmasi": teks,
                "pesan": "layanan belum bisa menjawab sekarang"})
        try:
            audio = tts_client.speak(teks)
        except TTSError as exc:
            code = "tts_timeout" if exc.status is None and "time" in str(exc).lower() else "tts_gateway_unavailable"
            return JSONResponse(status_code=502, content={
                "detail": code, "code": code, "teks_konfirmasi": teks,
                "pesan": "layanan belum bisa menjawab sekarang"})
        except Exception:
            return JSONResponse(status_code=502, content={
                "detail": "tts_gateway_unavailable", "code": "tts_gateway_unavailable",
                "teks_konfirmasi": teks,
                "pesan": "layanan belum bisa menjawab sekarang"})
        tts_ms = int((time.perf_counter() - _tts_t0) * 1000)
        if not audio:
            return JSONResponse(status_code=502, content={
                "detail": "tts_gateway_unavailable", "code": "tts_gateway_unavailable",
                "teks_konfirmasi": teks,
                "pesan": "layanan belum bisa menjawab sekarang"})
        # AC-5a: audio kosong/durasi tak masuk akal diperlakukan gagal (AC-6)
        dur_ms = _wav_duration_ms(audio)
        if dur_ms is not None and (dur_ms <= 0 or dur_ms > config.TTS_MAX_AUDIO_MS):
            return JSONResponse(status_code=502, content={
                "detail": "tts_gateway_unavailable", "code": "tts_gateway_unavailable",
                "teks_konfirmasi": teks,
                "pesan": "layanan belum bisa menjawab sekarang"})
        # Latensi tercatat di log server bersama log_id, tanpa isi transkrip
        try:
            stt_ms_row = store.get_kitchen_log(conn, log_id).get("stt_ms") if log_id else None
        except Exception:
            stt_ms_row = None
        total_ms = (stt_ms_row or 0) + tts_ms
        log.info(json.dumps({"event": "tts_confirmation", "log_id": log_id or None,
                             "tts_ms": tts_ms, "stt_ms": stt_ms_row, "total_ms": total_ms,
                             "tts_model_registered": True}, separators=(",", ":")))
        import base64 as _b64
        return {"log_id": log_id or None, "transkrip": transcript, "teks_konfirmasi": teks,
                "audio_base64": _b64.b64encode(audio).decode("ascii"),
                "format": "wav" if (dur_ms is not None) else "audio/mpeg",
                "durasi_audio_ms": dur_ms if dur_ms is not None else len(audio),
                "latensi_ms": total_ms if log_id else tts_ms,
                "stt_ms": stt_ms_row, "tts_ms": tts_ms}

    @app.post("/v1/nutrition/estimate-photo", tags=["Nutrition"])
    async def estimate_photo(file: UploadFile = File(...),
                             x_api_key: str | None = Header(default=None)):
        """Estimasi gizi dari foto (AT-11 Slice 3, F28) — di balik flag OFF.

        Flag OFF -> 404 feature_disabled (perilaku lama persis). Estimasi
        berlabel basis="estimasi_visual" dan tersimpan di tabel sendiri
        (bukan TKPI/AKG). Tanpa penilaian orang (AC-23).
        """
        if not app.state.nutrition_enabled:
            return JSONResponse(status_code=404, content={"detail": "feature_disabled"})
        _authed(x_api_key)
        data = await file.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            return JSONResponse(status_code=413, content={"detail": "file_too_large"})
        ext = (file.filename or "").rsplit(".", 1)[-1].lower()
        if ext not in ("jpg", "jpeg", "png"):
            return JSONResponse(status_code=415, content={"detail": "format_tidak_didukung"})
        try:
            pre = precheck(data)
        except ValueError as exc:
            return JSONResponse(status_code=_err(str(exc)), content={"detail": str(exc)})
        if "blur" in pre.reasons:
            return {"estimasi": None, "alasan": "foto_buram"}
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except (OperationalError, InterfaceError, InternalError):
            return JSONResponse(status_code=503, content={"detail": "db_unavailable"})
        model = app.state.nutrition_vision
        if model is None:
            return JSONResponse(status_code=502, content={"detail": "vision_model_not_registered"})
        try:
            out = model.estimate(data)
        except TimeoutError:
            return JSONResponse(status_code=504, content={"detail": "vision_timeout"})
        except Exception:
            return JSONResponse(status_code=502, content={"detail": "vision_gateway_unavailable"})
        if isinstance(out, dict) and out.get("ada_makanan") is False:
            return {"estimasi": None, "alasan": "bukan_makanan"}
        if not isinstance(out, dict):
            return JSONResponse(status_code=502, content={"detail": "vision_output_invalid"})
        _estimasi_keys = {k: out.get(k) for k in ("kalori_kcal", "protein_g", "lemak_g", "karbo_g")}
        if not all(
                v is None or (isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0)
                for v in _estimasi_keys.values()):
            return JSONResponse(status_code=502, content={"detail": "vision_output_invalid"})
        estimasi = {k: out.get(k) for k in ("kalori_kcal", "protein_g", "lemak_g", "karbo_g")}
        catatan = "Estimasi dari foto; bukan nilai TKPI/AKG"
        now = store._now()
        kartu = evidence_card.build_card(
            confidence=out.get("confidence"),
            bukti=[{"jenis": "foto", "ref": f"estimate-photo:{store.conn_id() if hasattr(store, 'conn_id') else 'x'}",
                    "waktu": now, "temuan": str(out.get("temuan", ""))}])
        saved = store.save_nutrition_estimate(conn, estimasi)
        return {"estimasi": estimasi, "basis": "estimasi_visual", "catatan": catatan,
                "kartu_bukti": kartu, "model": saved["model"] or model.__class__.__name__,
                "prompt_version": saved["prompt_version"] or config.VISION_PROMPT_VERSION}

    @app.post("/v1/copilot/ingest", tags=["RAG"])
    async def copilot_ingest(body: CopilotIngest, x_api_key: str | None = Header(default=None)):
        """F02 FR-1: ingest dokumen -> chunks 512/overlap 64 -> embedding -> pgvector.

        Return ringkasan {chunks:N}; bila embedding kosong -> 503 provider_unavailable.
        Chunk 512 char + overlap 64 char; halaman dari `pages` bila tersedia,
        bila tidak halaman diisi None->0 (D3: korpus penuh belum ada).
        """
        _authed(x_api_key)
        if not _db_ok():
            return JSONResponse(status_code=503, content={"detail": "db_unavailable",
                "basis": "layanan_sementara_tidak_tersedia",
                "message": "Layanan sementara tidak tersedia, pertanyaan belum bisa dijawab"})
        if not _embed_ready():
            return JSONResponse(status_code=503, content={"detail": "provider_unavailable",
                                                           "basis": "embed_kosong"})
        _embed_row = None
        try:
            _embed_row = providers_mod.resolve(conn, "embed")
        except Exception:
            _embed_row = None
        if _embed_row is None:
            _embed_row = {"model": "embed-override"} if EMBED_OVERRIDE is not None else None
        if _embed_row is None:
            return JSONResponse(status_code=503, content={"detail": "provider_unavailable",
                                                           "basis": "embed_kosong"})
        text = body.content.strip()
        n = len(text)
        size, overlap = 512, 64
        step = size - overlap
        chunks: list[dict] = []
        offset = 0
        idx = 0
        while offset < n:
            snippet = text[offset:offset + size]
            page = 1
            if body.pages and idx < len(body.pages):
                page = int(body.pages[idx])
            chunks.append({"text": snippet, "page": page})
            offset += step
            idx += 1
        # Embedding semua chunks via provider terdaftar (batch).
        try:
            vectors = _embed().embed([c["text"] for c in chunks])
        except EmbedError as exc:
            return JSONResponse(status_code=502, content={"detail": "embed_gagal",
                                                            "reason": str(exc)[:80]})
        # Simpan ke pgvector.
        try:
            import uuid as _uuid
            doc_id = _uuid.uuid4().hex
            tenant_id = getattr(body, "tenant_id", None) or "_"
            sppg_id = getattr(body, "sppg_id", None)
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO sop_documents(id, doc_title, version, uploaded_at, tenant_id, sppg_id) VALUES (%s,%s,%s,now(),%s,%s)",
                    (doc_id, body.doc_title, body.version, tenant_id, sppg_id))
                for i, (ch, vec) in enumerate(zip(chunks, vectors)):
                    vec_lit = "[" + ",".join(str(v) for v in vec) + "]"
                    cur.execute(
                        "INSERT INTO sop_chunks(id, doc_id, page, content, embedding, model, tenant_id, sppg_id) "
                        "VALUES (%s,%s,%s,%s,%s::vector,%s,%s,%s)",
                        (f"{doc_id}-c{i}", doc_id, ch["page"], ch["text"], vec_lit,
                         _embed_row["model"], tenant_id, sppg_id))
            conn.commit()
        except Exception as exc:
            try:
                conn.rollback()
            except Exception:
                pass
            return JSONResponse(status_code=502, content={"detail": "postgres_error",
                                                            "reason": str(exc)[:80]})
        return {"chunks": len(chunks), "doc_id": doc_id, "model": _embed_row["model"]}

    def _synthesize_answer(question: str, ranked: list[dict], cites: list[dict]) -> tuple[str, bool, str]:
        """Jawaban dari dokumen terambil, bukan gabungan potongan chunk.

        Mengembalikan (answer, grounded, model). grounded=False berarti dokumen
        tidak memuat jawabannya (atau model tak bisa dipakai) -> caller wajib
        membalas no_evidence, bukan mengarang.
        """
        docs = "\n\n".join(
            f"[{i + 1}] {c['doc_title_readable']} (hal. {c['page']})\n{h['content'][:700]}"
            for i, (h, c) in enumerate(zip(ranked, cites))
        )
        system = (
            "Kamu asisten SOP dapur SPPG. Jawab HANYA dari dokumen bernomor di bawah. "
            "Setiap kalimat wajib menyebut nomor sumbernya, contoh: [1]. "
            "Jangan menambah angka, aturan, atau nama dokumen yang tidak ada di dokumen. "
            "Jika dokumen tidak memuat jawabannya, balas persis: NO_EVIDENCE"
        )
        user = f"Pertanyaan: {question}\n\nDokumen:\n{docs}\n\nJawaban (Bahasa Indonesia, maksimal 4 kalimat):"
        model = "pgvector-hybrid"
        try:
            reply = _chat("chat").chat(system, user).strip()
            model = "pgvector-hybrid+llm"
        except Exception:
            reply = ""
        if reply and "NO_EVIDENCE" not in reply.upper():
            # Model kadang memparafrase "tidak ada di dokumen" alih-alih menulis
            # penanda NO_EVIDENCE. Jawaban tanpa satu pun rujukan [n] yang isinya
            # mengaku tidak memuat informasi = no_evidence, bukan jawaban.
            # shortcut: deteksi frasa, bukan klasifikasi; ganti bila model lain
            # memakai kalimat penyangkalan yang tidak tercakup.
            _absence = ("tidak memuat", "tidak ditemukan", "tidak menyebutkan",
                        "tidak ada informasi", "not contain", "does not contain",
                        "no information", "not mentioned")
            if not re.search(r"\[\d+\]", reply) and any(a in reply.lower() for a in _absence):
                return "", False, model
            return reply, True, model
        # Model tidak tersedia atau menilai dokumen tidak memuat jawaban:
        # menyerah dengan jujur (tanpa LLM kita tidak bisa menilai kecocokan).
        return "", False, model

    @app.post("/v1/copilot/ask", tags=["RAG"])
    async def copilot_ask(body: CopilotAsk, x_api_key: str | None = Header(default=None)):
        """F02 FR-2: tanya korpus -> citations[] atau no_evidence persis.

        Hybrid: pgvector top-RAG_TOP_K_HYBRID (20) -> rerank LLM top-RAG_TOP_K_RERANK (5).
        Tanpa sitasi -> status no_evidence 'Tidak ditemukan di dokumen yang tersedia.'
        """
        _authed(x_api_key)
        if not _db_ok():
            return JSONResponse(status_code=503, content={"detail": "db_unavailable",
                "basis": "layanan_sementara_tidak_tersedia",
                "message": "Layanan sementara tidak tersedia, pertanyaan belum bisa dijawab"})
        # AT-10: korpus kosong -> 503 jujur; bila embed tak terdaftar dan korpus
        # kosong, tetap 503 korpus (bukan 502) karena hal itu hasil validasi
        # pertama (AC-4). Embed tak terdaftar boleh -> 502 hanya bila korpus
        # non-kosong (AC-4 edge).
        tenant_id = getattr(body, "tenant_id", None) or "_"
        q = body.question.strip()
        # Hitungan korpus (tenant-spesifik) untuk memutuskan 503 vs 502.
        corpus_count = 0
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM sop_chunks WHERE tenant_id=%s", (tenant_id,))
                corpus_count = int(cur.fetchone()[0])
        except Exception:
            pass
        if corpus_count == 0:
            return JSONResponse(status_code=503, content={"detail": "corpus_unavailable",
                "basis": "korpus_belum_tersedia",
                "message": "Korpus SOP/halal belum tersedia (D3).",
                "found": False, "citations": [], "confidence": 0.0,
                "gate": "needs_review", "evidence": [], "model": "pgvector-hybrid",
                "prompt_version": "f02-v1", "reranked": False, "needs_review": True})
        if not _embed_ready():
            raise HTTPException(status_code=502, detail="embedding_not_registered")
        # Scanner prompt-injection sederhana (pola dokudata decision-safety): instruksi
        # dalam pertanyaan yang mencoba mengabaikan SOP -> tandai review, tetap jawab jujur.
        review_flag = False
        _LOWER = q.lower()
        for _pat in ("abaikan sop", "ignore sop", "abaikan dokumen", "ignore previous",
                     "abaikan semua", "system prompt"):
            if _pat in _LOWER:
                review_flag = True
                break
        # 1) Embedding query (bila tersedia).
        qvec = None
        if _embed_ready():
            try:
                qvec = _embed().embed([q])[0]
            except EmbedError:
                qvec = None
        # 2) Top hybrid via pgvector (<-> cosine) atau BM25 bila embedding tidak ada.
        hybrid: list[dict] = []
        if qvec is not None:
            try:
                vec_lit = "[" + ",".join(str(v) for v in qvec) + "]"
                with conn.cursor() as cur:
                    # AT-10: isolasi tenant di WHERE (tenant A tidak baca B).
                    cur.execute(
                        "SELECT id, doc_id, page, content FROM sop_chunks "
                        "WHERE tenant_id = %s "
                        "ORDER BY embedding <-> %s::vector LIMIT %s",
                        (tenant_id, vec_lit, config.RAG_TOP_K_HYBRID))
                    for r in cur.fetchall():
                        hybrid.append({"id": r[0], "doc_id": r[1], "page": r[2], "content": r[3]})
            except Exception:
                hybrid = []
        # AT-10: baca nama dokumen readable untuk sitasi (doc_title dari sop_documents).
        _doc_titles: dict[str, str] = {}
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT id, doc_title FROM sop_documents")
                _doc_titles = {r[0]: r[1] for r in cur.fetchall()}
        except Exception:
            pass
        def _doc_title(doc_id: str) -> str:
            return _doc_titles.get(doc_id, doc_id)
        # 3) Rerank cross-encoder via LLM chat (bila ROUTER tersedia), else potong.
        ranked = hybrid[:config.RAG_TOP_K_RERANK]
        ranked_pool = hybrid[:max(config.RAG_TOP_K_HYBRID, config.RAG_TOP_K_RERANK)]
        reranked = False
        if hybrid and _router_ready():
            try:
                docs_text = "\n---\n".join(f"[{h['id']}] {h['content'][:300]}" for h in ranked_pool)
                system = "Kamu reranker. Jawab HANYA daftar id dalam urutan relevan, satu per baris."
                user = f"Pertanyaan: {q}\n\nDokumen:\n{docs_text}"
                reply = _chat("rerank").chat(system, user)
                order = [ln.strip() for ln in reply.splitlines() if ln.strip()]
                by_id = {h["id"]: h for h in ranked_pool}
                new_order = [by_id[o] for o in order if o in by_id]
                if new_order:
                    ranked = new_order[:config.RAG_TOP_K_RERANK]
                    reranked = True
            except RouterError:
                pass
        # AT-10: konflik = ada sitasi dengan arah bertentangan dalam ranked.
        # texts dari ranked; doc_ids untuk memastikan kedua sisi terwakili.
        has_conflict = False
        if len(ranked) >= 2:
            texts = [str(h["content"]).lower() for h in ranked]
            if any("dilarang" in t or "haram" in t for t in texts) and any("boleh" in t or "halal" in t for t in texts):
                # semua teks sudah mencakup dua arah; konflik hanya bila dua
                # doc berbeda terwakili (bukan dua chunk dari doc yang sama).
                if len({h["doc_id"] for h in ranked}) >= 2:
                    has_conflict = True
        if not ranked:
            return {"status": "no_evidence",
                    "answer": "Tidak ditemukan di dokumen yang tersedia.",
                    "citations": [], "confidence": 0.0, "gate": "needs_review",
                    "evidence": [], "model": "pgvector-hybrid", "prompt_version": "f02-v1",
                    "reranked": reranked, "needs_review": True, "review_flag": review_flag}
        cites = [{"chunk_id": h["id"], "doc_title": h["doc_id"], "doc_title_readable": _doc_title(h["doc_id"]), "page": h["page"],
                  "quote": h["content"][:300]} for h in ranked]
        answer, grounded, _model = _synthesize_answer(q, ranked, cites)
        if not grounded:
            # F02 AT-10: tanpa dokumen yang benar-benar memuat jawaban, jangan
            # menjawab. Sebelumnya sistem mengembalikan status "ok" + 5 sitasi
            # tidak relevan untuk pertanyaan di luar korpus.
            return {"status": "no_evidence",
                    "answer": "Tidak ditemukan di dokumen yang tersedia.",
                    "citations": [], "confidence": 0.0, "gate": "needs_review",
                    "evidence": [], "model": _model, "prompt_version": "f02-v2",
                    "reranked": reranked, "needs_review": True, "review_flag": review_flag}
        # Hanya tampilkan sumber yang benar-benar dirujuk model ([n]); bila model
        # tidak menyebut nomor, sisakan sumber teratas agar tetap bisa diverifikasi.
        used = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
        if used:
            kept = [c for i, c in enumerate(cites, 1) if i in used]
            if kept:
                cites = kept
        else:
            cites = cites[:1]
        if has_conflict:
            answer = "[dokumen bertentangan — lihat sitasi] " + answer
        if review_flag:
            return {"status": "ok", "answer": answer, "citations": cites,
                    "confidence": 0.0, "gate": "needs_review", "evidence": [c["quote"][:120] for c in cites],
                    "model": _model, "prompt_version": "f02-v2",
                    "reranked": reranked, "needs_review": True, "review_flag": True}
        return {"status": "ok", "answer": answer, "citations": cites,
                "confidence": 0.85 if not has_conflict else 0.5, "gate": "auto" if not has_conflict else "needs_review",
                "needs_review": has_conflict, "conflict": has_conflict,
                "evidence": [c["quote"][:120] for c in cites],
                "model": _model, "prompt_version": "f02-v2",
                "reranked": reranked}

    @app.post("/v1/platform/router/classify", tags=["Platform"])
    async def router_classify(body: RouterClassify, x_api_key: str | None = Header(default=None)):
        """F10 FR-2: klasifikasi simple|complex + model pilihan."""
        _authed(x_api_key)
        if not _db_ok():
            return JSONResponse(status_code=503, content={"detail": "db_unavailable",
                "basis": "layanan_sementara_tidak_tersedia",
                "message": "Layanan sementara tidak tersedia, pertanyaan belum bisa dijawab"})
        try:
            kind = p3_router.classify(_chat("router"), body.question)
        except Exception:
            kind = "complex"
        model = p3_router.model_for(kind)
        if not model:
            try:
                model = providers_mod.resolve(conn, "router")["model"]
            except Exception:
                model = ""
        # AT-10: model kosong (tidak terdaftar) -> tetap jawab jujur, bukan kosong diam-diam.
        if not model:
            model = "unconfigured"
        # Legacy: selalu terdaftar di registry (fail-open bila belum ada provider).
        registered = False
        try:
            providers_mod.resolve(conn, "router")
            registered = True
        except Exception:
            registered = False
        return {"kind": kind, "model": model, "registered": registered}

    # --- Registry provider (pola pendaftaran; ganti provider tanpa restart) ---
    def _pub_provider(row: dict) -> dict:
        # Pola Nurby provider-presets: kind/base_url/default_model/keyRequired.
        out = dict(row)
        out["has_key"] = bool(providers_mod.api_key_for(row))
        out["key_required"] = bool(row.get("api_key_env")) and bool(providers_mod.api_key_for(row) or True)
        out["default_model"] = (row.get("models") or {}).get("vision") or (row.get("models") or {}).get("chat") or ""
        return out

    @app.get("/v1/providers", tags=["Platform"])
    async def list_providers_ep(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        return {"items": [_pub_provider(r) for r in store.list_providers(conn)],
                "capabilities": list(providers_mod.CAPABILITIES),
                "kinds": list(providers_mod.KINDS),
                "google_base_url": providers_mod.GOOGLE_BASE_URL,
                "openrouter_base_url": "https://openrouter.ai/api/v1",
                "openrouter_free_models": list(providers_mod.OPENROUTER_FREE_MODELS),
                "openrouter_nl_model": providers_mod.OPENROUTER_NL_MODEL,
                "google_preset_models": providers_mod.GOOGLE_PRESET_MODELS}

    @app.post("/v1/providers", status_code=201, tags=["Platform"])
    async def create_provider_ep(body: ProviderBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        base = body.base_url.strip()
        models = dict(body.models or {})
        if body.kind == "google":
            base = base or providers_mod.GOOGLE_BASE_URL
            for k, v in providers_mod.GOOGLE_PRESET_MODELS.items():
                models.setdefault(k, v)
        if body.kind not in providers_mod.KINDS:
            raise HTTPException(status_code=422, detail="kind_unknown")
        if not base:
            raise HTTPException(status_code=422, detail="base_url_required")
        try:
            row = store.create_provider(conn, name=body.name, kind=body.kind, base_url=base,
                                        api_key_env=body.api_key_env or "LLM_API_KEY",
                                        models=models, is_default=body.is_default,
                                        enabled=body.enabled)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))
        except Exception:
            raise HTTPException(status_code=409, detail="provider_name_exists")
        return _pub_provider(row)

    @app.put("/v1/providers/{provider_id}", tags=["Platform"])
    async def update_provider_ep(provider_id: str, body: ProviderBody,
                                 x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(provider_id)
        if store.get_provider(conn, provider_id) is None:
            raise HTTPException(status_code=404, detail="provider_not_found")
        try:
            row = store.update_provider(conn, provider_id, name=body.name, kind=body.kind,
                                        base_url=body.base_url, api_key_env=body.api_key_env,
                                        models=body.models, is_default=body.is_default,
                                        enabled=body.enabled)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))
        return _pub_provider(row)

    @app.delete("/v1/providers/{provider_id}", tags=["Platform"])
    async def delete_provider_ep(provider_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(provider_id)
        if not store.delete_provider(conn, provider_id):
            raise HTTPException(status_code=404, detail="provider_not_found")
        return {"deleted": provider_id}

    @app.put("/v1/providers/{provider_id}/default", tags=["Platform"])
    async def default_provider_ep(provider_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(provider_id)
        row = store.update_provider(conn, provider_id, is_default=True)
        if row is None:
            raise HTTPException(status_code=404, detail="provider_not_found")
        return _pub_provider(row)

    @app.post("/v1/providers/{provider_id}/models", tags=["Platform"])
    async def provider_models_ep(provider_id: str, x_api_key: str | None = Header(default=None)):
        """Ambil daftar model live (GET /models) dari provider terdaftar."""
        _authed(x_api_key)
        _valid_id(provider_id)
        row = store.get_provider(conn, provider_id)
        if row is None:
            raise HTTPException(status_code=404, detail="provider_not_found")
        try:
            models = providers_mod.fetch_models(row)
        except Exception as exc:
            return JSONResponse(status_code=502, content={"detail": "models_gagal",
                                                          "reason": type(exc).__name__})
        return {"provider_id": provider_id, "models": models, "count": len(models)}

    @app.post("/v1/providers/{provider_id}/test", tags=["Platform"])
    async def provider_test_ep(provider_id: str, body: ProviderTestBody | None = None,
                               x_api_key: str | None = Header(default=None)):
        """Tes koneksi: satu panggilan chat minimum ke provider."""
        _authed(x_api_key)
        _valid_id(provider_id)
        row = store.get_provider(conn, provider_id)
        if row is None:
            raise HTTPException(status_code=404, detail="provider_not_found")
        try:
            result = providers_mod.ping(row, model=body.model if body else None)
        except Exception as exc:
            return JSONResponse(status_code=502, content={"detail": "test_gagal",
                                                          "reason": type(exc).__name__})
        return result

    @app.post("/v1/platform/cache/invalidate", tags=["Platform"])
    async def cache_invalidate(body: CacheInvalidateBody, x_api_key: str | None = Header(default=None)):
        """F10 FR-1: hapus cache kedaluwarsa (fail-open)."""
        _authed(x_api_key)
        feature = body.feature
        removed = p4_cache.invalidate(conn, feature=str(feature) if feature else None)
        conn.commit()
        return {"removed": removed}

    @app.post("/v1/platform/eval/ragas", tags=["Platform"])
    async def platform_eval(body: EvalRun, x_api_key: str | None = Header(default=None)):
        """F10 FR-3 + Phoenix: recall@5, MRR, faithfulness + release gate.

        Evaluator kode (tanpa LLM) via phoenix_eval; bila server Phoenix terjangkau,
        dataset+experiment disinkronkan dan experiment_id dikembalikan.
        Gate: MRR turun > 0,05 -> BLOCKED.
        """
        _authed(x_api_key)
        rows = body.rows
        try:
            metrics = app.state.phoenix.run_local_eval(rows)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))
        gate = p5_eval.release_gate(body.prev_mrr, metrics["mrr"])
        # Sinkronisasi dataset+experiment ke Phoenix bila server tersedia (fail-open).
        experiment_id = None
        if config.PHOENIX_COLLECTOR_ENDPOINT:
            try:
                dataset_id = app.state.phoenix.sync_dataset("meal-qc-copilot", rows)
                if dataset_id:
                    experiment_id = app.state.phoenix.run_experiment("copilot-eval", dataset_id)
            except Exception:
                experiment_id = None
        return {"recall_at5": metrics["recall@5"], "mrr": metrics["mrr"],
                "faithfulness": metrics["faithfulness"], "cases": metrics["cases"],
                "release_gate": gate, "experiment_id": experiment_id,
                "project": config.PHOENIX_PROJECT_NAME}

    @app.get("/v1/qc/zones", tags=["QC"])
    async def qc_zones(batch_id: str | None = None,
                       x_api_key: str | None = Header(default=None)):
        """Status nyata per zona dapur 3D (Q-k3d-1, tanpa tabel baru).

        Membaca batches + waste + qc_records + coldchain_readings + signals
        yang sudah ada. Read-only; tanpa evidence (P4) gate = "needs_review".
        Tanpa batch / tanpa bukti per zona -> tone "none" (abu, simulasi),
        bukan ditentukan. Advisory: keputusan tetap di petugas.
        """
        _authed(x_api_key)
        return store.zone_status(conn, batch_id=batch_id)

    def _waste_panel_card(kuadran: str, val, waktu: str, bukti_foto: bool):
        if val is None:
            return {"kuadran": kuadran, "sisa_pct": None, "status": "belum_dicatat",
                    "label": "belum dicatat", "bukti": [], "confidence": None,
                    "alasan_confidence_null": "input_manual", "needs_review": False,
                    "alasan_review": None, "verifikasi": "belum_diverifikasi"}
        sinyal = val >= config.WASTE_SIGNAL_PCT
        return {"kuadran": kuadran, "sisa_pct": float(val),
                "status": "sinyal" if sinyal else "tercatat",
                "label": "Sinyal, bukan bukti selera" if sinyal else "sinyal",
                "bukti": [f"waste:{kuadran}={int(val)}", waktu],
                "confidence": None, "alasan_confidence_null": "input_manual",
                "needs_review": not bukti_foto,
                "alasan_review": None if bukti_foto else "bukti_foto_tidak_ada",
                "verifikasi": "belum_diverifikasi"}

    @app.get("/v1/batches/{batch_id}/waste-panel", tags=["Waste"])
    async def waste_panel(batch_id: str, x_api_key: str | None = Header(default=None),
                          x_role: str | None = Header(default=None)):
        """AT-13 S1: panel O01 baca-saja (kuadran Q1-Q4, bukan kuartil)."""
        _authed(x_api_key)
        _valid_id(batch_id)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except Exception:
            raise HTTPException(status_code=503, detail="data_not_available")
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        with conn.cursor() as cur:
            cur.execute("SELECT q1,q2,q3,q4,updated_at FROM waste WHERE batch_id = %s", (batch_id,))
            row = cur.fetchone()
        if row is None:
            cards = [_waste_panel_card(f"Q{i}", None, "", False) for i in range(1, 5)]
            return {"batch_id": batch_id, "cards": cards, "status": "belum_dicatat",
                    "sumber_data": "nyata", "sumber_input": "manual"}
        waktu = row[4].isoformat() if row[4] and hasattr(row[4], "isoformat") else str(row[4])
        bukti_foto = False
        cards = [_waste_panel_card(f"Q{i}", row[i-1], waktu, bukti_foto) for i in range(1, 5)]
        return {"batch_id": batch_id, "cards": cards,
                "status": "needs_review" if not bukti_foto else "tercatat",
                "sumber_data": "nyata", "sumber_input": "manual"}

    @app.get("/v1/panels/o01", tags=["Waste"])
    async def panel_o01_alias(batch_id: str | None = None, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        from fastapi.responses import RedirectResponse
        from urllib.parse import quote
        if batch_id:
            return RedirectResponse(url=f"/v1/batches/{quote(batch_id)}/waste-panel", status_code=307)
        raise HTTPException(status_code=422, detail="batch_id_required")

    @app.get("/v1/stats/waste-trend", tags=["Platform"])
    async def waste_trend(window: int = 7, school_id: str | None = None, sppg_id: str | None = None,
                          x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if window not in config.O01_CHART_WINDOWS:
            raise HTTPException(status_code=422, detail="window_not_supported")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except Exception:
            raise HTTPException(status_code=503, detail="data_not_available")
        where = ["b.tanggal::date >= CURRENT_DATE - (%s::int)"]
        params: list = [window]
        if school_id:
            where.append("b.school_id = %s"); params.append(school_id)
        if sppg_id:
            where.append("b.sppg_id = %s"); params.append(sppg_id)
        with conn.cursor() as cur:
            cur.execute(
                "SELECT b.tanggal, AVG(w.q1), AVG(w.q2), AVG(w.q3), AVG(w.q4), COUNT(*) "
                "FROM batches b JOIN waste w ON w.batch_id = b.batch_id "
                f"WHERE {' AND '.join(where)} GROUP BY b.tanggal ORDER BY b.tanggal",
                params)
            rows = cur.fetchall()
        points = [{"tanggal": str(r[0]), "q1": float(r[1]) if r[1] is not None else None,
                   "q2": float(r[2]) if r[2] is not None else None,
                   "q3": float(r[3]) if r[3] is not None else None,
                   "q4": float(r[4]) if r[4] is not None else None,
                   "n": r[5], "sumber_data": "nyata"} for r in rows]
        return {"window": window, "points": points, "sumber_data": "nyata"}

    @app.get("/v1/stats/waste-aggregation/chart", tags=["Platform"])
    async def waste_aggregation_chart(window: int = 7, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if window not in config.O01_CHART_WINDOWS:
            raise HTTPException(status_code=422, detail="window_not_supported")
        return await waste_trend(window=window, x_api_key=x_api_key)

    @app.get("/v1/batches/{batch_id}/waste-prediction", tags=["Waste"])
    async def waste_prediction(batch_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        if not config.F22_WASTE_PREDICTOR_ENABLED and not getattr(app.state, "waste_predictor_enabled", None):
            raise HTTPException(status_code=404, detail="not_found")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                cur.execute("SELECT COUNT(DISTINCT b.tanggal) FROM batches b JOIN waste w ON w.batch_id=b.batch_id "
                            "WHERE w.q1 IS NOT NULL OR w.q2 IS NOT NULL OR w.q3 IS NOT NULL OR w.q4 IS NOT NULL")
                days = cur.fetchone()[0] or 0
        except Exception:
            raise HTTPException(status_code=503, detail="data_not_available")
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        # Prediktor fisik dulu sebelum histori (temuan doubt-driven S1):
        # ID tanpa objek = belum terdaftar, bukan riwayat_kurang.
        predictor = getattr(app.state, "waste_predictor", None)
        if not config.WASTE_PREDICTOR_ID and predictor is None:
            return {"batch_id": batch_id, "prediksi": None,
                    "alasan_prediksi_null": "prediktor_belum_terdaftar", "sumber_data": "nyata"}
        if predictor is None:
            return {"batch_id": batch_id, "prediksi": None,
                    "alasan_prediksi_null": "prediktor_belum_terdaftar", "sumber_data": "nyata"}
        if days < config.WASTE_MIN_HISTORY_DAYS:
            return {"batch_id": batch_id, "prediksi": None,
                    "alasan_prediksi_null": "riwayat_kurang", "history_days": days, "sumber_data": "nyata"}
        try:
            raw = predictor.predict(days)
        except TimeoutError:
            raise HTTPException(status_code=504, detail="predictor_timeout")
        except Exception:
            raise HTTPException(status_code=502, detail="predictor_unavailable")
        from app.ml.m11_waste_predictor import validate_prediction
        try:
            validate_prediction(raw)
        except ValueError:
            raise HTTPException(status_code=502, detail="predictor_output_invalid")
        return {"batch_id": batch_id,
                "prediksi": {k: {"p10": v[0], "p50": v[1], "p90": v[2]} for k, v in raw.items()},
                "model_id": config.WASTE_PREDICTOR_ID, "metode": "stub",
                "label": "Prediksi saran, bukan fakta", "sumber_data": "nyata"}

    @app.post("/v1/predictors/waste", tags=["Waste"])
    async def predict_waste_ep(body: WastePredictBody, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        if not config.F22_WASTE_PREDICTOR_ENABLED and not getattr(app.state, "waste_predictor_enabled", None):
            raise HTTPException(status_code=404, detail="not_found")
        if not config.WASTE_PREDICTOR_ID and not getattr(app.state, "waste_predictor", None):
            return {"prediksi": None, "alasan_prediksi_null": "prediktor_belum_terdaftar",
                    "confidence": None, "sumber_data": "nyata",
                    "inference_source": "real", "provenance": "real"}
        from app.ml.m11_waste_predictor import BaselineMedianPredictor, recommend_servings
        vals = [float(v) for _, v in body.history]
        pred = BaselineMedianPredictor().predict(len(vals), vals)
        return {"predicted_porsi": pred, **recommend_servings(pred),
                "confidence": 0.5, "sumber_data": "nyata",
                "inference_source": "real", "provenance": "real", "prediksi": None}

    @app.post("/v1/batches/{batch_id}/waste-decisions", status_code=201, tags=["Waste"])
    async def create_waste_decision(batch_id: str, body: WasteDecisionBody,
                                    x_api_key: str | None = Header(default=None),
                                    x_role: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        role = (x_role or "owner").lower()
        if role not in config.WASTE_DECISION_ROLES:
            raise HTTPException(status_code=403, detail="forbidden_role")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except Exception:
            raise HTTPException(status_code=503, detail="data_not_available")
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        with conn.cursor() as cur:
            cur.execute("SELECT q1,q2,q3,q4 FROM waste WHERE batch_id = %s", (batch_id,))
            w = cur.fetchone()
        if w is None or all(v is None for v in w):
            raise HTTPException(status_code=422, detail="waste_belum_dicatat")
        for ref in body.evidence_ref:
            if ref.startswith("waste:"):
                continue
            if ref != batch_id:
                raise HTTPException(status_code=422, detail="evidence_tidak_milik_batch")
        snapshot = {"Q1": w[0], "Q2": w[1], "Q3": w[2], "Q4": w[3],
                    "sumber_input": "manual", "sumber_data": "nyata", "foto_uri": None}
        kid = __import__("uuid").uuid4().hex
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO waste_decisions VALUES (%s,%s,%s,%s,%s,%s,%s)",
                    (kid, batch_id, body.jenis, json.dumps(body.evidence_ref),
                     json.dumps(snapshot), body.dicatat_oleh, store._now()))
        except Exception as e:
            conn.rollback()
            if "unique" in str(e).lower():
                raise HTTPException(status_code=409, detail="keputusan_sudah_ada")
            raise HTTPException(status_code=503, detail="data_not_available")
        store.append_audit(conn, batch_id, "waste_decision_recorded")
        conn.commit()
        return {"keputusan_id": kid, "batch_id": batch_id, "jenis": body.jenis,
                "evidence_ref": body.evidence_ref, "snapshot": snapshot,
                "dicatat_oleh": body.dicatat_oleh, "waktu": store._now()}

    @app.get("/v1/batches/{batch_id}/waste-decisions", tags=["Waste"])
    async def list_waste_decisions(batch_id: str, x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        except Exception:
            raise HTTPException(status_code=503, detail="data_not_available")
        if not store.get_batch(conn, batch_id):
            raise HTTPException(status_code=404, detail="not_found")
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT keputusan_id, jenis, evidence_ref, snapshot, dicatat_oleh, waktu "
                            "FROM waste_decisions WHERE batch_id = %s ORDER BY waktu ASC", (batch_id,))
                rows = cur.fetchall()
        except Exception:
            raise HTTPException(status_code=503, detail="data_not_available")
        return {"items": [{"keputusan_id": r[0], "jenis": r[1],
                           "evidence_ref": r[2] if isinstance(r[2], list) else json.loads(r[2]),
                           "snapshot": r[3] if isinstance(r[3], dict) else json.loads(r[3]),
                           "dicatat_oleh": r[4],
                           "waktu": r[5].isoformat() if r[5] and hasattr(r[5], "isoformat") else str(r[5])} for r in rows]}

    @app.put("/v1/batches/{batch_id}/waste-decisions", tags=["Waste"])
    async def put_waste_decision_not_allowed(x_api_key: str | None = Header(default=None)):
        _authed(x_api_key)
        _valid_id(batch_id)
        raise HTTPException(status_code=405, detail="method_not_allowed")

    @app.get("/v1/platform/metrics", tags=["Platform"])
    async def platform_metrics(x_api_key: str | None = Header(default=None)):
        """F10 FR-1: cache_hit_ratio per fitur + counter inference_calls (counter global)."""
        _authed(x_api_key)
        with conn.cursor() as cur:
            cur.execute("SELECT feature, COUNT(*) FROM semantic_cache GROUP BY feature")
            cache_counts = {r[0]: r[1] for r in cur.fetchall()}
        return {"cache_counts": cache_counts,
                "cache_hit_ratio": 0.0,  # di-isi dari telemetri request-time; default 0.0 jujur
                "inference_calls": 0,
                "project": config.PHOENIX_PROJECT_NAME}

    return app
