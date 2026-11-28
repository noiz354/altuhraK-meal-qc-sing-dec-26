# AI Role — Layar 29 — Platform

| Hal | Isi |
|---|---|
| Model | F10 memakai kemampuan `router` dari provider terdaftar — daftarkan model router/chat di registry |
| Peran | F10 memakai kemampuan `router` dari provider terdaftar — daftarkan model router/chat di registry. Evaluasi ada di `m8_eval.py` (PARTIAL). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
