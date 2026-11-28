# AI Role — Layar 11 — Nota supplier

| Hal | Isi |
|---|---|
| Model | Model `vision` dari provider terdaftar (registry) |
| Peran | F04 mengusulkan VLM provider terdaftar `<model vision/chat terdaftar>` untuk OCR (skema per baris: {nama_bahan, qty, satuan, harga, total} + confidence per field). Mesin OCR lokal (Tesseract/ONNX) = pelanggaran P1. Hari ini: simulasi — OCR nyata belum ada. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
