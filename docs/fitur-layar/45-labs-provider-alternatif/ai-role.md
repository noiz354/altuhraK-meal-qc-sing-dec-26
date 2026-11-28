# AI Role — Layar 45 — Labs Provider alternatif

| Hal | Isi |
|---|---|
| Model | Ditentukan oleh provider terdaftar per kemampuan (registry) |
| Peran | Layar ini tidak memanggil AI. Ia mengarahkan admin ke pendaftaran provider: `google` memakai endpoint kompatibel-OpenAI resmi Google; `openai_compatible` memakai base URL bebas. Model dipilih dari hasil `GET /models` atau preset yang dapat ditimpa. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); menyimpan nilai API key di registry/UI; angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
