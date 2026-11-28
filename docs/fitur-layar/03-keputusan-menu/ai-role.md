# AI Role — Layar 03 — Keputusan menu

| Hal | Isi |
|---|---|
| Model | chat provider terdaftar memilih kombinasi bahan per menu (10 hari) |
| Peran | chat provider terdaftar memilih kombinasi bahan per menu (10 hari). Kalkulator gizi DETERMINISTIK (sumber: bahan_lokal per 100g x qty, bulatkan 1 desimal) — LLM tidak boleh menghitung gizi. Validasi server: tolak menu di luar rentang. Latency p95 < 60 dtk. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
