# AI Role — Layar 26 — SOP & Halal

| Hal | Isi |
|---|---|
| Model | F02 merencanakan LLM + RAG atas korpus SOP/halal |
| Peran | F02 merencanakan LLM + RAG atas korpus SOP/halal. TERBLOKIR PENYEDIA: aivokey tidak punya embedding/rerank (ADR-0008) — RAG tidak bisa dibangun tanpa embedding. Korpus (D3) juga belum ada. Dua blocker aktif. sampai keduanya selesai, layar ini simulasi. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
