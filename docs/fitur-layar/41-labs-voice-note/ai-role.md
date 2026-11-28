# AI Role — Layar 41 — Labs Voice note

| Hal | Isi |
|---|---|
| Model | F03 STT: `<model STT terdaftar>` (provider gateway) di backend; adapter `adapters/llm_stt |
| Peran | F03 STT: `<model STT terdaftar>` (provider gateway) di backend; adapter `adapters/llm_stt.py`. Ekstraksi log dapur oleh `m?`. TTS (FR-2) TERBATAS KONFIGURASI: daftarkan provider/model `tts` di registry. Hari ini di mockup: perekam nyata + STT nyata bila API dikonfigurasi; jika tidak: simulasi. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
