# Ringkasan adopsi untuk Meal QC / MBG-SPPG (2026-11-30)

Tidak ada penggabungan kode. Setiap pola di bawah punya bukti terverifikasi di
`VERIFY.md` (install + HTTP 200) dan audit di `AUDIT.md`. Satu baris justifikasi per pola.

## Pola yang diadopsi

| Pola | Sumber | Justifikasi satu baris |
|---|---|---|
| Backbone operasional (yayasan→SPPG→supplier→sekolah→PO→delivery→konfirmasi, 26 tabel SQL, RBAC role) | MBGHub | Satu-satunya repo dengan model operasi MBG lengkap di PostgreSQL (Supabase) — adopsi skema & alurnya, bukan klien Supabase-nya. |
| Waste/AI evidence (quantile GBM,newsvendor, tray scan OpenCV, flag real-vs-synthetic, eval held-out) | SisaNol | Layer AI dapur paling terukur; evidence-nya eksplisit dan sudah punya `/scan` + `/production` terverifikasi 200. |
| Analisis foto makanan via Gemini + PostgreSQL full-stack kecil | project-mbg | Jembatan tercepat foto ompreng→nutrition di PG yang sudah jalan (404 handler membuktikan server hidup); tinggal ganti key Cloudinary/Gemini. |
| Reasoning advisory terstruktur (Gemini + JSON schema + risk heatmap) | SafeServe | Pola “AI menganjurkan, manusia memutuskan” langsung cocok dengan prinsip advisory Meal QC — tanpa mock-ledger-nya. |
| Voice + RAG + kartu confidence/evidence + endpoint LLM OpenAI-compatible | SchoolPulse AI | Satu-satunya sumber pola voice/RAG/confidence; aadopsi polanya dan bina ulang di PostgreSQL (bukan SQLite-nya). |

## Pola yang ditolak

| Pola | Justifikasi satu baris |
|---|---|
| SQLite sebagai penyimpanan (SchoolPulse) | Gagal syarat platform — Meal QC wajib PostgreSQL; pola SQLite tidak diaudit/hash-chain. |
| Tanpa DB persisten (SisaNol, SafeServe) | Tidak bisa jadi system of record auditable; evidence tanpa penyimpanan append-only bukan bukti. |
| Ledger “blockchain” mock via Pinata (SafeServe) | Klaim immutable tanpa hash-chain terverifikasi — tolak, pakai audit-logging skill (PostgreSQL hash-chain + `audit_verify()`). |
| Frontend kedua/ketiga (Vite ×2, Next.js ×3 di 5 repo) | Meal QC satu pola frontend; adopsi kontrak API-nya saja, jangan bawa framework UI lain. |
| Lock-in Supabase Auth/RLS & Cloudinary wajib (MBGHub/project-mbg) | Vendor lock-in melanggar P1 Meal QC — adopsi skema/byte kontraknya, pindah ke adapter registry + env Meal QC sendiri. |
| Key AI terekspos di browser (SafeServe) | Kebocoran secret by-design; semua inferensi wajib lewat backend adapter (P1 Meal QC). |

## Audit-logging sebagai pengganti klaim ledger

Kelima repo tidak punya audit tamper-evident. Meal QC tetap memakai implementasi
dari skill audit-logging: tabel `audit_logs` hash-chain SHA-256 di PostgreSQL,
trigger tolak UPDATE/DELETE/TRUNCATE, verifikasi `audit_verify()`, dan anchor hash
keluar DB (S3 Object Lock). Pola SafeServe tidak dipakai.

## Artefak kerja ini

- `VERIFY.md` — perintah + hasil eksak (5/5 PASS, termasuk yang gagal lalu diperbaiki).
- `AUDIT.md` — tabel Stack/DB/Endpoints/AI/Evidence/License/Gaps (read-only).
- `DOCKER.md` + `docker/<repo>/` — Dockerfile + compose overlay, `config --quiet` OK,
  port 33101–33105 + 55432 (tidak bentrok dengan port Meal QC).
- `COMMANDS.md` — perintah lokal copy-paste (venv per-repo via uv).
- `repos/` — clone 5 repo (kode tidak diubah).
