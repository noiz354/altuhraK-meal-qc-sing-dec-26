# AI Role — Layar 18 — Rute pasok

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — relasi CRUD |
| Peran | TIDAK ADA — relasi CRUD. Optimasi rute (TSP) adalah CUT — tidak ada di layar ini (PETA-INSPIRASI Tier D). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
