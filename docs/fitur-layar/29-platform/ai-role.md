# AI Role — Layar 29 — Platform

| Hal | Isi |
|---|---|
| Model | F10 merencanakan decision router di aivokey — TERBLOKIR: penyedia tidak punya decision router (ADR-0008) |
| Peran | F10 merencanakan decision router di aivokey — TERBLOKIR: penyedia tidak punya decision router (ADR-0008). Evaluasi ada di `m8_eval.py` (PARTIAL). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
