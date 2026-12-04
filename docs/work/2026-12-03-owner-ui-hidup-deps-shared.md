# Owner "Tanya Data" AI — hidupkan UI + perbaiki deps shared — 2026-12-03

Status: **Selesai (parsial)** · Pemilik: OpenCode
Terkait: `docs/2026-12-03-owner-tanya-data-ai.pdf` · `frontend/owner/` · `frontend/shared/package.json`

## 1. Tujuan

Menjawab "UI-nya tidak ada kah?" (halaman `127.0.0.1:5173` `ERR_CONNECTION_REFUSED`)
dengan menghidupkan backend + frontend owner, dan memperbaiki error dependensi
yang muncul saat dev server jalan.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/shared/package.json` (+ lock) | tambah `class-variance-authority`, `clsx`, `tailwind-merge` ke `dependencies` (dipakai file di `shared/packages/ui/*`, sebelumnya tak dideklarasikan) |
| (tidak ada file diubah) | `npm install` di `frontend/owner` (371 paket); backend + owner dijalankan via `nohup` |

## 3. Bukti

```bash
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8000/openapi.json
# 200
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:5173/
# 200 (HTML id, shell Vite; log owner 0 baris error)
grep -iE 'could not be resolved|Failed to resolve' /tmp/opencode/mealqc-owner.log
# kosong — error resolusi clsx/tailwind-merge/class-variance-authority/hls.js hilang
```

Hasil: backend 8000 OK, frontend owner 5173 OK (halaman tampil, siap Refresh di browser).

## 4. Keputusan

- Proxy `/v1` → `VITE_API_TARGET=http://127.0.0.1:8000` (bukan default config `localhost:8017`,
  dan bukan backend port 8000 tanpa env — sesuai pola `2026-12-02-jalankan-frontend-sekolah.md`).
- Server dijalankan via `nohup ... &` + log `/tmp/opencode/mealqc-*.log` — background
  harness (`background:true` + timeout 30 dtk) me-SIGTERM proses saat timeout
  (exit 143), sehingga server ikut mati. Pelajaran: jangan pakai timeout harness
  untuk server long-running.
- Dua kegagalan menjalankan frontend sebelum fix: (1) timeout harness mematikan
  server; (2) perintah kedua jalan dari `kitchen-qc/` sehingga npm memakai
  `package.json` root + vite global Windows yang rusak
  (`Cannot find module @rollup/rollup-linux-x64-gnu`). Perintah benar: vite lokal
  owner (`./node_modules/.bin/vite`) dari `frontend/owner/`.
- Deps ditambah ke `frontend/shared/package.json` (bukan di tiap app) karena
  bare import di-resolve dari lokasi file shared, bukan dari `owner/node_modules`.
  Alternatif (symlink/workspace) ditolak — pola repo ini per-app `npm install`.

## 5. Open question

- Tidak ada untuk task ini.

## 6. Yang dilewati (wajib bila ada)

- Verifikasi klik manual kartu "Tanya data sisa" di browser — hanya curl 200 shell Vite.
- Seed data (`scripts/seed_demo.py`) belum dijalankan di sesi ini — kartu Tanya
  akan menjawab "belum bisa dijawab"/klarifikasi sampai ada data + provider chat.
- `verify_docs.py` belum dijalankan untuk work log ini.

## 7. Next step

- [ ] Refresh `http://127.0.0.1:5173/` di browser, coba kartu "Tanya data sisa".
- [ ] Jalankan `scripts/seed_demo.py` bila kartu kosong (butuh data batch/waste).
- [ ] Putuskan: `Dockerfile.frontend` hanya `COPY frontend/${APP}/` (tanpa `shared/`)
  padahal alias `@shared` menunjuk ke `frontend/shared/packages` — build image
  owner kemungkinan gagal resolve `@shared`. Perlu tiket tersendiri (di luar task ini).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Owner dev server (jalan lokal) | (tidak ada test; cek manual `curl → 200` backend+frontend) | Owner tidak bisa buka halaman lokal; backend 8000 tetap jalan, data tidak hilang |
| `frontend/shared` deps | (tidak ada test; `npm install` + dev server tanpa error resolusi) | Semua PWA yang import `@shared/ui` gagal render (layar putih/error overlay) |
