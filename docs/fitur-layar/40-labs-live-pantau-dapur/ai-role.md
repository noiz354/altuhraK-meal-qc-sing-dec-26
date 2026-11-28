# AI Role — Layar 40 — Labs Live pantau dapur

| Hal | Isi |
|---|---|
| Model | F11 memakai `m9_live_ladder` + `measure_live_verdict |
| Peran | F11 memakai `m9_live_ladder` + `measure_live_verdict.py`. AI hanya di backend (verdict frame). Golden verdict GAGAL (6/15 sama) — gate I11 aktif: frame tidak pernah auto-QC. Di mockup: tanpa AI. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
