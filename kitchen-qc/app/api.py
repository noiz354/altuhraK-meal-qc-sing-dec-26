"""Endpoint F01: foto -> precheck -> vision -> gate -> simpan + audit.
Endpoint F03: audio -> validasi -> STT -> ekstraksi -> gate -> simpan + audit.

Jalankan dev: uvicorn app.api:create_app --factory --port 8000 (cwd kitchen-qc).
"""
from __future__ import annotations

import io
import json
import logging
import wave

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import config, store
from app.ai_contract import AiResult
from app.adapters.aivokey_stt import STTError, AivokeySTT
from app.adapters.aivokey_vision import AivokeyVision
from app.ml.m1_vision_qc import precheck

log = logging.getLogger("kitchen-qc.api")


def _error_status(message: str) -> int:
    if "MAX_UPLOAD_MB" in message:
        return 413
    if "piksel" in message:
        return 422
    return 415


def _wav_seconds(data: bytes) -> float | None:
    """Durasi WAV via stdlib. None untuk ogg/m4a: butuh decoder, jadi tidak diperiksa.

    shortcut: durasi ogg/m4a hanya dibatasi ukuran (8 MB), bukan 120 dtk;
    ganti ke probe ffprobe/mediabunny bila batas 120 dtk harus ditegakkan untuk semua format.
    """
    try:
        with wave.open(io.BytesIO(data)) as wav:
            rate = wav.getframerate() or 1
            return wav.getnframes() / rate
    except (wave.Error, EOFError):
        return None


def create_app(vision=None, stt=None, db_path: str = ":memory:") -> FastAPI:
    app = FastAPI(title="Kitchen QC", version="0.1.0")
    if config.CORS_ORIGINS:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=config.CORS_ORIGINS,
            allow_methods=["GET", "POST"],
            allow_headers=["X-Api-Key", "Content-Type"],
            max_age=600,
        )
    app.state.conn = store.connect(db_path)
    app.state.vision = vision or AivokeyVision.from_config()
    app.state.stt = stt or AivokeySTT.from_config()

    @app.post("/v1/qc/photos")
    async def qc_photo(file: UploadFile = File(...), x_api_key: str | None = Header(default=None)):
        if x_api_key != config.QC_API_KEY:
            raise HTTPException(status_code=401, detail="invalid_api_key")
        data = await file.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            raise HTTPException(status_code=413, detail="file_too_large")
        try:
            pre = precheck(data)
        except ValueError as exc:
            raise HTTPException(status_code=_error_status(str(exc)), detail=str(exc)) from exc

        if pre.ok:
            result = app.state.vision.classify(data, config.VISION_PROMPT_VERSION)
        else:
            result = AiResult(verdict="retake", confidence=0.0, evidence=(),
                              model="precheck", prompt_version=config.VISION_PROMPT_VERSION)

        gate = result.gate()
        record_id = store.save_result(
            app.state.conn, verdict=result.verdict, confidence=result.confidence,
            evidence=result.evidence, model=result.model,
            prompt_version=result.prompt_version, gate=gate)
        log.info(json.dumps({
            "event": "qc_photo", "record_id": record_id, "verdict": result.verdict,
            "gate": gate, "model": result.model, "prompt_version": result.prompt_version,
            "confidence": result.confidence, "evidence": len(result.evidence),
            "latency_ms": result.latency_ms, "precheck_reasons": list(pre.reasons),
        }, separators=(",", ":")))
        return {
            "id": record_id, "verdict": result.verdict, "confidence": result.confidence,
            "gate": gate, "evidence": list(result.evidence), "model": result.model,
            "prompt_version": result.prompt_version, "reasons": list(pre.reasons),
            "dhash": str(pre.dhash),
        }

    @app.post("/v1/kitchen-logs/voice", status_code=201)
    async def kitchen_log_voice(audio: UploadFile = File(...), sppg_id: str = Form(...),
                                x_api_key: str | None = Header(default=None)):
        if x_api_key != config.QC_API_KEY:
            raise HTTPException(status_code=401, detail="invalid_api_key")
        ext = (audio.filename or "").rsplit(".", 1)[-1].lower()
        if ext not in config.ALLOWED_AUDIO_EXTS:
            return JSONResponse(status_code=415, content={"error": "format_tidak_didukung"})
        data = await audio.read()
        if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
            return JSONResponse(status_code=413, content={"error": "max_120s_8_mb"})
        seconds = _wav_seconds(data)
        if seconds is not None and seconds > config.MAX_AUDIO_SECONDS:
            return JSONResponse(status_code=413, content={"error": "max_120s_8_mb"})

        try:
            transcript = app.state.stt.transcribe(data, audio.filename or f"log.{ext}",
                                                 audio.content_type or "application/octet-stream")
        except STTError as exc:
            log.warning(json.dumps({"event": "stt_gagal", "sppg_id": sppg_id,
                                    "reason": str(exc)[:80]}, separators=(",", ":")))
            return JSONResponse(status_code=502, content={"error": "stt_gagal"})

        result, fields = app.state.stt.extract(transcript, config.LOG_PROMPT_VERSION)
        gate = result.gate()
        record_id = store.save_kitchen_log(
            app.state.conn, sppg_id=sppg_id, audio_ext=ext, audio_bytes=len(data),
            transcript=transcript, fields=fields, model=result.model,
            prompt_version=result.prompt_version, gate=gate)
        log.info(json.dumps({
            "event": "kitchen_log_voice", "record_id": record_id, "sppg_id": sppg_id,
            "kategori": result.verdict, "gate": gate, "audio_bytes": len(data),
            "duration_checked": seconds is not None, "evidence": len(result.evidence),
            "latency_ms": result.latency_ms,
        }, separators=(",", ":")))
        return {
            "id": record_id, "transcript": transcript, "gate": gate,
            "suhu_c": fields.get("suhu_c"), "porsi": fields.get("porsi"),
            "menu": fields.get("menu"), "kategori": result.verdict,
            "severity": fields.get("severity"), "gejala": fields.get("gejala") or [],
            "jumlah_korban": fields.get("jumlah_korban"), "sekolah": fields.get("sekolah"),
            "evidence": list(result.evidence), "model": result.model,
            "prompt_version": result.prompt_version, "latency_ms": result.latency_ms,
            "duration_checked": seconds is not None,
        }

    return app
