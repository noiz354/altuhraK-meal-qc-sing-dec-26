# AI Role — Layar 28 — Pelatihan

| Hal | Isi |
|---|---|
| Model | Model image/video dari provider terdaftar bila kemampuan itu didaftarkan |
| Peran | F09 merencanakan text-to-image/video via provider gateway (`<model image terdaftar>`, `<model video terdaftar>`). Hari ini: tidak ada modul yang dipanggil. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
