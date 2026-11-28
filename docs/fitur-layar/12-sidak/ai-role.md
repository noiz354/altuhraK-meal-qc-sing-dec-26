# AI Role — Layar 12 — Sidak

| Hal | Isi |
|---|---|
| Model | TIDAK ADA model di layar ini |
| Peran | TIDAK ADA model di layar ini. Stratifikasi dihitung deterministik dari skor/tren (bukan AI). Klasifikasi 'terlalu bagus/prioritas' adalah aturan, bukan keputusan AI. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
