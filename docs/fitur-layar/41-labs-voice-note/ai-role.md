# AI Role — Layar 41 — Labs Voice note

| Hal | Isi |
|---|---|
| Model | F03 STT: `whisper-large-v3` (aivokey) di backend; adapter `adapters/aivokey_stt |
| Peran | F03 STT: `whisper-large-v3` (aivokey) di backend; adapter `adapters/aivokey_stt.py`. Ekstraksi log dapur oleh `m?`. TTS (FR-2) TERBLOKIR: aivokey tidak punya TTS. Hari ini di mockup: perekam nyata + STT nyata bila API dikonfigurasi; jika tidak: simulasi. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
