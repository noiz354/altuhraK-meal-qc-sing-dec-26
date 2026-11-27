# AI Role — Layar 01 — Audit sisa Q1–Q4

| Hal | Isi |
|---|---|
| Model | aivokey `deepseek-v4 |
| Peran | aivokey `deepseek-v4.1-flash-1017` (chat) memilih opsi revisi; vision menilai foto sisa. Input: sisa7 per kuadran + sinyal + catatan chef. Output: 3 opsi + confidence + evidence. Gate: confidence < ambang -> needs_review (P4). Tanpa evidence -> tidak ada verdict. Model lokal dilarang (P1). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
