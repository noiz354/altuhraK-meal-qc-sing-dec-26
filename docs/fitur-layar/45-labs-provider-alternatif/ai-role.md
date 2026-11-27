# AI Role — Layar 45 — Labs Provider alternatif

| Hal | Isi |
|---|---|
| Model | TIDAK ADA — titiknya adalah melarang AI lain |
| Peran | TIDAK ADA — titiknya adalah melarang AI lain. Jika provider lain dipakai, konstitusi diamandemen dan tercatat di `00-CONSTITUTION.md` (bukan diam-diam). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/aivokey_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
