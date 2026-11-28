# AI Role — Layar 08 — Pantangan siswa

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — input manusia |
| Peran | TIDAK ADA — input manusia. Tidak ada penilaian AI terhadap kategori. Aturan P4 melarang identifikasi siswa. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
