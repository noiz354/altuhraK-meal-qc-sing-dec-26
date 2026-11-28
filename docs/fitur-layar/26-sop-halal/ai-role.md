# AI Role — Layar 26 — SOP & Halal

| Hal | Isi |
|---|---|
| Model | F02 merencanakan LLM + RAG atas korpus SOP/halal |
| Peran | F02 merencanakan LLM + RAG atas korpus SOP/halal. TERBATAS KONFIGURASI: daftarkan provider/model `embed` + `rerank` di registry agar RAG aktif. Korpus (D3) juga belum ada; sampai keduanya selesai, layar ini simulasi. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
