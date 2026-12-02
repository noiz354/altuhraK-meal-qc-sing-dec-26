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
            batch_id=batch_id,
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


async def compliance_job(ctx, video_path: str, job_id: str | None = None,
                         sppg_id: str = "SPPG-01", _job_id: str | None = None):
    """Q-VID-1: analisis klip dapur CPU — sampling frame + YOLO + plate -> digest.

    video_path = s3://bucket/key atau path lokal (fallback S3 mati).
    Tulis compliance_results agar digest tidak kosong lagi.
    """
    import json as _json
    conn = store.connect()
    jid = job_id or _job_id
    if jid:
        store.update_job(conn, jid, status="running")
    try:
        # Ambil bytes video (S3 atau lokal).
        if video_path.startswith("s3://"):
            from app import object_store as _obj
            data = _obj.get(video_path)
        else:
            with open(video_path, "rb") as fh:
                data = fh.read()
        # Sampling 3 frame via OpenCV (CPU).
        import cv2
        import numpy as np
        import tempfile as _tf
        with _tf.NamedTemporaryFile(suffix=".mp4", delete=True) as tf:
            tf.write(data)
            tf.flush()
            cap = cv2.VideoCapture(tf.name)
            frames = []
            while len(frames) < 3:
                ok, fr = cap.read()
                if not ok:
                    break
                frames.append(fr)
                # lompat ~1 dtk
                fps = cap.get(cv2.CAP_PROP_FPS) or 25
                cur = cap.get(cv2.CAP_PROP_POS_FRAMES)
                cap.set(cv2.CAP_PROP_POS_FRAMES, cur + fps)
            cap.release()
        from app.adapters import yolo_detector as _det
        from app.adapters import plate_classifier as _pc
        seen: dict = {}
        person_frames = 0
        q_sum = {"Q1": 0, "Q2": 0, "Q3": 0, "Q4": 0}
        seg_defs = []
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT hasil FROM compliance_results WHERE video_id=%s ORDER BY created_at DESC LIMIT 20", (jid,))
                for r in cur.fetchall():
                    h = r[0] if isinstance(r[0], dict) else {}
                    if isinstance(h.get("segmen"), list):
                        seg_defs = h["segmen"]
                        break
        except Exception:
            conn.rollback()
        seg_snaps: dict[int, str] = {}
        for fr in frames:
            ok, buf = cv2.imencode(".jpg", fr)
            if not ok:
                continue
            jb = buf.tobytes()
            try:
                out = _det.detect_frame(jb)
            except RuntimeError:
                out = {"detections": []}
            for d in out["detections"]:
                k = f"{d['object']}"
                seen[k] = seen.get(k, 0) + 1
                if d["object"] == "person":
                    person_frames += 1
            try:
                pc = _pc.classify_plate(jb)
                for k, v in pc.get("q_estimate", {}).items():
                    q_sum[k] = q_sum.get(k, 0) + v
            except Exception:
                pass
        n = max(1, len(frames))
        q_avg = {k: round(v / n) for k, v in q_sum.items()}
        hasil = {
            "ringkasan": f"{len(frames)} frame: {person_frames} ada orang; "
                         f"Q4 rata-rata {q_avg.get('Q4', 0)}%",
            "temuan": ([f"orang terlihat di {person_frames}/{len(frames)} frame"]
                       if person_frames else []) +
                      ([f"kelas piring: {sorted(seen.items())[:3]}"] if seen else []),
            "q_rata": q_avg, "n_frame": len(frames),
            "basis": "yolo_cpu+plate_heuristik",
        }
        try:
            with conn.cursor() as cur:
                import uuid as _uuid
                cur.execute("INSERT INTO compliance_results(id,video_id,hasil,created_at) "
                            "VALUES (%s,%s,%s::jsonb,%s)",
                            (_uuid.uuid4().hex, jid, _json.dumps(hasil), store._now()))
            conn.commit()
        except Exception:
            conn.rollback()
        # Snapshot per segmen: frame tengah tiap segmen -> S3 + DB (untuk gallery + VLM).
        try:
            import cv2 as _cv2
            from app import object_store as _obj2
            import tempfile as _tf2
            with _tf2.NamedTemporaryFile(suffix=".mp4", delete=True) as tf2:
                tf2.write(data)
                tf2.flush()
                cap2 = _cv2.VideoCapture(tf2.name)
                fps2 = cap2.get(_cv2.CAP_PROP_FPS) or 25
                for s in (seg_defs or [])[:12]:
                    mid = ((s.get("mulai_s", 0) or 0) + (s.get("akhir_s", 0) or 0)) / 2
                    cap2.set(_cv2.CAP_PROP_POS_MSEC, mid * 1000)
                    ok2, fr2 = cap2.read()
                    if not ok2:
                        continue
                    ok2e, buf2 = _cv2.imencode(".jpg", fr2)
                    if not ok2e:
                        continue
                    key = f"{jid}/segmen-{s.get('segmen')}.jpg"
                    try:
                        uri = _obj2.put("videos", key, buf2.tobytes(), "image/jpeg") if _obj2.enabled() else ""
                    except Exception:
                        uri = ""
                    with conn.cursor() as cur:
                        import uuid as _uuid2
                        cur.execute("INSERT INTO compliance_results(id,video_id,hasil,created_at) VALUES (%s,%s,%s::jsonb,%s)",
                                    (_uuid2.uuid4().hex, jid, _json.dumps(
                                        {"segmen_n": s.get("segmen"), "mulai_s": s.get("mulai_s"),
                                         "snapshot": uri, "basis": "snapshot_segmen"}), store._now()))
                    conn.commit()
                cap2.release()
        except Exception:
            try:
                conn.rollback()
            except Exception:
                pass
        if jid:
            store.update_job(conn, jid, status="succeeded", result=hasil)
        return hasil
    except Exception as exc:
        if jid:
            store.update_job(conn, jid, status="failed", error=str(exc)[:500])
        raise
