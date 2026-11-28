# AI Role — Layar 32 — Labs Opt-out & realokasi

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — hitungan aturan sederhana (12 porsi per realokasi) |
| Peran | TIDAK ADA — hitungan aturan sederhana (12 porsi per realokasi). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
