# AI Role — Layar 43 — Labs Login passkey

| Hal | Isi |
|---|---|
| Model | TIDAK ADA model |
| Peran | TIDAK ADA model. Passkey adalah kriptografi perangkat (WebAuthn), bukan ML. Face recognition di server = LOCKED (P4, layar 44). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
