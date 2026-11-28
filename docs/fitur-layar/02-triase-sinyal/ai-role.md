# AI Role — Layar 02 — Triase sinyal

| Hal | Isi |
|---|---|
| Model | `m3_triage |
| Peran | `m3_triage.py` mengklasifikasi urgensi sinyal (chat provider terdaftar). Input: transkrip voice, teks laporan, objek klip. Output: urgensi INFO/WARN/CRITICAL + kategori. Confidence rendah -> 'perlu verifikasi'. STT: `<model STT terdaftar>` untuk voice (F03). |
| Lokasi pemanggilan | Backend FastAPI (bukan dari browser). Adapter: `app/adapters/llm_*.py`. Kontrak: `app/ai_contract.py` (AiResult) |
| Gate | confidence < ambang -> `needs_review` (P4); tanpa evidence -> tidak ada verdict |
| Dilarang | Keputusan otomatis tanpa manusia; model lokal tanpa persetujuan owner (P1); angka final untuk yang belum diputuskan (P5); nama/wajah siswa (P4) |
