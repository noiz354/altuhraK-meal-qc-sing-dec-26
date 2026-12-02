# Audit UI/UX — Meal QC · Sekolah

Audit UI/UX aplikasi sekolah (`frontend/sekolah`, React 19 + Vite + Tailwind v4) dengan
Chrome DevTools MCP pada **412×915 (mobile, DPR 2)**, plus uji fungsional tiap fitur
lewat backend lokal nyata (`ENV=LOCAL`, PostgreSQL 5433, DB terpisah
`mealqc_sekolah_audit`).

Tanggal: 2026-12-02. Semua angka di dokumen ini hasil pengukuran, bukan perkiraan.

## Isi

| File | Isi |
|---|---|
| `01-AUDIT-UI-UX.md` | Temuan per layar, severity, bukti (selector + angka) |
| `02-MATRIKS-FITUR.md` | Uji satu per satu fitur: aksi → hasil eksak → status |
| `03-REDESIGN-MODERN.md` | Arah desain baru + spesifikasi + roadmap |
| `04-BUG-REPRODUKSI.md` | 10 bug dengan file:line + langkah reproduksi |
| `bukti/*.png` | 18 tangkapan layar **sebelum** perbaikan |
| `bukti/after/*.png` | 12 tangkapan layar **sesudah** perbaikan |
| `bukti/lighthouse/` | `report.json` Lighthouse (sebelum) |
| `bukti/lighthouse-after/` | `report.json` Lighthouse (sesudah) |

## Ringkasan satu paragraf

Tampilan sekolah **konsisten secara visual** (token OKLCH, kontras lolos) tetapi
**tidak bisa dipakai**: dari 44 fitur yang diuji, **11 gagal** dan 3 di antaranya P0
yang mematikan alur utama — mengetik nama sekolah dan membuka link kedua kali
menghasilkan **layar putih total** (`listSchools`/`getSchool` tidak diimpor), chip
"✓ Tersinkron" membuka layar kosong, dan SSE realtime mengirim **135× 401** tanpa
henti. Chrome memakan **194 px (21 %)** sebelum satu baris konten, bahasa **campur
EN/ID dalam satu layar**, dan error internal (`corpus_unavailable`, dump JSON) tampil
apa adanya ke guru.

Setelah perbaikan (worktree `feat/sekolah-ui-modern`): chrome **194 → 64 px**,
Lighthouse a11y **98 → 100**, best-practices **96 → 100**, SEO **82 → 91**,
0 error konsol, 0 request 4xx.

## Cara reproduksi

```bash
# 1. DB terpisah (pytest TRUNCATE menghapus data di DB utama)
psql -h 127.0.0.1 -p 5433 -U mealqc -d postgres -c "CREATE DATABASE mealqc_sekolah_audit"
pg_dump -h 127.0.0.1 -p 5433 -U mealqc -d mealqc --schema-only --no-owner -n public \
  | psql -q -h 127.0.0.1 -p 5433 -U mealqc -d mealqc_sekolah_audit
env DATABASE_URL=postgresql://mealqc:***@127.0.0.1:5433/mealqc_sekolah_audit \
  .venv/bin/python scripts/seed_demo.py          # -> 28 batch, 4 sekolah, 4 sinyal

# 2. backend
cd kitchen-qc && ENV=LOCAL \
  DATABASE_URL=postgresql://mealqc:***@127.0.0.1:5433/mealqc_sekolah_audit \
  ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8020

# 3. frontend
cd frontend/sekolah && VITE_API_TARGET=http://127.0.0.1:8020 npx vite --port 5180

# 4. Chrome DevTools MCP
emulate {viewport:"412x915x2,mobile,touch"} → navigate http://127.0.0.1:5180/
```

## Batasan (yang tidak diverifikasi)

- **Antrean offline nyata** tidak diuji: butuh memutus jaringan yang juga mematikan
  Vite HMR. Yang diuji hanya jalur online + tampilan sheet antrean.
- **Kamera / `getUserMedia`**: Chrome headless mematikan target DevTools saat izin
  kamera diminta.
- **Perekam suara + STT**: butuh mikrofon; modul lazy termuat, rekaman tidak diuji.
- **BarcodeDetector QR**: tidak ada gambar QR asli; hanya jalur input manual.
- **Verdict harga `wajar`/`di_atas_batas`**: butuh ≥3 nota pembanding; DB audit hanya
  menghasilkan `tidak_ada_acuan`.
- **Enroll wajah**: butuh consent + endpoint face; hanya validasi "butuh izin ortu".
- **Agentic-browsing 50** tidak ditindak: metrik baru, tidak relevan untuk PWA internal
  berpagar tautan.
