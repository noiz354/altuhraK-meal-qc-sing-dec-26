# AI Role — Layar 33 — Labs Pencairan supplier

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — nol model |
| Peran | TIDAK ADA — nol model. Tidak ada payment gateway. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
