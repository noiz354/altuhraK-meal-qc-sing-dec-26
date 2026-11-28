# AI Role — Layar 01 — Audit sisa Q1–Q4

| Hal | Isi |
|---|---|
| Model | Model `chat` + `vision` dari provider terdaftar (registry) |
| Peran | provider gateway `<model vision/chat terdaftar>` (chat) memilih opsi revisi; vision menilai foto sisa. Input: sisa7 per kuadran + sinyal + catatan chef. Output: 3 opsi + confidence + evidence. Gate: confidence < ambang -> needs_review (P4). Tanpa evidence -> tidak ada verdict. Model lokal hanya bila owner menyetujui (P1) (P1). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
