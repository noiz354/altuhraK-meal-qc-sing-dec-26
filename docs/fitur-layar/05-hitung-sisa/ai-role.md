# AI Role — Layar 05 — Hitung sisa

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — angka dari hitungan mata guru |
| Peran | TIDAK ADA — angka dari hitungan mata guru. Model vision (F01) hanya dipakai di D01 untuk memverifikasi silang, bukan dari layar ini. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
