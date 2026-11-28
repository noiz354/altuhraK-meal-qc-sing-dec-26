# P1: model lokal dibuka dengan persetujuan owner — 2026-11-28

Status: **Accepted** · Tanggal: 2026-11-28 · Pengganti: ADR-0010 §"Yang dilarang keras"

## Konteks

P1 (ADR-0010) melarang total model lokal (Ollama, ONNX, whisper.cpp, LoRA). Owner membuka
larangan ini: model lokal seperti YOLOv11 boleh dipakai bila owner menyetujui, supaya
fitur yang modalitasnya belum tersedia di gateway (embedding/rerank/TTS/router: F02,
F03 FR-2, F10) dan deteksi vision real-time (YOLOv11 PPE/cCTV) bisa berjalan tanpa
menunggu vendor.

## Keputusan

- Model lokal **boleh** bila owner menyetujui; approval dicatat di work log + ADR ini.
- Yang tetap dilarang: memanggil model secara langsung dari `app/` di luar adapter
  registry (`app/adapters/`). Model lokal wajib dibungkus adapter (mis. `yolo_adapter.py`
  atau endpoint kompatibel-OpenAI) agar: tidak vendor lock-in, tetap lewat `/v1/providers`,
  dan output tetap advisory `AiResult` (confidence + evidence + model + prompt_version, P4).
- Larangan stack (`aws-*`, `amazon-bedrock`, `cloudflare-*`, `vercel-*` deploy) tidak berubah.

## Akibat

- `AGENTS.md` §3 (P1), §3A butir 4, §4 "Jangan pakai" sudah diselaraskan 2026-11-28.
- `FEATURE-FLAGS.md:11,72` dan `05-TRACEABILITY.md:71` masih menyebut larangan lama —
  dicatat sebagai tech-debt untuk dibersihkan di tugas berikutnya (dilewati, bukan diblokir).
- F11 WebRTC/RTSP tetap dilarang oleh ADR-0005 — pembukaan P1 tidak membuka streaming.
