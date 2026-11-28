# AI Role — Layar 06 — Balikin ompreng

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — hitungan manual |
| Peran | TIDAK ADA — hitungan manual. Tidak ada AI yang menilai 'apakah 3 ompreng hilang ini wajar'. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
