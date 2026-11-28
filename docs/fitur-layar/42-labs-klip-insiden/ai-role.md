# AI Role — Layar 42 — Labs Klip insiden

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — klip tanpa analisis AI (by design) |
| Peran | TIDAK ADA — klip tanpa analisis AI (by design). 'Klip insiden' adalah bukti mentah; kesimpulan di tangan manusia. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
