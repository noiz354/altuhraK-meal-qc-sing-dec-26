# ADR 0007 — GenAI (P1 Gateway, tidak berubah)

Tanggal: 2026-11-30 · Status: Accepted (owner 2026-11-30 — CCTV-00 gate lulus, tidak berubah)

## Context
Semua inferensi LLM (chat, vision, STT, embedding, TTS, rerank, router) lewat gateway OpenAI-compatible yang terdaftar di `/v1/providers` (P1). CCTV tidak menembahkan model LLM baru: YOLO adalah model lokal (ADR 0004), bukan LLM; Live tile adalah streaming video (bukan inferensi).

## Keputusan
- P1 tetap berlaku: semua klien CCTV bebas pilih provider; worker CCTV tidak hardcode URL vendor / API non-OpenAI-compatible.
- TTS konfirmasi (F03 FR-2) tetap via adapter TTS gateway (`app/adapters/openai_tts.py`), bukan client-side TTS model.
- RAG admin (F02) dan SOP halal (F10) tetap di gateway; tidak ada embedding/rerank/TTS/router lokal tanpa approval owner (dicatat di work log + 03-ARCHITECTURE-SPEC.md).

## Backlog: CCTV-10
