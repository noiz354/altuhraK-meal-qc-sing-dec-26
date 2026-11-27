# ADR-0001 — Inferensi hanya lewat Vultr Serverless Inference

> Dokumen historis. Dipertahankan sebagai catatan keputusan awal; yang berlaku kini ADR-0008.

Status: **Accepted** · Tanggal 2026-11-17 · Mengikat semua fitur · **DIGANTIKAN oleh ADR-0008 (2026-11-27) — penyedia inferensi kini aivokey**

## Konteks

Produk harus bisa didemokan di AI Builder Cup dengan satu provider yang kredensialnya tersedia,
tanpa mengelola GPU/model lokal. Beberapa ide fitur (APD, OCR nota, NL-to-SQL) biasanya
diselesaikan dengan model lokal (YOLO/Whisper/LLM lokal).

## Keputusan

Semua inferensi (LLM, vision, embeddings, rerank, STT, TTS, image, video, router) melalui
`https://api.vultrinference.com/v1`. Model lokal, ONNX lokal, LoRA lokal, atau provider lain
dilarang — termasuk di balik feature flag.

## Konsekuensi

- Satu jalur biaya, satu set kredensial, satu titik kegagalan.
- Fitur yang hanya mungkin dengan model lokal (mis. YOLO APD) harus diubah ke VLM Vultr atau
  dihapus.
- `alt_provider` di `FEATURE-FLAGS.md` berstatus **LOCKED**.
- Test tidak boleh menyentuh jaringan; adaptor memakai `httpx.MockTransport`.

## Alternatif yang ditolak

Model lokal (gratis, offline) · OpenAI/Anthropic (kualitas) · hybrid routing ke provider lain.
Alasan penolakan: melanggar P1 dan menambah permukaan operasional yang tidak bisa diverifikasi.
