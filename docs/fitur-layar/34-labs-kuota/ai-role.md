# AI Role — Layar 34 — Labs Kuota

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — metering mockup |
| Peran | TIDAK ADA — metering mockup. Metering nyata adalah F10 (PARTIAL). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
