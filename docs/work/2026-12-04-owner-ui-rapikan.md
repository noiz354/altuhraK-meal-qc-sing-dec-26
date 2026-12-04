# Rapikan UI/UX web Owner + backend prototipe untuk dev — 2026-12-04

Status: **Selesai (menunggu review PR)** · Pemilik: Claude (sesi frontend-tidy)
Terkait: `frontend/owner/` · `docs/04-UX-SPEC.md` · `docs/design-system/00-MASTER.md`
Basis: branch lokal `feat/frontend-tidy` = `origin/feat/at01-f05-menu-plans` @ `b1180e1` (terbaru 2026-12-04).

## 1. Tujuan

Merapikan tampilan web Owner tanpa backend lokal (keputusan user: "tanpa backend, fokus ke tampilan
dulu"), dan menyiapkan dev server agar bisa memakai backend prototipe Cloud Run supaya data lokal
sama dengan prototipe yang sudah di-deploy (satu data).

**Lanjutan 2026-12-04 (Kelola):** permintaan user: halaman Kelola terlalu panjang, berantakan, flow tidak jelas,
banyak JSON/kode teknis, QR HP sekolah tidak berfungsi, bayar supplier tanpa pratinjau, prediksi sisa/rute/jadwal
kurang. Klarifikasi user: "dibuat per card" = kartu di dalam halaman Kelola yang diklik, **bukan** tab baru di navbar.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `frontend/owner/src/api.ts` | `useBatchList()` mengembalikan `reload()` (nonce) untuk tombol Coba lagi |
| `frontend/owner/src/App.tsx` | `LoadErrorCard` + `loadErrorText()`: error server tampil sebagai kartu (judul awam + Coba lagi + kode), tidak lagi skeleton tanpa akhir (dulu `loading={loading \|\| !!error}`); dipakai di Keputusan dan Pengaturan |
| `frontend/owner/src/App.tsx` | (versi awal, diganti baris berikut) Kelola dipecah ke 4 sub-tab (`KELOLA_GROUPS`: Dapur & menu, Kiriman, Supplier & bahan, Sistem); `SupplierPanel` pindah ke grup Supplier; judul bergaya developer diganti ("Prediksi sisa (alias: waste/prediction)" → "Prediksi sisa kiriman ini", "Panel O01" → "Kartu bukti sisa Q1-Q4", "Purge live" → "Hapus frame live", "Eval supplier" → "Penilaian supplier", "Agregasi waste" → "Rekap sisa semua sekolah") |
| `frontend/owner/src/App.tsx` | **Kelola = kumpulan kartu** (`KELOLA_CARDS`, 9 kartu dalam 4 kelompok: Uang, Kiriman ke sekolah, Dapur & bahan, Lainnya). Klik kartu membuka satu alur; tombol "Semua menu kelola" kembali ke kartu. Stepper Nota dirapikan: nama dapur (bukan ID), Rupiah, bagian nota dipecah jadi 3 segmen (Rekap nota / Daftar nota / Pengajuan ke pemerintah). Dihapus: 30+ handler/state lama yang menampilkan `JSON.stringify`, `SupplierPanel` lama (input "ID nota" mentah), form lokasi yang mengirim `kind=sekolah/supplier` (selalu ditolak backend). |
| `frontend/owner/src/kelola/ui.tsx` (baru) | blok bersama: `errText()` (kode error -> kalimat awam), `StepCard`, `LoadState` (memuat/kosong/gagal + Coba lagi), `Stat`, format Rupiah/tanggal, `useMaster()` (cache SPPG + sekolah), `SppgPicker`/`SchoolPicker` |
| `frontend/owner/src/kelola/KirimanTab.tsx` (baru) | Buat kiriman (pilih dapur, sekolah, tanggal, porsi) + **QR gambar** untuk HP sekolah (`qrcode`, lazy `import()`), hitung mundur 15 menit, langkah pakai, salin kode, cetak; tabel kiriman terbaru |
| `frontend/owner/src/kelola/BayarSupplierTab.tsx` (baru) | Pilih supplier (jumlah + total belum lunas) -> pratinjau nota (centang, status cek) -> ringkasan total + metode -> dialog "Lunasi N nota" -> catat lunas. Nota tanpa supplier diberi peringatan + tombol ke Daftar nota |
| `frontend/owner/src/kelola/PrediksiTab.tsx` (baru) | Pilih kiriman -> perkiraan sisa (p50, rentang p10 sampai p90 sebagai bar, tingkat, keyakinan), alasan bila model belum ada |
| `frontend/owner/src/kelola/RuteTab.tsx` (baru) | Sekolah yang dilayani (centang, bukan ketik ID dipisah koma) + susun urutan (tanggal, antar/jemput, kendaraan, muatan) -> daftar per kendaraan/trip, jam tiba vs batas, sekolah tidak terlayani + alasannya |
| `frontend/owner/src/kelola/JadwalTab.tsx` (baru) | Kalender 2 minggu per dapur (dulu hanya form simpan tanpa bisa melihat jadwal); klik hari -> isi menu + porsi (saran = jumlah kuota sekolah) |
| `frontend/owner/src/kelola/StokTab.tsx` (baru) | Kartu stok (aman/menipis/habis) dengan nama bahan dari katalog; catat pemakaian / atur kebutuhan / ambil dari menu 2 minggu |
| `frontend/owner/src/kelola/SupplierTab.tsx` (baru) | Daftar + tambah supplier (kode otomatis `SUP-NAMA`), susut bahan dengan pratinjau angka, penilaian Sesuai / Perlu dicek / Tidak layak |
| `frontend/owner/src/kelola/SistemTab.tsx` (baru) | Insiden suhu (tabel), lokasi dapur/sekolah (`school`/`sppg` sesuai backend, tombol "Pakai lokasi saya"), rekap sisa per sekolah, kartu bukti Q1-Q4, hapus frame live via dialog |
| `frontend/owner/src/api.ts` | wrapper baru: `listSchedules`, `listBahanCatalog`, `listLocations`, `listBatches` + tipe `RoutePlan`, `IncidentRow`, `ScheduleRow` |
| `frontend/owner/package.json` | `qrcode` ^1.5.4 (MIT) + `@types/qrcode` (dev) untuk gambar QR, dimuat lazy |
| `kitchen-qc/app/store.py` | `list_invoices` menambah `supplier_lunas` (ada baris di `supplier_payments`) agar tab Bayar tahu nota yang sudah lunas ke supplier |
| `kitchen-qc/tests/test_supplier_trace.py` | test `test_sup1_daftar_nota_tandai_supplier_lunas` |
| `kitchen-qc/tests/test_owner_kelola_hub.py` (baru) | 7 test kontrak Kelola kartu |
| `frontend/owner/src/demo/mockApi.ts` (baru) | **Mode demo**: semua `/v1/*` dijawab data simulasi di browser (dapur, sekolah, kiriman, nota, supplier, jadwal, rute, stok, insiden, sisa, prediksi, menu). Tulis (buat kiriman, bayar supplier, jadwal) mengubah state di memori. Label tetap "Mode demo · data simulasi, bukan data nyata" (P4) |
| `frontend/owner/src/main.tsx` | `import()` dinamis `demo/mockApi.ts` hanya bila `MODE=demo`; build biasa tidak membawa modul mock |
| `frontend/owner/package.json` | skrip `dev:demo`, `build:demo` (keluaran `dist-demo/`), `preview:demo` (port 4180) |
| `frontend/linktree/` (baru) | Halaman linktree (sebelumnya hanya ada di Cloud Run, sumbernya tidak di repo): logo + "Team altuhraK", judul `Meal QC · Linktree` (titik tengah, bukan "—"), pilih bahasa ID/EN (disimpan di `localStorage`), footer sama dengan aplikasi (Team altuhraK, Google Cloud AI Builder Cup 2026, Indonesia) tanpa baris "Region asia-southeast2 · Proyek …". Ikon jadi SVG inline (dulu `unpkg.com/lucide@latest`, skrip pihak ketiga tanpa versi). Typo "pantau menus" diperbaiki |
| `.gitignore` | `dist-demo/` |
| `frontend/owner/src/CctvPage.tsx` | Daftar kamera dimuat otomatis saat halaman dibuka + state memuat/kosong/gagal yang jujur (dulu wajib tekan "Muat kamera") |
| `frontend/owner/src/Topbar.tsx` | Kelas `owner-nav/owner-clock/owner-lang` untuk responsif; tooltip jam mengikuti zona perangkat (dulu selalu "WIB" padahal badge WITA) |
| `frontend/owner/src/index.css` | Gaya `kl-*` (kartu hub, kartu langkah, segmen, QR + cetak, kalender, rute, stat) desktop + HP; `.owner-topbar { overflow-x: clip }` ≤768px (tooltip nav melebarkan halaman HP ke 503px). Footer menempel di dasar (`#root` flex kolom); gaya kartu error; header HP 2 baris (nav geser horizontal, jam disembunyikan ≤768px); gaya sub-tab Kelola |
| `frontend/owner/vite.config.js` | `loadEnv` + proxy `/v1` dengan `changeOrigin` sehingga `VITE_API_TARGET` di `.env.local` bisa menunjuk Cloud Run |
| `.gitignore` | `.env.local`, `.env.*.local` (sebelumnya tidak ter-ignore) |
| `frontend/shared/package-lock.json` | hasil `npm install` (lock belum memuat `class-variance-authority` yang sudah ada di package.json → dev server gagal impor) |

## 3. Bukti

```bash
git fetch --all --prune && git merge --ff-only origin/feat/at01-f05-menu-plans   # -> b1180e1
curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/v1/health              # 200 (proxy ke prototipe)
curl -s http://localhost:5173/v1/batches -H "X-Api-Key: dev-admin-token"           # {"detail":"invalid_api_key"}
cd frontend/owner && npx tsc --noEmit -p tsconfig.json | grep -c "error TS"          # 3 sebelum & 3 sesudah (semua di shared/, bukan owner/src)
PYTHONUTF8=1 .venv/Scripts/python.exe -m pytest -q --noconftest -p no:cacheprovider \
  kitchen-qc/tests/test_controlroom_fe.py kitchen-qc/tests/test_live_fe_react.py kitchen-qc/tests/test_nl_ui.py \
  kitchen-qc/tests/test_owner_kelola_stepper.py kitchen-qc/tests/test_owner_waste_decision_fe.py \
  kitchen-qc/tests/test_ui_i18n_contracts.py kitchen-qc/tests/test_prototype_contracts.py \
  kitchen-qc/tests/test_shared_time_timeline_badges.py
```
Hasil: **106 passed, 8 failed — sama persis sebelum dan sesudah perubahan** (8 kegagalan sudah ada
di `b1180e1`: `test_owner_detail_panel_contract`, dash di `owner/src/lang.js`, dan 6 di sekolah/dapur).

Browser (Vite 5173, 1440×900 dan 375×812):
- Keputusan: kartu "Akses ke server ditolak" + tombol Coba lagi; klik memicu `GET /v1/batches` ulang.
- Footer di dasar layar pada halaman pendek.
- Kelola: tinggi halaman 4.418px → per sub-tab 900 / 1.157 / 2.552 / 986 px.
- HP 375px: header 2 baris (sebelumnya 4 baris ~220px), tidak ada overflow horizontal di screenshot.

Lanjutan Kelola (2026-12-04):
```bash
cd frontend/owner && npx tsc --noEmit -p tsconfig.json     # 3 error, semua di shared/ (sama dengan baseline)
PYTHONUTF8=1 .venv/Scripts/python.exe -m pytest -q --noconftest -p no:cacheprovider <8 file kontrak di atas>
# -> 106 passed, 8 failed (8 yang sama, sudah ada sebelumnya)
PYTHONUTF8=1 .venv/Scripts/python.exe -m pytest -vv --noconftest -p no:cacheprovider \
  kitchen-qc/tests/test_owner_kelola_hub.py kitchen-qc/tests/test_owner_kelola_stepper.py   # 17 passed
python scripts/verify_docs.py --fast | grep owner   # file kelola/* tidak ditandai primitif (marker PRIMITIVE-ALLOW di bar rentang)
```
Browser (Vite 5173, data contoh di-mock lewat `fetch` di konsol karena prototipe menolak tanpa key):
- Hub Kelola: 9 kartu, 4 kelompok; klik kartu -> satu alur; "Semua menu kelola" kembali.
- Kiriman & QR: pilih SDN Cibubur 05 -> Buat QR -> gambar QR + "Berlaku 15 menit lagi" + langkah pakai + Salin kode/Cetak.
- Bayar supplier: UD Tani Makmur "2 nota belum lunas · Rp 4.965.000" -> pratinjau 2 nota -> Tinjau pembayaran -> dialog "Lunasi 1 nota ke UD Tani Makmur?" total Rp 3.125.000 (ditutup Batal, tidak membayar).
- Jadwal: kalender 14 hari, hari terisi menampilkan menu + porsi, Sabtu/Minggu "Libur".
- Sistem: insiden "Kulkas daging 2 · 9.4°C batas 5°C · Belum direspons"; form lokasi Sekolah/Dapur.
- Tanpa key (401): ke-9 kartu menampilkan "Kunci akses aplikasi ditolak server. Hubungi admin. Coba lagi"; tidak ada layar putih.
- Mode demo: `npm run build:demo` -> `dist-demo/` (exit 0); `npm run preview:demo` -> http://localhost:4180 tanpa backend/key.
- Linktree (http.server 4190): judul `Meal QC · Linktree`, logo termuat, tombol EN mengganti `lang=en` + semua teks termasuk footer; footer tanpa Region/Proyek.
- HP 375px: `scrollWidth` 503 -> 375 setelah `overflow-x: clip` di header (hub, Jadwal, Keputusan).

## 4. Keputusan

- Kelola memakai pola **kartu -> alur** (bukan tab navbar) sesuai klarifikasi user; tiap kartu satu komponen di `owner/src/kelola/` yang memuat datanya sendiri, sehingga App.tsx turun 1.940 -> ~1.600 baris.
- QR digambar di klien dengan `qrcode` (MIT) lewat `import()` dinamis; isi QR = `VITE_SEKOLAH_URL/?kode=...` bila di-set, kalau tidak kode mentah (aplikasi Sekolah menerima keduanya).
- Pelunasan supplier tetap 1 panggilan `POST /v1/invoices/{id}/bayar-supplier` per nota (tanpa endpoint batch baru); hasil per nota dilaporkan.
- Mode demo = mock `fetch` di klien (bukan backend palsu kedua), aktif hanya lewat `--mode demo`; tidak ada secret/API key prototipe yang diambil.
- Linktree belum di-deploy ulang ke Cloud Run (aksi ke luar, menunggu persetujuan user).
- `--noconftest` dipakai karena `conftest.py` autouse membuka koneksi DB (5434 mati); test yang dijalankan hanya kontrak file.
- API key prototipe **tidak** diambil dari bundle JS deploy; user mengisi `VITE_API_KEY` sendiri di `frontend/owner/.env.local` (P2: secret hanya dari env).
- Default bahasa EN di `i18n.js` tidak diubah (file bersama, dikunci `test_pwa_shared_modules_in_sync`).

## 5. Open question

- `OQ-UI-1` — Bahasa default owner: EN (sekarang) atau ID? Banyak teks Kelola belum ada di kamus EN sehingga layar EN campur ID. Dampak: kesan berantakan saat demo. Pemutus: owner/tim.
- `OQ-UI-3` — Data ongkir/harga antar supplier dan tanggal kedaluwarsa bahan belum ada di backend, jadi tab Bayar/Stok tidak bisa menampilkannya. Dampak: owner belum bisa menilai biaya antar dan bahan usang. Pemutus: tim backend.
- `OQ-UI-4` — Model prediksi sisa di prototipe mungkin belum terdaftar (respons `prediksi: null`); UI menampilkan alasannya. Dampak: kartu Sisa & prediksi bisa kosong saat demo.
- `OQ-UI-2` — Halaman Keputusan masih menumpuk ±12 kartu (termasuk "Panel evidence O01", "Tren sisa 7 hari (tabel)" ganda dengan grafik). Perlu data nyata untuk menilai urutan; menunggu `VITE_API_KEY`.

## 6. Yang dilewati

- Halaman Keputusan dengan data belum dilihat (backend prototipe menolak `dev-admin-token`; menunggu key dari user).
- `test_cctv_discover.py`, `test_o01_panel.py`, `test_owner_lihat_siaran.py` tidak dijalankan (butuh import `app`/DB).
- Pytest penuh + `verify_docs.py` penuh belum dijalankan (DB 5434 mati).
- Tombol bahasa di HP sekarang berada di ujung baris nav yang digeser (bisa kurang terlihat).
- Aplikasi lain (dapur, sekolah, admin, sopir, medis, public) belum disentuh.
- Kelola belum dilihat dengan data asli prototipe (butuh `VITE_API_KEY`); verifikasi memakai data contoh mock di konsol.
- Hasil "Susun urutan" rute dan pembayaran sungguhan (klik Catat lunas) tidak diklik di browser; bentuk data dicek lewat tipe TS.
- Linktree baru belum di-deploy; layanan `mealqc-linktree` di Cloud Run masih versi lama.
- Mode demo hanya untuk aplikasi owner; dapur/sekolah/sopir/dll. belum punya mode demo.
- `test_supplier_trace.py::test_sup1_daftar_nota_tandai_supplier_lunas` belum dijalankan (butuh PostgreSQL; 5434 mati).
- Teks Kelola baru belum ada di kamus EN (`lang.js`), mode EN akan campur ID (lihat OQ-UI-1).

## 7. Dampak

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Kelola kumpulan kartu | `kitchen-qc/tests/test_owner_kelola_hub.py::test_kelola_is_card_hub_not_navbar_tabs` | owner kembali ke 1 halaman panjang / tidak bisa membuka alur |
| Tanpa JSON mentah di layar | `kitchen-qc/tests/test_owner_kelola_hub.py::test_no_raw_json_on_screen` | owner melihat kode/JSON, bukan informasi |
| QR HP sekolah | `kitchen-qc/tests/test_owner_kelola_hub.py::test_qr_sekolah_renders_image_lazily` | HP sekolah tidak bisa ditautkan tanpa ketik kode |
| Bayar supplier dengan pratinjau | `kitchen-qc/tests/test_owner_kelola_hub.py::test_bayar_supplier_preview_before_pay` | pelunasan tanpa cek total, salah bayar |
| Lokasi dapur/sekolah | `kitchen-qc/tests/test_owner_kelola_hub.py::test_lokasi_kind_matches_backend` | lokasi selalu ditolak, rute tidak bisa disusun |
| Jadwal + rute terbaca | `kitchen-qc/tests/test_owner_kelola_hub.py::test_jadwal_and_rute_readable` | owner tidak melihat jadwal/urutan antar |
| Error kalimat awam | `kitchen-qc/tests/test_owner_kelola_hub.py::test_errors_are_plain_sentences` | owner melihat kode error teknis |
| Status lunas supplier di daftar nota | `kitchen-qc/tests/test_supplier_trace.py::test_sup1_daftar_nota_tandai_supplier_lunas` (dilewati, §6) | nota yang sudah lunas tampil lagi sebagai tagihan |
| Stepper Kelola (kartu Nota & pengajuan) | `kitchen-qc/tests/test_owner_kelola_stepper.py::test_kelola_stepper_has_three_steps` | owner tidak bisa membuat SPPG/menu/nota |
| Kamera dapur (auto-muat) | `kitchen-qc/tests/test_cctv_discover.py::test_owner_join_tanpa_ketik_id` (dilewati, lihat §6) | owner tidak melihat daftar kamera |
| Footer/jam bersama | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_pwa_clock_and_footer_used` | identitas tim/lomba hilang |
| Kartu error + Coba lagi | belum ada test (verifikasi browser §3) | owner melihat layar kosong tanpa penjelasan |

## 8. Next step

- [ ] User mengisi `VITE_API_KEY` di `frontend/owner/.env.local` → tinjau Keputusan dengan data prototipe.
- [ ] Rapikan urutan kartu Keputusan (OQ-UI-2) dan kamus EN (OQ-UI-1).
- [ ] Tambah test kontrak untuk `LoadErrorCard`.
- [ ] Jalankan `test_sup1_daftar_nota_tandai_supplier_lunas` saat PostgreSQL hidup.
- [ ] Isi kamus EN untuk teks Kelola baru.
