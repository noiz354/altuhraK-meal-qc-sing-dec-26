# AI Role — Layar 21 — Dasar keputusan

| Hal | Isi |
|---|---|
| Model | Data di layar ini dari kalkulasi deterministik (rata-rata sisa) |
| Peran | Data di layar ini dari kalkulasi deterministik (rata-rata sisa). Rekomendasi AI ada di layar 01/03, bukan di sini. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
