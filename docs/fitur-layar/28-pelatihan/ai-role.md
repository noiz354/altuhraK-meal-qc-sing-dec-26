# AI Role — Layar 28 — Pelatihan

| Hal | Isi |
|---|---|
| Model | F09 merencanakan text-to-image/video via aivokey (`gpt-image-1 |
| Peran | F09 merencanakan text-to-image/video via aivokey (`gpt-image-1.5`, `minimax-m3`). Hari ini: tidak ada modul yang dipanggil. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
