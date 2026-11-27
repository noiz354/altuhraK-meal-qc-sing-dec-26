# AI Role — Layar 09 — QC foto

| Hal | Isi |
|---|---|
| Model | `deepseek-v4 |
| Peran | `deepseek-v4.1-flash-1017` (vision, aivokey). Modul `m1_vision_qc`. Precheck lokal (blur/variance Laplacian, kontras) jalan SEBELUM model — gratis dan cepat. Skor: porsi/higiene/kesegaran 0-100; findings maks 3; verdict PASS jika semua >= 80, WARN jika ada 60-79, FAIL jika ada < 60. Ambang D2 masih OPEN-QUESTION. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
