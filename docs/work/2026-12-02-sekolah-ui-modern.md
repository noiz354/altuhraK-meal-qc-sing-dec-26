# 2026-12-02 — Sekolah: audit UI/UX + redesign modern

Branch: `feat/sekolah-ui-modern` (worktree). Scope: **hanya `frontend/sekolah`** +
satu file bersama (`frontend/shared/packages/networking/useBatchEvents.ts`).
Backend **tidak disentuh**.

## 1. Tujuan

Audit UI/UX aplikasi sekolah dengan agent skills + Chrome DevTools MCP, uji setiap
fitur satu per satu, lalu rombak tampilannya lebih modern. Artefak audit:
`sekolah-ui-ux-audit/` (4 dokumen + 30 tangkapan layar + 2 laporan Lighthouse).

## 2. Kondisi awal (terukur, bukan perkiraan)

| Metrik | Sebelum | Sesudah |
|---|---|---|
| Chrome sebelum konten | **194 px** (statusbar 56 + head 73 + nav 65) | **64 px** |
| Lighthouse a11y | 98 | **100** |
| Lighthouse best-practices | 96 | **100** |
| Lighthouse SEO | 82 | **91** |
| Error konsol | `ReferenceError: listSchools/getSchool`, 135× 401 | **0** |
| Request 4xx | `POST /v1/sse/tickets [401]` × 10+ | **0** |
| Field tanpa id/name | 12 | 0 |
| Target sentuh < 44 px | 4 jenis (EN/ID 40×32, `Daftar wajah` 95×24, checkbox 13×13) | 0 (kecuali checkbox 22×22 yang dibungkus label 48 px) |

Fitur: **20 PASS · 13 PARTIAL · 11 FAIL** dari 44 yang diuji (`02-MATRIKS-FITUR.md`).

## 3. Perubahan

### 3.1 P0 — tiga bug yang mematikan alur utama

| # | Perbaikan | File |
|---|---|---|
| P0-1 | Impor `listSchools`, `getSchool` (dulu `ReferenceError` → `<App>` unmount → layar putih) | `src/App.tsx:10` |
| P0-2 | Chip "✓ Tersinkron" membuka **sheet antrean**, bukan `setTab("antrean")` yang tidak ada | `src/App.tsx` (state `queueOpen`) |
| P0-3 | `useBatchEvents(batchId, API_KEY, …)` + berhenti retry pada 401/403 + callback via ref | `src/App.tsx`, `src/api.js` (export `API_KEY`), `shared/.../useBatchEvents.ts` |

### 3.2 Struktur & chrome

- `.statusbar` (jam + EN/ID) **dihapus**; header satu baris 64 px: judul layar +
  nama sekolah + chip status. EN/ID pindah ke **Tentang**.
- `<main>` landmark ditambahkan (Lighthouse `landmark-one-main`).
- Nav pindah ke **bawah** (fixed), 5 tab, ikon `lucide-react` 20 px + label
  (emoji `⌂ 📷 💰 🕘 ⋯` dihapus — render beda per merek HP, tanpa state aktif).
- `index.css`: `.phone` jadi flex column 100dvh; `.phone-body` scroll sendiri.

### 3.3 Satu context bar kiriman

Dulu `<select>` kiriman **disalin 4×** (Beranda, generik, Foto, Detail) dengan opsi
57 karakter yang terpotong. Sekarang satu komponen `.ctx` (id `batch-pick`) yang
muncul di tab yang butuh konteks (`NEEDS_BATCH`), opsi dipendekkan jadi
`#ID · tanggal · status`, dan baris meta `300 ompreng · chip status` di bawahnya.

### 3.4 Lainnya: 3 grup berikon

10 tombol abu-abu identik → 3 grup (`Harian` / `Siswa` / `Sekali / lain-lain`) ×
baris 56 px dengan ikon, label, dan satu baris keterangan. Detail kiriman ikut masuk
grup Siswa (sebelumnya hanya ada di daftar datar).

### 3.5 Bahasa & error

- `index.html`: `localStorage.mealqc.lang` di-set `id` saat pertama dibuka — dulu
  default EN membuat layar campur EN/ID.
- `corpus_unavailable` / `db_unavailable` → "Jawaban SOP belum tersedia. Minta dapur
  menambahkan dokumen SOP, lalu tanya lagi."
- Detail kiriman: dump JSON 500 karakter → `<dl class="kv">` 9 field, nilai kosong `—`.
- `Muat detail` gagal → "Gagal memuat detail kiriman. Coba lagi." (tanpa kode internal).
- Empty state katalog harga tidak lagi menyalahkan pencarian.

### 3.6 A11y

- `id`/`name` untuk 12 field (cari sekolah, kode siswa, kelas, alergi, Q1–Q4, harga,
  QR manual, kode siswa alert, sekolah alert, kategori pantangan, pertanyaan SOP).
- Checkbox 22×22 dibungkus `.check` 48 px; `.lang-switch` 44×40; `Daftar wajah`
  dapat kelas `.chip.tap` (min 44 px).
- `Verifikasi`: checkbox dibungkus `<fieldset>` + `<legend>`.
- `meta description` ditambahkan.

### 3.7 Perbaikan kecil lain

- `unlockSchool()` me-reset `lockedSchoolName` (dulu header tetap `SDN 05` setelah
  "Ganti sekolah").
- Gelembung Tanya SOP pakai token (`--card`/`--primary`), bukan `#f1f5f9` +
  `color: inherit` yang menghasilkan teks putih di atas putih.
- Kartu "Belum ada pembanding" tidak lagi campur bahasa dalam satu kalimat.
- State awal `tab` = `"beranda"` (dulu `"sekolah"`, tab yang tidak ada).

## 4. Perintah + hasil eksak

```bash
# typecheck
cd frontend/sekolah && npx tsc --noEmit
# exit=0 (tanpa output)

# build
cd frontend/sekolah && npx vite build
# ✓ built in 2.99s · PWA precache 15 entries (659.76 KiB)

# backend audit (DB terpisah)
psql ... -c "CREATE DATABASE mealqc_sekolah_audit"          # CREATE DATABASE
pg_dump ... --schema-only | psql ...                        # 61 tabel
env DATABASE_URL=...mealqc_sekolah_audit .venv/bin/python scripts/seed_demo.py
# seed ok: 28 batch, 4 sekolah, 4 sinyal

# backend
ENV=LOCAL DATABASE_URL=...mealqc_sekolah_audit uvicorn ... --port 8020
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8020/v1/health   # 200

# frontend
VITE_API_TARGET=http://127.0.0.1:8020 npx vite --port 5180
curl -s -H 'X-Api-Key: dev-admin-token' http://127.0.0.1:5180/v1/batches | python3 -c ...
# 29
```

Chrome DevTools MCP (412×915×2, mobile, touch):

| Aksi | Hasil |
|---|---|
| buka Beranda (sekolah terkunci) | `h1 "Beranda"`, `head 64 px`, `bodyTop 64`, 0 error konsol |
| pilih kiriman `MBG-AUDIT-DIKIRIM` | `POST /v1/sse/tickets [200]` **1×**, `GET /events [200]` |
| Terima 298/300 | `Diterima 298 ompreng. Kekurangan 2 dilaporkan ke owner.` |
| Hitung sisa 90/75/40/20 | sheet `Simpan hitungan sisa?` Q1 90% … → `Sisa tersimpan. Status: Dihitung, siap dijemput` |
| Foto QC | `QC photo sent as delivery evidence.` |
| Tolak kiriman | `Kiriman ditandai tidak diterima. Dapur akan mengantar ulang.` |
| Detail kiriman | 9 baris `dt/dd`, **tidak ada `{`** di DOM |
| Tanya SOP | `Jawaban SOP belum tersedia. Minta dapur menambahkan dokumen SOP, lalu tanya lagi.` |
| Cari sekolah `SDN` | 3 opsi muncul, tanpa `ReferenceError` |
| Lighthouse mobile | a11y **100** · best-practices **100** · SEO **91** · agentic 50 |

## 5. Yang dilewati / tidak diverifikasi

| # | Hal | Alasan |
|---|---|---|
| S1 | Antrean offline nyata (matikan jaringan) | Memutus Vite HMR sekaligus; hanya sheet antrean + status yang diuji |
| S2 | Kamera / `getUserMedia` | Chrome headless mematikan target DevTools saat izin kamera |
| S3 | Perekam suara + STT | Butuh mikrofon; modul lazy berhasil dimuat saja |
| S4 | BarcodeDetector QR | Tidak ada gambar QR asli; hanya jalur input manual |
| S5 | Verdict harga `wajar` / `di_atas_batas` | Butuh ≥3 nota; DB audit hanya `tidak_ada_acuan` |
| S6 | Enroll wajah | Butuh consent + endpoint face |
| S7 | Routing URL per layar | Butuh router baru; mengubah cara PWA di-deploy. Dicatat sebagai `OPEN-QUESTION (S1)` |
| S8 | `robots.txt` (24 error) & `llms.txt` / `ard-schema` | SEO/agentic untuk PWA internal berpagar tautan; bukan jalur demo |
| S9 | Migrasi shadcn penuh | Worktree `feat/sekolah-migrate-shacdn` sudah setengah jalan; menggabungkan = dua redesign sekaligus |

## 6. File yang disentuh

```
frontend/sekolah/index.html                                meta description + default bahasa id
frontend/sekolah/src/App.tsx                               chrome, nav, context bar, Lainnya 3 grup,
                                                           error humanis, detail tabel, a11y id/name
frontend/sekolah/src/api.js                                export API_KEY
frontend/sekolah/src/index.css                             .phone flex, .app-head 64, .bottomnav bawah,
                                                           .ctx/.summary/.task-grid/.groups/.chat/.kv
frontend/shared/packages/networking/useBatchEvents.ts      stop retry 401/403, callback via ref
sekolah-ui-ux-audit/**                                     artefak audit (4 md + bukti + lighthouse)
```

Backend: **0 file**.

## 7. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| S1 | Apakah tab perlu URL sendiri (`?tab=`) agar Back browser bekerja? | Tanpa ini, Back keluar aplikasi dari layar mana pun. Butuh router (~1 file + `main.tsx`). |
| S2 | Apakah EN masih dibutuhkan untuk guru? | Saat ini default ID, EN hanya di Tentang. Bila ada staf pendamping berbahasa Inggris, EN perlu jalur lebih terlihat. |
| S3 | Ambang `config_MIN_SAMPEL = 3` nota untuk verdict harga | Belum ada data nyata; verdict `wajar` belum pernah terlihat di UI. |

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Cari & kunci sekolah | uji manual: ketik `SDN` → 3 opsi → klik → `localStorage.mealqc.sekolah.locked=SCH-05` | Guru tidak bisa memakai aplikasi sama sekali (dulu layar putih) |
| Terima kiriman | uji manual 298/300 → pesan + status `diterima` | Sekolah tidak bisa mengonfirmasi ompreng; kekurangan tidak dilaporkan |
| Hitung sisa Q1–Q4 | uji manual 90/75/40/20 → sheet → `Dihitung, siap dijemput` | Sopir tidak bisa menjemput; data sisa hilang |
| Foto QC | uji manual unggah file → `QC photo sent as delivery evidence.` | Tidak ada bukti porsi untuk dapur |
| Tolak kiriman | uji manual → `Kiriman ditandai tidak diterima` | Kiriman rusak tetap dianggap diterima |
| Antrean offline | uji tampilan sheet + `disabled` saat kosong | Data hilang saat sinyal buruk (jalur tulis tidak diubah) |
| Detail kiriman | uji DOM: 9 `dt/dd`, tanpa `{` | Guru melihat dump JSON mentah |
| Tanya SOP | uji pesan `corpus_unavailable` → teks manusiawi | Guru melihat kode internal dan gelembung tak terbaca |
| Navigasi 5 tab | uji `h1` berganti + `.btn.on` pindah | Guru tersesat; Lainnya 10 tombol datar kembali |
| Status realtime | uji network: 1× `tickets [200]` | 135× 401 per sesi; badge "Sopir sudah tiba" mati |
