# AI Role — Layar 04 — Terima ompreng

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — input manusia murni |
| Peran | TIDAK ADA — input manusia murni. Selisih dicatat sebagai fakta hitungan, bukan kesimpulan AI. Dilarang memakai AI untuk menilai 'apakah selisih ini wajar'. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
