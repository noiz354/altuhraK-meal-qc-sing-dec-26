# 2026-12-04 — Dapur Unggah: struktur & satu aksi primer (PR-B)

Lanjutan PR-A (`2026-12-04-dapur-unggah-copy.md`). Menutup temuan **A1, A2, A3, A4, A7(font)**. Tidak menyentuh fetch, VLM, migrasi, atau endpoint.

## 1. Tujuan

Menetapkan satu aksi primer per layar, menghapus kontrol kuadran ganda, mengempiskan kartu foto yang tidak bisa diklik, dan menyatukan sinyal offline — tanpa menghilangkan fungsi apa pun.

## 2. Perubahan

| # | Temuan | File | Sebelum | Sesudah |
|---|---|---|---|---|
| 1 | **A1** 3 CTA primer | `App.tsx` (`Kirim bukti` tetap `btn primary`), `CameraCapture.tsx`, `HumanEstimateInput.tsx` | `Buka kamera`, `Simpan estimasi`, `Kirim bukti` semua `bg-primary` | hanya **`Kirim bukti`** yang terisi; `Buka kamera` & `Simpan estimasi` jadi outline (`border-primary text-primary` / `border-outline-variant`) |
| 2 | **A2** label radio pecah | `HumanEstimateInput.tsx` | `Sedikit (<20%)` · `Sedang (20–40%)` · `Banyak (>40%)`, `text-sm` | `Sedikit <20%` · `Sedang 20–40%` · `Banyak >40%`, `text-xs leading-tight whitespace-nowrap` → **1 baris**, rentang tetap terbaca |
| 3 | **A3** kartu 200 px kosong | `App.tsx` | `<button className="shot">` setinggi ±200 px berisi "Ambil foto ompreng" + hints, tidak jelas bisa diklik | tombol sekunder ringkas **"Pilih foto dari galeri"** (48 px); preview foto tampil di bawahnya |
| 4 | **A4** status offline 2× | `App.tsx` | `<ConnectivityBanner>` (atas) + `<OfflinePill>` (bawah) | banner dilepas dari dapur (import dihapus); **`OfflinePill`** satu-satunya sinyal (punya jumlah antrean) |
| 5 | Duplikasi kuadran | `App.tsx` | `QuarterStepper` **dan** `fieldset.quarters` (Q1–Q4 kedua) | `fieldset.quarters` dihapus → Q1–Q4 hanya di stepper |
| 6 | Legenda estimasi | `HumanEstimateInput.tsx` | `Menurut Anda, sisa Q4?` (3 baris di 390 px) | `Perkiraan sisa` (1 baris); kuadran sudah terlihat di stepper |
| 7 | Judul kartu kamera | `CameraCapture.tsx` | `Foto sisa Q4` (2 baris) + baris kontrol tidak bisa wrap | `Foto Q4` + header `flex-wrap` |
| 8 | **A7(font)** 5 ukuran | `index.css` | 12 / **13** / 14 / 16 / 24 px | `.chip`, `.tag`, `.lang-switch`, `th` 13 px → **12 px** → 4 langkah (12/14/16/24) |
| 9 | i18n | `lang.js` | 115 entri | 118 entri (`Perkiraan sisa`, `Pilih foto dari galeri`, `Ganti foto dari galeri`) |

## 3. Bukti

Diukur Playwright lokal (`channel: chrome`), viewport 390×844, server `vite --port 5180` dari repo ini.

| Metrik | PR-A | PR-B | Target PR-B |
|---|---|---|---|
| Kata di `<main>` | 91 | **72** | ≤100 ✅ |
| CTA primer | 3 | **1** (`Send evidence`) | 1 ✅ |
| "Q1–Q4" muncul | 8 | **4** (stepper saja) | 4 ✅ |
| Ukuran font | 5 (12/13/14/16/24) | **4** (12/14/16/24) | ≤4 ✅ |
| Label wrap >1 baris | 5 | **0** | 0 ✅ |
| Console error / pageerror | 0 | **0** | 0 ✅ |
| Primitif CSS baru (`style={{}}`, `<style>`) | 0 | **0** | 0 ✅ |

Catatan pengukuran: detektor "wrap" berbasis `Range.getClientRects()` sempat memberi **false positive** pada `Foto Q4` dan ketiga label radio karena elemen punya `min-height:48px` (tinggi > line-height walau satu baris). Verifikasi ulang: `white-space: nowrap`, `scrollWidth == clientWidth`, dan screenshot → **satu baris**. Angka 0 di tabel memakai pemeriksaan itu.

Screenshot: `/tmp/opencode/dapurB-390.png`, `/tmp/opencode/dapurB-1280.png`.

Isi layar setelah PR-B (EN):

```
Upload evidence · Delivery · Select one to fill triage. · Q1 Pagi … Q4 Malam
Photo Q4 · Ganti · Buka kamera · Camera not opened.
Perkiraan sisa · Sedikit <20% · Sedang 20–40% · Banyak >40%
Catatan opsional · Simpan estimasi · Pilih foto dari galeri
Record voice message · Note (optional) · E.g. salty side dish…
Temperature °C (optional) · No AI advice. Manual send still works.
Send evidence · A photo is not proof of nutrition, poisoning or fraud.
```

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | Kartu "Ambil foto ompreng" **tidak dihapus total**, tapi jadi tombol galeri 48 px | Menghapusnya berarti jalur unggah dari galeri hilang; `photo-file` juga dipakai "Retake"/"Foto ulang" (`App.tsx:45,74`, `LegacyVerdictCard`). Fungsi dipertahankan, ukuran yang dipangkas |
| D-2 | Banner offline **dilepas dari dapur**, pill dipertahankan | Pill memuat jumlah antrean (aksi nyata); banner generik tidak. Komponen banner tetap dipakai 6 app lain |
| D-3 | `fieldset.quarters` dihapus, bukan disembunyikan | Duplikat kontrol yang sama; stepper sudah menjadi satu-satunya pemilih kuadran |
| D-4 | Label estimasi memakai `text-xs` + `nowrap` (bukan menghapus persentase) | Informasi rentang penting untuk kalibrasi manusia; yang salah sebelumnya adalah pemenggalan angka |
| D-5 | 13 px → 12 px di `index.css` (bukan menambah token baru) | Skala 4 langkah terpenuhi tanpa menambah variabel desain |

## 5. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| OQ-1 | Layar terkunci ikut kehilangan banner offline (pill hanya ada di layar utama) | Saat terkunci + offline, tidak ada indikator; pengiriman tetap ditolak server |
| OQ-2 | Grup visual masih 5 kartu seragam (foto / estimasi / galeri / voice / catatan+suhu / kirim) | **PR-C** |
| OQ-3 | Mode ID: `Simpan estimasi`, `Catatan opsional`, `Record voice message` masih campur | **PR-C** |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan). `i18n.js` tidak diubah; hanya `lang.js` app dapur.
2. **Tidak diuji di perangkat fisik** — hanya viewport 390 & 1280 di Chromium desktop.
3. **Banner offline tidak terlihat** di screenshot (backend hidup) — pelepasan banner diverifikasi lewat kode + `offlineSignals=0`.
4. **Kartu "Record voice message"** tidak disentuh (bukan bagian A1–A4).
5. **`PageHeader.tsx` masih `text-[13px]`** (shared, tidak dipakai layar ini) — tidak diubah.

## 7. Next step

PR-C: grouping 3 blok (Foto → Detail opsional → Kirim), samakan bahasa (lengkapi DICT atau sembunyikan switch EN), dan cek duplikasi nav `Upload` (tab atas + nav bawah).

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| Unggah bukti (F01) | `App.tsx`, `CameraCapture.tsx` | §3 (1 CTA, 0 error) | Kru menekan aksi yang salah; foto tidak terkirim |
| Estimasi sisa manusia | `HumanEstimateInput.tsx` | §3 (label 1 baris) | Rentang persen terbaca salah ("20–" / "40%") |
| Galeri / foto ulang | `photo-file` + tombol galeri | §2 #3 | Jalur unggah dari galeri hilang bila tombol dihapus total |
| Indikator offline | `OfflinePill`, lepas `ConnectivityBanner` | §3 (`offlineSignals` 1 komponen) | Kru tidak tahu ada antrean tertunda |
| Semua app lain | `ConnectivityBanner` (tidak diubah isinya) | — | Tidak terpengaruh PR ini |
