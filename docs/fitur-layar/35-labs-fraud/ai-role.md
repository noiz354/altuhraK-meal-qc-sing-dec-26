# AI Role — Layar 35 — Labs Fraud

| Hal | Isi |
|---|---|
| Model | TIDAK ADA di layar ini |
| Peran | TIDAK ADA di layar ini. Deteksi variance nyata adalah derivasi deterministik dari nota (F04) — layar ini hanya demo. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
