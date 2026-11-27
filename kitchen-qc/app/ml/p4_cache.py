"""P4 — Semantic cache cosine + TTL (F10 FR-1, ADR-0009).

Kunci = embedding prompt (provider tambahan [OI], ADR-0009) + konteks.
Hit: cosine >= CACHE_COSINE_MIN (default 0,95) dan belum kedaluwarsa ->
payload sama + cache_hit:true, nol panggilan model, latency <= 300ms.
Miss/gagal embedding -> None (pemanggil memanggil model lalu men-cache).
"""
from __future__ import annotations

import hashlib
import uuid

from app import config
from app.store import _now  # format waktu TIMESTAMPTZ yang sama dengan modul lain


def _cosine(a, b) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    return 0.0 if na == 0 or nb == 0 else dot / (na * nb)


def context_hash(space_id: str = "", version: str = "") -> str:
    return hashlib.sha256(f"{space_id}|{version}".encode()).hexdigest()


def lookup(conn, feature: str, prompt_vec: list[float], context: str) -> dict | None:
    """Cari entri belum kedaluwarsa dengan cosine >= ambang. None bila miss."""
    min_cosine = config.CACHE_COSINE_MIN
    with conn.cursor() as cur:
        cur.execute(
            "SELECT answer, citations, model, created_at, prompt_embedding::text "
            "FROM semantic_cache WHERE feature = %s AND context_hash = %s "
            "AND expires_at > now() ORDER BY created_at DESC LIMIT 20",
            (feature, context))
        rows = cur.fetchall()
    best = None
    best_score = -1.0
    for answer, citations, model, created_at, vec_text in rows:
        vec = [float(v) for v in vec_text.strip("[]").split(",") if v.strip()]
        score = _cosine(prompt_vec, vec)
        if score >= min_cosine and score > best_score:
            best_score = score
            best = {"answer": answer, "citations": citations, "model": model,
                    "created_at": created_at.isoformat() if hasattr(created_at, "isoformat") else created_at,
                    "cosine": score}
    return best


def store_entry(conn, feature: str, prompt_vec: list[float], context: str,
                answer: str, citations, model: str) -> str:
    entry_id = uuid.uuid4().hex
    vec_literal = "[" + ",".join(str(v) for v in prompt_vec) + "]"
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO semantic_cache "
            "(id, feature, prompt_embedding, context_hash, answer, citations, model, created_at, expires_at) "
            "VALUES (%s,%s,%s::vector,%s,%s,%s::jsonb,%s,now(), now() + (%s||' seconds')::interval) "
            "RETURNING created_at",
            (entry_id, feature, vec_literal, context, answer, _json(citations),
             model, str(config.CACHE_TTL_S)))
    return entry_id


def _json(value) -> str:
    import json as _json_mod
    return _json_mod.dumps(list(value) if isinstance(value, (list, tuple)) else value)


def invalidate(conn, feature: str | None = None) -> int:
    """Hapus cache kedaluwarsa (atau semua bila feature None). Kembalikan jumlah."""
    with conn.cursor() as cur:
        if feature:
            cur.execute("DELETE FROM semantic_cache WHERE feature = %s AND expires_at <= now()", (feature,))
        else:
            cur.execute("DELETE FROM semantic_cache WHERE expires_at <= now()")
        return cur.rowcount
