# AI Role — Layar 27 — NL-to-SQL

| Hal | Isi |
|---|---|
| Model | F07 merencanakan LLM text-to-SQL (read-only policy) |
| Peran | F07 merencanakan LLM text-to-SQL (read-only policy). Kekuatan: SQL tampil untuk verifikasi manusia. Hari ini: simulasi — tidak ada DB nyata yang di-query. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
