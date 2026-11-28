# AI Role — Layar 14 — Alert + eskalasi

| Hal | Isi |
|---|---|
| Model | `m7_coldchain` menghitung anomali suhu deterministik; escalation policy adalah aturan waktu (lazy-count), bukan AI |
| Peran | `m7_coldchain` menghitung anomali suhu deterministik; escalation policy adalah aturan waktu (lazy-count), bukan AI. N menit = parameter bisnis, bukan output model. |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
