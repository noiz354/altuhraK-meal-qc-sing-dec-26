# AI Role — Layar 44 — Labs Face recognition server

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — dan MEMANG TIDAK BOLEH ada |
| Peran | TIDAK ADA — dan MEMANG TIDAK BOLEH ada. Setiap sistem yang mengenali wajah di server melanggar P4. Tidak ada model yang diizinkan untuk ini. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
