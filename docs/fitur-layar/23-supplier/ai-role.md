# AI Role — Layar 23 — Supplier

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — evaluasi adalah penilaian manusia berbasis nota (layar 11/24) |
| Peran | TIDAK ADA — evaluasi adalah penilaian manusia berbasis nota (layar 11/24). P1: tanpa persetujuan owner, tidak ada model lokal di sini. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
