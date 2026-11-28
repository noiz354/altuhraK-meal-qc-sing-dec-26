# AI Role — Layar 38 — Labs Aplikasi native

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — status distribusi adalah label statis |
| Peran | TIDAK ADA — status distribusi adalah label statis. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
