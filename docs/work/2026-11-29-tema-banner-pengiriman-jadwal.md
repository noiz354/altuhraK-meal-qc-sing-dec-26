# Tema banner + UI Pengiriman & Penjadwalan — 2026-11-29

Status: **Selesai (lokal, belum di-commit/push)** · Pemilik: Claude (sesi UI/UX) · Branch lokal `feat/ui-tema-banner-pengiriman`
Terkait: `docs/research/REFERENSI-UI-UX-BANNER.md` · `design-system/00-MASTER.md` §3 · `04-UX-SPEC.md` §2 ·
`specs/F15-jadwal-mingguan.md` · `frontend/sopir/README.md` · riset 13 (§4 rute, §6 ompreng)

## 1. Tujuan

Menganalisis seluruh folder referensi UI/UX (banner, 62 foto, 38 video, PDF riset 13), lalu menerapkan
warna primer yang selaras dengan banner Grand Finale serta pola Pengiriman (sopir) dan Penjadwalan (layar 19).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/research/REFERENSI-UI-UX-BANNER.md` | **Baru**: inventaris referensi, warna terukur dari banner, tabel kontras, pola diambil/dibuang, pemetaan ke riset 13 |
| `docs/design-system/00-MASTER.md` §3 | Palet biru/oranye → tema banner (`--primary #0B5D45`, neon `--accent #4ADE80`, `--brand-*`), aturan 4–5 baru |
| `docs/04-UX-SPEC.md` §2, §9 | Token kanonik baru; catatan `inspiration/` belum dimigrasi |
| `docs/05-TRACEABILITY.md` | Baris token kanonik 2026-11-27 ditandai “digantikan” (status fitur tidak diubah) |
| `mockup/styles.css` | Token baru; sidebar gradien gelap banner + nav aktif neon; teks/garis aksen → `--accent-ink`; gaya strip minggu |
| `mockup/index.html`, `mockup/app.js` | Layar 19: legenda + strip 7 hari (slot antar/jemput), klik hari mengisi form; tabel lama dipertahankan |
| `frontend/{owner,dapur,sekolah}/src/index.css` | Token warna saja (tata letak tidak diubah) |
| `frontend/{owner,dapur,sekolah,sopir}/{index.html,vite.config.js}` | `theme-color`/`theme_color` PWA → `#07362A`, `background_color` → `#F6FAF8` |
| `frontend/sopir/src/index.css` | Header gradien banner, nomor stop, garis kemajuan + truk, handle bottom sheet, tab aktif hijau |
| `frontend/sopir/src/App.jsx` | Eyebrow “Meal QC · Pengiriman”, `Track` (progressbar ARIA), nomor stop di kartu |
| `frontend/sopir/src/flow.js` (+ test) | `progressOf()`, `stopNumbers()` + 2 test baru |
| `docs/work/evidence/2026-11-29-tema-banner/` | 4 tangkapan layar bukti |

## 3. Bukti

```bash
# unit test sopir (node:test)
cd frontend/sopir && node --test src/flow.test.js
```
Hasil: `tests 9 · pass 9 · fail 0` (7 lama + 2 baru).

```bash
cd frontend/sopir && npx vite build
```
Hasil: `✓ built in 5.57s`, PWA precache 5 entri.

```bash
PYTHONUTF8=1 .venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_prototype_contracts.py -q
```
Hasil: `11 passed`. Tanpa `PYTHONUTF8=1` di Windows: `UnicodeDecodeError` saat collection (encoding cp1252, bukan akibat perubahan ini).

Browser (panel browser bawaan, backend `http://127.0.0.1:8022` + DB 5434):
- Sopir `http://127.0.0.1:5177` lebar 375 px: `scrollWidth 375 / innerWidth 375` (tanpa scroll horizontal), nomor stop `01` pada tugas berikutnya, truk sejajar titik tahap 2 untuk status `diterima` → `sopir-daftar-375.jpg`, `sopir-detail-track.png`.
- Mockup `http://127.0.0.1:8765/#screen-19` 1440 px: 7 kartu hari, klik “Kamis” → select `Kamis`, fokus ke `jadwal-menu`; console error: 0 → `mockup-19-jadwal.jpg`, `mockup-01-sidebar.jpg`.
- Kontras: dihitung dengan rumus luminans WCAG; tabel di `REFERENSI-UI-UX-BANNER.md` §2 (min 5.09:1 untuk hint `#5B6F68` di `--bg`).

## 4. Keputusan

- **Primer `#0B5D45`, bukan `#07362A` banner mentah**: latar banner terlalu gelap untuk tombol di permukaan terang; `#07362A` dipakai untuk header/sidebar.
- **Neon `#4ADE80` hanya isi/aksen di permukaan gelap** (±1.6:1 di putih); teks aksen di permukaan terang = `--accent-ink #0E6B4F`.
- **Nomor stop = urutan prioritas status, bukan rute optimal**: solver VRP belum ada (riset 13 §4/§7.5). Label sengaja tidak menyebut “rute optimal”.
- **Tidak menampilkan jam/tenggat** di sopir dan jadwal: T1/T2 masih OPEN (riset 13 §9 butir 4).
- Fase **jemput = biru info `#0369A1`** supaya beda dari antar (primer hijau) dan dari PASS.
- Pekerjaan di worktree `C:\laragon\www\altuhraK-meal-qc-origin` (dari `origin/main` `dd2423b`) karena `main` lokal di folder utama tidak punya leluhur bersama dengan `origin/main`.

## 5. Open question

- `Q-UI1` — Apakah `docs/inspiration/` (prototipe lama) dan 46 `docs/fitur-layar/*/wireframe.md` ikut dimigrasi ke token banner? Dampak: dokumen layar masih menyebut `#2563EB/#EA580C`. Pemutus: owner.
- `Q-UI2` — Tenggat T1/T2 (riset 13 §6.1) untuk ditampilkan di kartu sopir dan slot jadwal. Pemutus: owner (Norman).
- `Q-UI3` — Koordinat sekolah + armada untuk urutan stop dari solver (riset 13 §4). Pemutus: owner + ADR dependensi.

## 6. Yang dilewati

- **Belum di-commit / push / PR** atas permintaan user (dicek dulu).
- `docs/inspiration/`, `docs/design-system/mockup.html`, `wireframes.html`, dan `docs/fitur-layar/*/wireframe.md` masih palet lama (lihat `Q-UI1`).
- `frontend/admin`, `medis`, `public` tidak diubah (masih SPEC, warna tema per peran sengaja beda).
- Tata letak owner/dapur/sekolah tidak diubah; hanya token. Tidak dicek visual di browser.
- `python3 scripts/verify_docs.py` penuh (pytest seluruh suite + render mermaid) tidak dijalankan: suite memakai DB/Valkey bersama yang sedang dipakai backend 8022; hanya `--fast` + test kontrak prototipe.
- Video #34–#38 dari folder referensi hanya dilihat 3 frame per video; isi audio tidak dianalisis.
- Animasi referensi (confetti, 3D flip, liquid button) sengaja tidak diterapkan.

## 7. Next step

- [ ] User meninjau diff di branch lokal `feat/ui-tema-banner-pengiriman`, lalu putuskan commit/PR.
- [ ] Putuskan `Q-UI1` lalu migrasikan `inspiration/` + wireframe.
- [ ] Setelah T1/T2 diputuskan: chip tenggat di kartu sopir + slot jam di strip minggu.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Sopir — garis kemajuan | `frontend/sopir/src/flow.test.js::garis kemajuan: 0% saat antar/ditolak, 100% saat ompreng kembali` | Truk menunjuk tahap salah; sopir mengira ompreng sudah kembali |
| Sopir — nomor stop | `frontend/sopir/src/flow.test.js::nomor stop hanya untuk tugas yang bisa dikerjakan, urut antar lalu jemput` | Urutan stop melompat atau tugas menunggu ikut bernomor |
| Sopir — transisi status (tidak diubah, dijaga) | `frontend/sopir/src/flow.test.js::setiap tombol hanya memakai transisi yang sah` | Tombol mengirim transisi ilegal → 409 dari API |
| Mockup / prototipe (kontrak file) | `kitchen-qc/tests/test_prototype_contracts.py` (11 test) | Flag/lazy-load prototipe rusak |
| F15 jadwal (layar 19 mockup) | Manual browser: klik hari → form terisi (tangkapan `mockup-19-jadwal.jpg`); tidak ada test otomatis | Admin tidak bisa memilih hari dari strip; tabel + form lama tetap berfungsi |

## 9. Lanjutan 2026-11-30: teks awam, scrollbar, keseragaman komponen

Permintaan user: scrollbar jangan bawaan, buang em-dash, sembunyikan istilah pemrograman (localStorage dll.)
karena dipakai pengguna umum, beri jarak dan seragamkan ukuran tombol per alur.

| File | Perubahan |
|---|---|
| `mockup/index.html`, `mockup/app.js`, `mockup/demo-data.js`, `mockup/api-client.js` | Teks UI ditulis ulang (skrip penggantian eksplisit, semua string wajib cocok): 0 em-dash/en-dash; kode F01-F11/SC01/D3/P4, BUILD/PARTIAL/SPEC_ONLY, `localStorage`, `API`, `flag`, `ACK`, `siswa_ref`, `retry` diganti bahasa awam; status AI PASS/WARN/FAIL → Aman/Perlu perhatian/Tidak lolos; nav tanpa nomor; header halaman uji coba → tautan kembali |
| `mockup/styles.css` | Scrollbar kustom; tombol/input 44 px; ritme jarak 14 px dalam kartu; stepper −/+ setinggi input; kartu pilihan sejajar tepi (timpa `label:has(radio)`); input file jadi tombol; input tabel seragam; `.main{width:100%}` (bug lama: konten menyusut); sidebar < 980 px jadi satu baris; kelas strip minggu `.slot` → `.wslot` (bentrok dengan slot foto layar 15) |
| `frontend/{owner,dapur,sekolah,sopir}/src/App.jsx`, `sopir/src/flow.js` | 0 em-dash; istilah batch/server/offline/sinkron/passkey/timelapse/kode layar diganti; label hasil AI dapur diterjemahkan |
| `frontend/{owner,dapur,sekolah,sopir}/src/index.css` | Scrollbar bertema |
| `e2e/tests/a11y/pages.spec.ts` | Layar 13 mengharapkan `Tidak utuh` (dulu `FAIL`) |
| `docs/design-system/00-MASTER.md` §10a | Aturan teks antarmuka + konsistensi komponen |

### Bukti

```bash
# pindai 46 layar mockup di browser (innerText .main + .sidebar)
regex: [—–] | API|localStorage|fetch|server|SPEC_ONLY|BUILD|PARTIAL|OPEN-QUESTION|siswa_ref|Labs|flag|retry|batch|advisory|evidence|confidence|precheck|LOCKED|ACK|HMAC|hash|OFF|ON|F\d\d|SC\d\d|WebRTC|WAV|backend|registry
```
Hasil: `{}` (0 temuan di 46 layar). `grep -c '—\|–'` pada file mockup + 4 `App.jsx`: semua `0`.

- `node --check mockup/app.js` → ok; esbuild JSX `owner/dapur/sekolah/sopir` → 4 ok.
- `node --test frontend/sopir/src/flow.test.js` → `pass 9 · fail 0`.
- `pytest kitchen-qc/tests/test_prototype_contracts.py` → `11 passed`.
- Layar 13 manual: “Contoh catatan diubah” → “Periksa ulang” → `Tidak utuh: catatan nomor 5 telah diubah`.
- Lebar 634 px: menu satu baris, form Terima ompreng sejajar → `mockup-04-sempit-634.jpg`, `mockup-04-form-rapi.png`; 1440 px → `mockup-03-1440.jpg`, `mockup-11-file-button.jpg`.
- Sidebar: lebar scrollbar 8 px (`offsetWidth-clientWidth = 9`), `::-webkit-scrollbar` didukung.

### Yang dilewati

- Playwright e2e tidak dijalankan (`node_modules` root belum ada); perubahan `pages.spec.ts` hanya diverifikasi manual di browser.
- Tampilan owner/dapur/sekolah tidak dibuka di browser (tidak ada `node_modules`); hanya cek sintaks JSX dengan esbuild.
- `docs/inspiration/` dan wireframe `docs/fitur-layar/` masih memakai teks lama (lihat `Q-UI1`).
- Label bar menu di layar 03 masih terpotong (masalah lama, tidak disentuh).

### Dampak per fitur (lanjutan)

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Mockup layar 13 cek catatan | `e2e/tests/a11y/pages.spec.ts::screen 13 verify interaction (PASS then FAIL)` | Test e2e gagal bila teks hasil berubah lagi |
| Mockup antrean kirim (label status) | Manual browser: label `Menunggu dikirim` / `percobaan 1 dari 2`; nilai tersimpan tetap `Menunggu sinkron` | Data lama di perangkat tidak lagi dikenali bila nilai tersimpan diganti |
| Mockup kontrak flag/toggle | `kitchen-qc/tests/test_prototype_contracts.py` (11 test) | Sakelar uji coba tidak sinkron antarhalaman |

## 10. Lanjutan 2026-11-30 (2): logo altuhraK, sidebar per alur, bahasa EN/ID

Permintaan: favicon + logo memakai logo tim (gambar pohon altuhraK yang dilampirkan), sidebar diberi section + ikon
agar alur jelas, dan pemilih bahasa di navbar (bawaan Inggris, opsi Indonesia).

| File | Perubahan |
|---|---|
| `mockup/assets/brand/*`, `frontend/{owner,dapur,sekolah,sopir}/public/*` | **Baru**: logo mark (crop lingkaran pohon + cincin), favicon.ico/32, apple-touch-icon, ikon PWA 192/512 (palet 256 warna) |
| `mockup/index.html`, `frontend/*/index.html` | `<link rel="icon">` + apple-touch-icon; mockup: logo di sidebar, 26 ikon SVG baru, nav 8 section + grup "15 fitur uji coba" yang bisa dilipat, pemilih bahasa di navbar, muat `i18n.js` |
| `mockup/i18n.js` | **Baru**: kamus ID→EN (682 entri) + 66 pola teks dinamis; MutationObserver untuk toast/lembar/daftar; `<option>` tanpa `value` dikunci ke nilai asli; ganti bahasa = simpan + muat ulang |
| `mockup/app.js` | grup lipat terbuka otomatis bila layar aktif di dalamnya; label urgensi triase (Kritis/Pantau/Info); teks "advisory"/"Batch" di lembar konfirmasi; label grafik menu tidak lagi dipotong 28 huruf |
| `mockup/styles.css` | gaya section/ikon nav, logo bulat, pemilih bahasa, `.i18n-wait` (tanpa kilatan teks ID) |
| `frontend/sopir/src/{App.jsx,index.css}`, `frontend/owner/src/App.jsx` | logo mark di header |
| `e2e/tests/a11y/{keyboard,pages}.spec.ts` | teks yang dicari menerima EN atau ID |
| `docs/design-system/00-MASTER.md` §10b | aturan logo, sidebar, bahasa |

### Bukti

- 46 layar mode EN dipindai (stopword Indonesia di teks + atribut): sisa 6 teks → ditambahkan ke kamus → 0.
- Interaksi EN: simpan jadwal Jumat → toast `Schedule saved`, riwayat `Schedule Friday: Chicken capcay rice, 280 portions`, `<select>` tetap bernilai `Jumat`; lembar keputusan → `AI suggestion · confidence 0.72`.
- Tombol `ID` → muat ulang → seluruh teks Indonesia (`mockup-19-id.jpg`); tombol `EN` kembali.
- Aset: `assets/brand/{favicon.ico,favicon-32.png,logo-mark.png,apple-touch-icon.png}` → 200; sopir `/logo-mark.png` → 200 `image/png`.
- Semua `<use href="#i-…">` punya `<symbol>` (0 hilang). Console error: 0.
- `pytest test_prototype_contracts.py` → `11 passed`; `node --test flow.test.js` → `pass 9`; `verify_docs.py --fast` → PASS.
- Tangkapan: `mockup-19-en-sidebar-section.jpg`, `mockup-04-en-375.jpg`.

### Yang dilewati

- Pemilih bahasa **hanya di mockup**. PWA owner/dapur/sekolah/sopir masih berbahasa Indonesia (butuh kamus per aplikasi).
- Terjemahan EN ditulis manual; belum ditinjau penutur asli. Nama sekolah, kode kiriman, dan nama yayasan sengaja tidak diterjemahkan.
- Teks riwayat yang dibuat sebelum ganti bahasa ikut diterjemahkan lewat pola; entri dengan pola baru di masa depan perlu ditambah ke `R`.
- Logo yang dipakai adalah logo tim altuhraK yang dilampirkan user; “logo dari H2S” ditafsirkan sebagai logo ini (lihat open question).
- Playwright e2e tetap belum dijalankan.

### Open question

- `Q-UI4`: “logo yang dari H2S” = logo tim altuhraK yang dilampirkan (ditafsirkan begitu), atau logo Meal QC lain yang diunggah di platform H2S? Dampak: favicon + logo di 5 aplikasi. Pemutus: user.
- `Q-UI5`: perlu pemilih bahasa juga di 4 PWA? Pemutus: user.

### Dampak per fitur (lanjutan 2)

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Bahasa EN/ID mockup | `e2e/tests/a11y/keyboard.spec.ts` (skip link `/lewati|skip/i`) + pindai 46 layar manual | Teks campur bahasa atau logika form salah bila nilai `<option>` ikut diterjemahkan |
| Sidebar per alur | Manual: 46 `data-screen` unik, grup uji coba terbuka otomatis | Layar tidak bisa dijangkau dari menu |
| Logo/favicon | `curl` aset → 200 | Ikon tab/PWA kosong |

## 11. Lanjutan 2026-11-30 (3): pemilih bahasa EN/ID di 4 PWA

Permintaan: pemilih bahasa juga di PWA owner, dapur, sekolah, sopir (bawaan EN).

| File | Perubahan |
|---|---|
| `frontend/{owner,dapur,sekolah,sopir}/src/i18n.js` | **Baru**, salinan identik: kamus bersama, pola, MutationObserver, `t()`, `locale`, komponen `LangSwitch` |
| `frontend/*/src/lang.js` | **Baru**: kamus EN per aplikasi (owner 48, dapur 57, sekolah 28, sopir 84 entri + 3/1/4/8 pola) |
| `frontend/*/src/main.jsx` | `startI18n(DICT, RULES)` sebelum React merender |
| `frontend/*/src/App.jsx` | `LangSwitch` di header; tanggal memakai `locale`; teks `alert()`/`prompt()` lewat `t()` |
| `frontend/*/src/index.css` | gaya `.lang-switch` (+ varian gelap untuk header sopir) |
| `frontend/owner/src/App.jsx` | istilah teknis dibuang: "Threshold … Postgres (app_settings) … Role", label Similarity/Top K/Confidence/Tier, judul seksi = kunci mentah, "Waste", status mentah |
| `frontend/dapur/src/App.jsx` | dibuang: "D2", "passkey", "model … prompt_version", "basis:", JSON mentah baris nota, "policy … rung … B", "Timelapse … frame (monitoring_only)", "Live", pesan `Gagal: ${e.message}` |
| `frontend/sekolah/src/App.jsx` | dibuang: "Siswa ref", "School ID", "Onboard", "tanpa install", status mentah, pesan error mentah; **bug**: tombol kembalikan ompreng mengirim `dibalikin` → `dibalikkan` (state machine backend `kitchen-qc/app/api_layar/batch.py`) |
| `frontend/sopir/src/App.jsx` | "Geofence sekolah" → "Jarak ke sekolah"; pesan/riwayat error mentah → pesan ramah |
| `frontend/{owner,dapur,sekolah}/vite.config.js` | proxy `/v1` membaca `VITE_API_TARGET` (default tetap 8017/8000), sama seperti sopir |
| `kitchen-qc/tests/test_ui_i18n_contracts.py` | **Baru**: 45 test kontrak (salinan i18n identik, pemilih terpasang, bawaan EN, tanpa em/en-dash, tanpa istilah teknis, status `dibalikkan`) |

### Bukti

```bash
.venv/Scripts/python.exe -m pytest kitchen-qc/tests/test_ui_i18n_contracts.py -q --noconftest -p no:cacheprovider
```
Hasil: `45 passed`. (`--noconftest` wajib: lihat insiden di bawah.)

- `npx vite build` owner/dapur/sekolah/sopir → 4 ok. `md5sum */src/i18n.js` → 1 hash untuk 4 file.
- Pindai teks mode EN di browser (stopword Indonesia, teks + atribut, semua tab; dapur setelah buka PIN): owner 0, dapur 0, sekolah 0, sopir 0.
- Sopir: daftar, detail, lembar konfirmasi EN (`pwa-sopir-en.jpg`, `pwa-sopir-en-sheet.jpg`); tombol ID → semua Indonesia + tanggal "Senin, 30 November" (`pwa-sopir-id.jpg`). Lembar ditutup dengan Batal, tidak ada transisi terkirim.
- `pwa-sekolah-en.jpg`, `pwa-dapur-en.jpg`.

### Insiden: data demo di database dev terhapus oleh pytest

- Penyebab: `kitchen-qc/tests/conftest.py` punya fixture `autouse` yang menjalankan `DELETE FROM` 18 tabel dan
  `DROP TRIGGER` pelindung `audit_logs` sebelum/sesudah **setiap** test. Saya menjalankan
  `pytest test_prototype_contracts.py` (§3, §9, §10) dengan `DATABASE_URL` ke Postgres bersama port 5434,
  sehingga 5 kiriman demo (SPPG-CIBUBUR-01, 30 Nov) dan data turunannya terhapus, serta trigger audit tercabut.
- Pemulihan: 5 kiriman dibuat ulang lewat API dengan status yang sama (Ciracas 07 dikirim; Cibubur 03 + Kalisari 01
  diterima; MI Al-Hikmah + SMPN 147 dibalikkan); **ID kiriman baru**. Riwayat audit, sinyal, sisa, dan bukti lama
  **tidak bisa dipulihkan** (tidak ada dump). Backend 8022 di-restart → `store.py` memasang ulang
  `audit_no_update` + `audit_no_delete` (dicek lewat `pg_trigger`).
- Pencegahan: test yang hanya membaca file dijalankan dengan `--noconftest`. `OPEN-QUESTION Q-DB1`: suite pytest
  sebaiknya memakai database terpisah (mis. `mealqc_test`), bukan database dev yang dipakai demo.

### Yang dilewati

- `frontend/admin`, `medis`, `public` tidak diberi pemilih bahasa (masih SPEC/dummy).
- Input PIN di layar kunci dapur masih bergaya bawaan browser (masalah lama, tidak disentuh).
- Teks yang datang dari server (nama sekolah, isi sinyal, kategori laporan suara) tidak diterjemahkan.
- `node_modules` owner/dapur/sekolah disalin dari sopir (dependensi identik) hanya untuk uji lokal; tidak di-commit.

### Dampak per fitur (lanjutan 3)

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Bahasa EN/ID 4 PWA | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_pwa_lang_switch_wired` | Pemilih hilang atau bahasa bawaan bukan EN |
| Mesin i18n disalin | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_pwa_i18n_engine_copies_identical` | Perilaku terjemahan beda antar aplikasi |
| Teks tanpa em-dash | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_ui_text_has_no_em_or_en_dash` | Teks kembali terlihat "AI" |
| Teks tanpa istilah teknis | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_ui_text_has_no_developer_terms` | Pengguna umum melihat jargon developer |
| Sekolah kembalikan ompreng | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_sekolah_returns_trays_with_backend_status` | Tombol ditolak backend (409/422), ompreng tidak tercatat kembali |

## 12. Lanjutan 2026-11-30 (4): jam realtime, footer, laci menu kiri

Permintaan: (1) jam + hari + tanggal realtime di navbar sesuai wilayah, (2) footer nama tim, lomba, negara Indonesia,
(3) responsif; di HP navbar punya hamburger + logo Meal QC dan menu muncul di kiri, bukan di atas.

| File | Perubahan |
|---|---|
| `mockup/index.html` | ikon `i-menu`/`i-x`/`i-clock`; `<header class="topbar">` baru (hamburger, logo, judul, chip, jam, bahasa); sidebar `id="sidebar"` + tombol tutup; `#nav-scrim`; `<footer class="app-footer">` |
| `mockup/styles.css` | blok ≤980px lama (menu satu baris) **diganti** laci kiri + overlay; navbar grid 2 baris di HP; breakpoint 640/380; jam; footer menempel di dasar (`.main` flex kolom) |
| `mockup/app.js` | jam (Intl, zona perangkat → WIB/WITA/WIT/UTC±n, tiap detik, sinkron ke awal detik); laci (buka/tutup, Esc, overlay, pilih menu, kunci fokus, tutup otomatis saat ≥981px); pindah layar → `scrollTo(0,0)` + `scrollRestoration=manual` |
| `mockup/i18n.js` | entri EN: Buka/Tutup menu, Waktu setempat, 2 baris footer; angka murni bertitik (1.240) ikut diformat EN |
| `kitchen-qc/tests/test_ui_i18n_contracts.py` | +2 test: laci/hamburger, jam + footer |
| `docs/design-system/00-MASTER.md` §10c | aturan navbar, jam, footer, laci |

### Bukti

- Audit overflow 46 layar (elemen di `.main` yang melewati tepi kanan, kecuali wadah geser tabel/strip minggu)
  di **360, 768, 1024, 1440 px**: `{}` di keempat lebar (0 layar bermasalah).
- 634 px: laci terbuka dari kiri dengan overlay (`mockup-hp-laci-kiri.jpg`); pilih "Receive trays" → laci menutup,
  layar berpindah, `scrollX = 0` (`mockup-hp-navbar-footer.jpg`).
- 1440 px: jam `01:15:07 · Monday, 30 November 2026 · WIB`, footer di dasar (`mockup-desktop-jam-footer.jpg`).
- 768 px: navbar 2 baris, halaman mulai dari atas (`mockup-tablet-768.jpg`). 375 px mode ID: jam `01.16.17 WIB` (`mockup-hp-375-id.jpg`).
- `pytest test_ui_i18n_contracts.py --noconftest` → `47 passed`; `verify_docs.py --fast` → PASS; `node --check` app.js + i18n.js → ok.

### Perbaikan selama uji

- Laci sempat menggeser halaman ±45 px: `scrollIntoView` pada menu aktif saat laci masih di luar layar menggulir
  jendela. Diganti `sidebar.scrollTop`.
- Halaman yang dibuka dengan `#screen-NN` tergulir 111 px (browser melompat ke anchor, tertutup topbar). Sekarang
  pindah layar dan muat halaman selalu kembali ke atas.

### Yang dilewati

- Jam/footer/laci hanya di mockup. 4 PWA (owner, dapur, sekolah, sopir) sudah berupa satu kolom HP / header sendiri;
  jam dan footer belum ditambahkan ke sana.
- Uji di perangkat fisik (iOS Safari/Android Chrome) belum; hanya emulasi viewport browser.
- Zona waktu memakai pengaturan perangkat, bukan lokasi GPS.

### Dampak per fitur (lanjutan 4)

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Laci menu kiri + hamburger | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_mockup_mobile_drawer_and_hamburger` | Di HP menu tidak bisa dibuka atau menutupi konten |
| Jam realtime + footer | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_mockup_realtime_clock_and_footer` | Jam berhenti/zona salah; identitas tim & lomba hilang |

## 13. Lanjutan 2026-11-30 (5): jam + footer di 4 PWA, modul bersama, perbaikan responsif

Permintaan: (1) jam + footer juga di 4 PWA dan tetap sinkron dalam satu repo, (2) banyak tampilan responsif
berantakan, (3) footer tanpa status Top 50, cukup sebut memakai ekosistem Google.

| File | Perubahan |
|---|---|
| `frontend/sopir/src/shell.js` (**baru**, sumber) → owner/dapur/sekolah | `Clock` (jam:menit:detik, tanggal, WIB/WITA/WIT/UTC±n, `compact` untuk status bar) + `AppFooter` + CSS bersama yang disuntikkan |
| `scripts/sync_pwa_shared.py` (**baru**) | salin `i18n.js` + `shell.js` dari sopir ke 3 aplikasi; `--check` untuk test |
| `frontend/*/src/App.jsx` | owner: jam di navbar + footer; dapur & sekolah: "9:41" statis → jam sungguhan, footer; sopir: baris tanggal → jam, footer |
| `frontend/owner/*` | responsif: grid 2 kolom → 1 kolom ≤900px, kartu keputusan bertumpuk, navbar grid 2 baris ≤640px, tabel bisa digeser + nama sekolah/jumlah rapi, "-%" → "-", tombol kiriman tanpa ID heksadesimal panjang |
| `frontend/dapur/*` | kolom PIN bergaya sama (tidak lagi bawaan browser), tab rata dan tidak meluber |
| `frontend/sekolah/src/index.css` | tombol aksi lebar & tinggi sama |
| `frontend/sopir/*` | pemilih bahasa + status koneksi bertumpuk, jam satu baris |
| `mockup/index.html`, `mockup/i18n.js` | footer: "Top 50 · Grand Finale…" → "Dibangun dengan ekosistem Google Cloud" |
| `mockup/styles.css` | navbar ≤640px: [☰][logo + Meal QC · Mode simulasi][EN/ID] / [judul][jam]; kartu radio (Keputusan menu, Sidak) bertumpuk; grid 3 kolom inline → 1 kolom; judul kartu boleh turun baris; KPI 1 kolom ≤400px; sakelar uji coba tidak lagi tertimpa aturan `label:has(checkbox)` |
| `kitchen-qc/tests/test_ui_i18n_contracts.py` | +10 test: modul bersama sinkron, jam & footer dipakai 4 PWA, isi footer sama & tanpa "Top 50" |

### Bukti

- Mockup 320 px: 46 layar tanpa luberan, navbar ≤130 px, 0 elemen navbar bertumpuk (`mockup-320-navbar-baru.jpg`, `mockup-320-kartu-menu.jpg`, `mockup-320-sidak.jpg`).
- PWA 320 px (semua tab/halaman): owner 0, dapur 0 (sebelumnya tab meluber ke 356 px), sekolah 0, sopir 0 (sebelumnya owner meluber ke 347 px).
- Tangkapan: `pwa-owner-375.jpg`, `pwa-owner-1440.jpg`, `pwa-dapur-375-jam-footer.jpg`, `pwa-sopir-375-jam.jpg`, `pwa-sekolah-375-footer.jpg`.
- `pytest test_ui_i18n_contracts.py --noconftest` → `57 passed`; `node --test flow.test.js` → `pass 9`;
  `vite build` 4 aplikasi → ok; `sync_pwa_shared.py --check` → `sinkron`; `verify_docs.py --fast` → PASS.

### Yang dilewati

- Belum diuji di perangkat fisik; hanya emulasi viewport.
- PWA admin, medis, public tidak diberi jam/footer (masih SPEC).
- Halaman Pengaturan owner (form angka) hanya dicek tidak meluber, tidak didesain ulang.

### Dampak per fitur (lanjutan 5)

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Modul bersama PWA | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_pwa_shared_modules_in_sync` | Jam/footer/terjemahan beda antar aplikasi |
| Jam + footer di PWA | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_pwa_clock_and_footer_used` | Status bar kembali "9:41" palsu; identitas tim hilang |
| Isi footer konsisten | `kitchen-qc/tests/test_ui_i18n_contracts.py::test_footer_text_same_in_mockup_and_pwa` | Mockup dan PWA menampilkan isi footer berbeda / status lomba muncul lagi |
