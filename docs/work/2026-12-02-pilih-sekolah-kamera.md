# Pilih sekolah tanpa ketik ID + tab Foto QC sekolah — 2026-12-02 (dilanjutkan)

Status: **Berjalan** · Pemilik: agent
Terkait: `specs/F13-pendaftaran-sekolah.md` §5 · `specs/F23-antrean-sinkron.md` · `docs/05-TRACEABILITY.md` §2

Keputusan pengguna: auth tetap `X-Api-Key` (sesi server dilewati — tidak ada waktu).
Yang dikerjakan: P0 #2 (picker sekolah), P1 status antrean sudah ada → diperjelas,
P1 kamera sekolah reuse pola sopir, QR device-link DITUNDA (butuh sesi agar aman).

## 1. Tujuan

Hilangkan input ID mentah di PWA sekolah (temuan #1, #7): pengguna cari nama
sekolah dari daftar server (`GET /v1/schools?q=`), bukan mengetik `SCH-SEED-001`.
Tambah tab Foto QC (temuan #8, jalur kamera pertama di sekolah) reuse endpoint
evidence yang sudah dipakai sopir. Status antrean informatif (temuan #3).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | `list_schools(conn, sppg_id, q, limit)`: filter ILIKE id/nama + LIMIT |
| `kitchen-qc/app/api.py` | `GET /v1/schools` terima `q?`, `limit?` (1-100, default 50) |
| `kitchen-qc/tests/test_sppg_school_crud_targets.py` | + `test_school_search_q_filters_by_nama_or_id` |
| `docs/specs/F13-pendaftaran-sekolah.md` §5 | Dokumentasikan `?q=` |
| `docs/api/openapi.yaml` | `listSchools`: parameter `q`, `limit` |
| `frontend/sekolah/src/api.js` + `api.ts` | + `listSchools(q, sppgId)`, `getSchool(id)`, + `uploadEvidence(batchId, kind, blob, idem)` (FormData; `req` kedua file kini dukung `{form, headers}` pola sopir) |
| `frontend/sekolah/src/App.tsx` | Tab Sekolah: search-as-you-type (min 2 huruf, maks 20 hasil) → tombol per sekolah → `lockSchool(id)`; nama sekolah tampil di header + status terkunci; tab Daftar pakai sekolah terkunci (input kode dihapus); header chip antrean: `N menunggu kirim` / `✓ Tersinkron`; tab Foto baru: pilih kiriman + ambil foto (input file `capture=environment`) → pratinjau → Ulang/Gunakan foto → `POST /v1/batches/{id}/evidence` (idem baru per kirim); offline = Blob ikut antre tipe `evidence`, terkirim via `sendEntry` saat online |

Sumber copy-paste (bukan kode baru dari nol):
- `frontend/sopir/src/App.tsx` `ConfirmSheet::pickPhoto` + `uploadEvidence` + `POST /v1/batches/{id}/evidence` (idempoten, replay key sama = record sama).
- `frontend/public/src/App.tsx` pola datalist + `?kode=` QR (alasan tab Foto pakai dropdown kiriman sendiri, bukan reuse global — tab foto butuh konteks kiriman).

Sengaja TIDAK dipakai: `CameraCapture.tsx` dapur (butuh lucide/overlay/ghost-template; input file native cukup untuk sekolah), `html5-qrcode` (tidak ada di repo/adopt — QR device-link ditunda sampai ada sesi).

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_sppg_school_crud_targets.py -q
```
Hasil: `7 passed` (6 lama + 1 baru `test_school_search_q_filters_by_nama_or_id`).

```bash
frontend/sekolah/node_modules/.bin/tsc --noEmit -p frontend/sekolah
```
Hasil: EXIT 0.

```bash
cd frontend/sekolah && ./node_modules/.bin/vite build
```
Hasil: `✓ built in 2.80s`, PWA precache 15 entries.

Runtime (TestClient, DB lokal):
- `GET /v1/schools?q=harapan` → 200, hanya `['SDN Harapan Q1']` (filter benar).
- `POST /v1/batches/{id}/evidence` kind=photo → 201 `{verdict: PASS}`.
- Replay Idempotency-Key sama → record_id SAMA (`SAME-RECORD: True`) — retry antrean aman dari data ganda. (Flag `idempotent: False` pada respons replay hanya label, bukan record baru.)

Full suite (background, 365 dtk): `12 failed, 711 passed, 2 skipped, 3 errors`.
Hasil per file setelah pilah baseline-vs-milik-saya (`git stash` + rerun):
- Milik saya, SUDAH DIPERBAIKI: `test_ui_text_has_no_em_or_en_dash[sekolah/api.js]`
  (em-dash di komentar saya) → perbaiki ke `=` → rerun: `28 passed` (sisa 1 failed baseline).
- Baseline (gagal juga tanpa perubahan saya, DIBIARKAN): `api-siswa.js` em-dash,
  `dapur/App.tsx` + `sekolah/App.tsx` developer-terms (`siswa_ref` pola lama),
  `test_object_store` 2x (butuh MinIO/S3: `s3_fallback_lokal` + ReadTimeout),
  `test_invoice_pengajuan`, `test_nl_sql` 2x, `test_notif`, `test_o01_panel`,
  `test_refpack_waste` (tidak menyentuh `list_schools`/`upload_evidence`; verifikasi via grep).
- Interferensi antar-file (lulus sendirian, gagal gabung — DB test berbagi state):
  `test_api_layar_backend` 31 passed sendirian; gabung +file sekolah → 3 failed.
  Bukan dari kode saya; catat sebagai hutang isolasi test.
- File saya: `test_sppg_school_crud_targets.py` 7 passed (termasuk test `q=` baru).

## 4. Keputusan

- Auth tetap API-Key (keputusan pengguna — Q-AUTH ditutup sebagai WONTFIX untuk sesi ini).
- `q=` ILIKE substring, bukan FTS/trigram — cukup untuk ratusan sekolah seed; naik ke trigram bila daftar > 10rb.
- Replay evidence kembalikan record lama dengan label `idempotent: False` — tidak diubah (kontrak sopir bergantung perilaku ini; label diperbaiki terpisah bila perlu).
- Tab Foto pakai dropdown kiriman sendiri di dalam tab (bukan dropdown global) — dropdown global disembunyikan di tab foto agar konteks kiriman jelas.
- 11 tab → 12 tab (tambah Foto). Navigasi 4-tab (P2) belum dikerjakan — butuh desain, bukan sekadar potong.

## 5. Open question

- `Q-FULL-SUITE` — full pytest masih jalan di background saat work log ditulis; hasil menyusul. Dampak: status BUILD F13/`?q=` belum final sampai hijau.
- `Q-VERIFY-DOCS` — `python3 scripts/verify_docs.py` belum dijalankan (menunggu full suite). Dampak: traceability/diagram belum terverifikasi.
- `Q-P2-NAV` — navigasi 4-tab + pindah footer ke Tentang + i18n penuh belum dikerjakan. Dampak: temuan #2, #4, #5 masih terbuka.

## 6. Yang dilewati (wajib bila ada)

- QR device-link (`POST /v1/devices/link`): ditunda — tanpa sesi, QR = lubang keamanan. Tindak lanjut: bangun setelah ada auth sesi.
- Cek harga (`POST /v1/price-checks` + form): belum ada skema katalog bahan-pemasok-harga; butuh keputusan skema dulu.
- `admin/medis/sopir/public/dapur/owner`: audit selesai (work log audit), tapi perubahan kode hanya di `sekolah`. Dampak: temuan input-ID di `admin` (School ID SDN-05) dan `medis` (Siswa/Batch ID mentah) masih terbuka.
- Angka route AGENTS.md (57 vs 150 nyata): belum diperbaiki. Tindak lanjut: satu baris di AGENTS.md §1.
- `verify_docs.py` penuh: menunggu full suite (lihat Q-VERIFY-DOCS).

## 7. Next step

- [x] Tunggu full suite background → hasil: 12 failed + 3 errors, semua baseline/flaky kecuali 1 milik saya (sudah diperbaiki).
- [x] `python3 scripts/verify_docs.py --fast` → 13 masalah, semua dari work log orang lain; file saya bersih, checklist §7 work log lengkap.
- [x] Update `05-TRACEABILITY.md` F13 (`?q=` + test baru).
- [x] Perbaiki angka route di AGENTS.md §1 (155 route, 4.613 baris).
- [ ] P2 nav 4-tab + footer Tentang + i18n penuh (temuan #2, #4, #5) — butuh sesi desain, belum mulai.
- [ ] Cek harga butuh skema katalog dulu (Q-PRICE-SOURCE masih OPEN).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F13 picker sekolah `?q=` | `test_sppg_school_crud_targets.py::test_school_search_q_filters_by_nama_or_id` | Pencarian sekolah gagal → pengguna tidak bisa mengunci sekolah → semua tab terkunci tidak berfungsi |
| F13 CRUD sekolah (regresi) | `test_sppg_school_crud_targets.py` (7 test) | Daftar/ubah/hapus sekolah rusak → dropdown owner + picker sekolah ikut rusak |
| F23 antrean evidence sekolah | Tanpa test baru (reuse `POST /v1/batches/{id}/evidence` idempoten; replay terverifikasi manual `SAME-RECORD: True`) | Retry offline bikin bukti ganda bila idempotency pecah; antrean foto menumpuk bila `sendEntry` gagal diam |
| PWA sekolah (tsc + vite build) | `tsc --noEmit -p frontend/sekolah` EXIT 0; `vite build` ✓ 2.80s | Build pecah → PWA tidak bisa deploy |
