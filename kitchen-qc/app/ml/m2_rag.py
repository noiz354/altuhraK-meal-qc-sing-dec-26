"""M2 — chunking, retrieval (cosine), dan jawaban bersitasi.

Semua model lewat client yang di-inject; file ini tidak mengimpor SDK (P1).
Repositori embedding persisten: `app/adapters/openai_embed.py` (ADR-0009) —
penyimpanan vector di pgvector lewat `app/store.py`.
"""
from __future__ import annotations

from typing import Protocol, Sequence

from app.ai_contract import AiResult

from app.ml.types import Chunk, EvalCase, EvalReport, EvalWithFaithfulness

__all__ = [
    "Chunk", "EvalCase", "EvalReport", "EvalWithFaithfulness",
]

NOT_FOUND = "tidak ditemukan di SOP"


class EmbedClient(Protocol):
    def embed(self, texts: Sequence[str]) -> list[list[float]]: ...


class AnswerClient(Protocol):
    def answer(self, query: str, contexts: Sequence[str], prompt_version: str) -> AiResult: ...


def chunk(text: str, size: int, overlap: int) -> list[Chunk]:
    if size <= 0 or overlap < 0 or overlap >= size:
        raise ValueError("ukuran chunk/overlap tidak valid")
    step = size - overlap
    return [Chunk(chunk_id=f"c{start}", text=text[start:start + size], start=start)
            for start in range(0, len(text), step) if start < len(text)]


def _cosine(a: Sequence[float], b: Sequence[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    return 0.0 if na == 0 or nb == 0 else dot / (na * nb)


def retrieve(client: EmbedClient, query: str, chunks: Sequence[Chunk], k: int) -> list[Chunk]:
    if not chunks:
        return []
    vectors = client.embed([query] + [c.text for c in chunks])
    query_vec, doc_vecs = vectors[0], vectors[1:]
    ranked = sorted(zip(chunks, doc_vecs), key=lambda pair: (-_cosine(query_vec, pair[1]),
                                                             pair[0].chunk_id))
    return [c for c, _ in ranked[:k]]


def answer(client: AnswerClient, query: str, chunks: Sequence[Chunk],
           *, prompt_version: str) -> AiResult:
    """Tanpa konteks tidak ada jawaban yang boleh lolos (A2)."""
    if not chunks:
        return AiResult(verdict=NOT_FOUND, confidence=0.0, evidence=(),
                        model="", prompt_version=prompt_version)
    return client.answer(query, [c.text for c in chunks], prompt_version)
