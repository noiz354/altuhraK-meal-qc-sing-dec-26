# AI Role — Layar 24 — Nota tercatat

| Hal | Isi |
|---|---|
| Model | TIDAK ADA di layar ini — input manual dari supplier |
| Peran | TIDAK ADA di layar ini — input manual dari supplier. OCR otomatis (layar 11, F04) adalah jalur terpisah. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
