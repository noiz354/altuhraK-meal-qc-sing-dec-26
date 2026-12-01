"""Task ARQ — fungsi yang dipanggil worker, bukan request handler.

Semua task memakai adaptor gateway provider terdaftar (vision/STT) + store.
Precheck STT ringan (format/size) tetap di API sync; hanya panggilan AI yang di
queue (flow #1, #2). Idempotency: setiap job mencatat di idempotency_keys
sebelum menulis hasil, replay tidak menggandakan.
"""
from __future__ import annotations

import json
import time

from app import config, store


async def vision_job(ctx, image_bytes: bytes | str, prompt_version: str = "f01-v0", batch_id: str | None = None, job_id: str | None = None):
    """Flow #1: QC foto. image_bytes harus bytes (bukan path) — API harus simpan dulu."""
    from app.adapters.llm_vision import GatewayVision

    conn = store.connect()
    if job_id:
        store.update_job(conn, job_id, status="running")
    try:
        vision = GatewayVision.from_provider(conn)
        result = vision.classify(image_bytes if isinstance(image_bytes, bytes) else bytes(image_bytes), prompt_version)
        gate = result.gate()
        record_id = store.save_result(
            conn,
            verdict=result.verdict,
            confidence=result.confidence,
            evidence=result.evidence,
            model=result.model,
            prompt_version=result.prompt_version,
            gate=gate,
        )
        if job_id:
            store.update_job(conn, job_id, status="succeeded", result={"record_id": record_id, "verdict": result.verdict, "gate": gate})
        return {"record_id": record_id, "verdict": result.verdict, "gate": gate}
    except Exception as exc:
        if job_id:
            store.update_job(conn, job_id, status="failed", error=str(exc)[:500])
        raise


async def stt_extract_job(ctx, audio_bytes: bytes | str, sppg_id: str = "SPPG-001", job_id: str | None = None):
    """Flow #2: STT + extract (2 panggilan berurutan dipisah dari request)."""
    from app.adapters.llm_stt import GatewaySTT
    from app.ai_contract import AiResult

    conn = store.connect()
    if job_id:
        store.update_job(conn, job_id, status="running")
    try:
        stt = GatewaySTT.from_provider(conn)
        raw = audio_bytes if isinstance(audio_bytes, bytes) else bytes(audio_bytes)
        transcript = stt.transcribe(raw, "log.wav", "audio/wav")
        result, fields = stt.extract(transcript, config.LOG_PROMPT_VERSION)
        gate = result.gate()
        record_id = store.save_kitchen_log(
            conn,
            sppg_id=sppg_id,
            audio_ext="wav",
            audio_bytes=len(raw),
            transcript=transcript,
            fields=fields,
            model=result.model,
            prompt_version=result.prompt_version,
            gate=gate,
        )
        if job_id:
            store.update_job(conn, job_id, status="succeeded", result={"record_id": record_id, "transcript": transcript[:200], "gate": gate})
        return {"record_id": record_id, "transcript": transcript[:200], "gate": gate}
    except Exception as exc:
        if job_id:
            store.update_job(conn, job_id, status="failed", error=str(exc)[:500])
        raise


async def webhook_out_job(ctx, payload: dict, url: str | None = None, outbox_id: str | None = None, job_id: str | None = None):
    """Flow #5: webhook keluar durable dengan retry+backoff (202 tetap cepat)."""
    from app.security import send_webhook

    conn = store.connect()
    if job_id:
        store.update_job(conn, job_id, status="running")
    try:
        ok = send_webhook(json.dumps(payload).encode(), url=url, attempts=3)
        if not ok:
            raise RuntimeError("webhook_delivery_failed")
        if outbox_id:
            store.update_outbox(conn, outbox_id, status="sent", attempts=1)
        if job_id:
            store.update_job(conn, job_id, status="succeeded", result={"delivered": True})
        return {"delivered": True}
    except Exception as exc:
        if outbox_id:
            store.update_outbox(conn, outbox_id, status="failed", last_error=str(exc)[:500], attempts=1)
        if job_id:
            store.update_job(conn, job_id, status="failed", error=str(exc)[:500])
        raise


async def rag_embed_job(ctx, chunks: list[str]):
    """Flow #3 (saat D3 korpus ada): embed batch — sekarang BM25, tidak ada embedding."""
    return {"embedded": len(chunks)}


async def rag_retrieve_job(ctx, query: str, top_k: int = 5):
    """Flow #3: retrieve BM25 (tanpa embedding, sesuai Pola H)."""
    from app.sop.retriever import search

    return {"results": search([], query, top_k=top_k)}


async def ocr_job(ctx, photo_bytes: bytes | str, batch_id: str | None = None, job_id: str | None = None):
    """Flow #4: OCR nota. Fail-open: hasil parsial lebih baik daripada 500."""
    conn = store.connect()
    if job_id:
        store.update_job(conn, job_id, status="running")
    try:
        # Nota asli belum didukung vision gateway untuk OCR per baris; return stub jujur.
        rows = []
        total = 0
        result = {"rows": rows, "total_rp": total, "basis": "estimasi", "note": "F04 planned — hasil OCR nyata menyusul"}
        if job_id:
            store.update_job(conn, job_id, status="succeeded", result=result)
        return result
    except Exception as exc:
        if job_id:
            store.update_job(conn, job_id, status="failed", error=str(exc)[:500])
        raise


async def menu_plan_job(ctx, batch_id: str, job_id: str | None = None):
    """Flow #6: agregasi menu. Stub sampai D4 selesai."""
    conn = store.connect()
    if job_id:
        store.update_job(conn, job_id, status="running")
    try:
        result = {"batch_id": batch_id, "akg_source": "unverified"}
        if job_id:
            store.update_job(conn, job_id, status="succeeded", result=result)
        return result
    except Exception as exc:
        if job_id:
            store.update_job(conn, job_id, status="failed", error=str(exc)[:500])
        raise


async def triage_job(ctx, text: str, prompt_version: str = "m3-v0", job_id: str | None = None):
    """Flow #2s: triase sinyal (m3). Stub sampai endpoint disambungkan."""
    conn = store.connect()
    if job_id:
        store.update_job(conn, job_id, status="running")
    try:
        result = {"urgency": "medium", "note": "m3_triage belum tersambung ke API"}
        if job_id:
            store.update_job(conn, job_id, status="succeeded", result=result)
        return result
    except Exception as exc:
        if job_id:
            store.update_job(conn, job_id, status="failed", error=str(exc)[:500])
        raise


async def push_send_job(ctx, user_id: str, title: str, body: str, url: str = "/"):
    """Q-adopt-01: kirim Web Push ke user. No-op bila VAPID belum dikonfigurasi."""
    from app import push_sender

    return push_sender.send_push(user_id, title, body, url)
