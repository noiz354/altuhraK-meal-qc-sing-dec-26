# Prompt: Mockup End-to-End Tanpa API — Meal QC / MBG-SPPG

Bangun **mockup klik-penuh** platform Meal QC yang berjalan **100% tanpa API**: tidak ada `fetch`, tidak ada server, tidak ada kunci, tidak ada build step. Satu folder, buka `index.html` di browser, semua layar dan alur bisa diklik dari awal sampai akhir.

## 0. Agent skills — baca sebelum menyentuh kode

Muat skill berikut **dengan tool `skill` memakai ID persis**. Aturan: maksimal 2 skill wajib + yang opsional hanya bila tugasnya benar-benar menyentuhnya.

### 0.1 Wajib (2 skill)

**1. `ui-ux-pro-max`** — design intelligence: dial gaya, palet, tipografi, guideline UX, aturan aria, kriteria chart.

Cara muat: tool `skill` dengan `id: "ui-ux-pro-max"`. Bila tool gagal (skill ini project-scoped di workspace lain), jalankan scriptnya langsung:

```bash
S=~/komar.indonesia/.agents/skills/ui-ux-pro-max/scripts/search.py
python3 $S "<2-5 kata intent>" --design-system --variance 3 --motion 2 --density 8 -p "Meal QC" -f markdown
```

Bacaan wajib dari skill: tabel prioritas aturan (Accessibility > Touch > Performance > Style > Layout > Typography > Animation > Forms > Navigation > Charts). Patuhi urutan prioritasnya, bukan urutan yang enak.

Aturan query (query contract skill): satu intent dominan per query, 2–5 kata. Bila hasil 0, ulangi sekali lebih sempit; bila masih 0, nyatakan tidak ada padanan dan tandai panduanmu sebagai fallback — **jangan mengarang hasil**. Bila `--design-system` mengembalikan pola "Hero + Features + CTA" yang identik untuk dua query berbeda, itu default tetap: **tolak**, pola landing page tidak berlaku untuk aplikasi operasional.

**2. `product-design-and-ux`** — alur tugas, arsitektur informasi, model state & recovery, kontrak antarmuka, kriteria terima.

Pakai skill ini untuk §2 (15 layar): setiap layar wajib punya entry point, preconditions, happy path, cabang keputusan, state kosong/loading/error/offline/sukses, dan perilaku batal/interupsi/retry. Jangan tulis layar sebagai gambar statis — tulis sebagai mesin state.

### 0.2 Opsional (muat hanya bila menyentuh domainnya)

| Skill | Muat saat |
|---|---|
| `web-pwa-offline-first` | Mengerjakan layar 7 (antrean sinkron) — pola antrean + resolusi konflik |
| `verification-methodology` | Menulis §7 (verifikasi) — ubah checklist jadi kriteria pass/fail |
| `playwright-automation` | Menguji di browser nyata — klik 6 alur §5 + tangkapan layar |
| `tdd` | Bila menambah logika non-trivial (mesin state, kalkulasi total) — tulis test dulu |

### 0.3 Dilarang / tidak ada

| Nama | Status | Alasan |
|---|---|---|
| `shadcn` | **DILARANG** | Butuh React + Tailwind + build. Proyek ini HTML murni tanpa build (`AGENTS.md`). Memakainya berarti mengganti stack. |
| `vercel-react-best-practices` | **DILARANG** | Sama — bukan React. |
| `hallmark` | **TIDAK ADA** | Tidak ditemukan di skill global, proyek, maupun lazy-list (dicek 2026-11-27). Jangan mencari, jangan mengasumsikan isinya. Kalau yang dimaksud adalah hal lain, minta klarifikasi nama tepatnya. |

## 1. Produk (konteks wajib dipahami)

Meal QC = platform QC makanan program MBG/SPPG. Alur inti: **Kitchen Owner** menilai sisa ompreng Q1–Q4 + sinyal lapangan → memutuskan revisi menu, pengalihan sisa, atau tindak lanjut insiden. Baca dulu `docs/05-TRACEABILITY.md` (status fitur), `AGENTS.md` (konstitusi P1–P6), dan peta file mentah di `docs/archive/raw/` (mindmap + PDF journey/UX + media WhatsApp + transkrip ekstraksi — **semuanya arsip: baca untuk konteks, jangan jadikan sumber kebenaran desain**) sebelum menulis satu baris kode pun.

**Aturan jujur yang tidak boleh dilanggar:** setiap layar yang menampilkan "hasil" wajib punya label **`Mode simulasi`** yang selalu terlihat. Tidak ada angka yang boleh terlihat seperti data nyata. Ini syarat submit (`AGENTS.md` §9.5: tandai item FAKE sebagai data simulasi).

## 1A. Inspirasi desain yang sudah ada di folder ini — wajib dipakai, dilarang menduplikasi

Sebelum menulis satu baris, baca sumber di bawah dan patuhi kolom "Pakai" dan "Jangan". Aturan umum:
**jangan bikin sistem desain kedua, jangan bikin pola baru untuk masalah yang sudah diputuskan.**

> **Bacaan wajib sebelum tabel ini: `docs/inspiration/screenshots/`** (17 PNG, bukti render).
> Screenshot adalah ekspektasi visual yang disetujui. Bila hasilmu tidak menyerupai salah satu
> screenshot yang relevan, jelaskan kenapa di laporan (§7 butir 7) — "tidak lihat" bukan alasan.

| # | Sumber | Pakai (mengikat) | Jangan |

| # | Sumber | Pakai (mengikat) | Jangan |
|---|---|---|---|
| 1 | `docs/design-system/00-MASTER.md` | Token warna (primary `#2563EB`, CTA `#EA580C`, FAIL-text `#B91C1C`), Fira Sans + Fira Code, target 44 px, Motion 2/10, checklist §9 (12 poin) | Jangan ubah nilai token; dua koreksi kontras di sana final |
| 2 | `docs/design-system/01-FITUR-DAN-LAYAR.md` | 16 layar O/SC/D/A/X + AC per layar; 3 alur mermaid (siklus ompreng, antrean offline, eskalasi) | Jangan ganti namespace layar; kode `F01–F10` hanya untuk fitur |
| 3 | `docs/design-system/mockup.html` + `wireframes.html` | Bukti render 7 layar; pola pemilih kuadran 2×2, chip status, baris antrean, stepper eskalasi | Jangan menggambar ulang komponen yang sudah ada — salin |
| 4 | `docs/04-UX-SPEC.md` | **Kontrak UX kanonik**: 6 prinsip, pola A1–A5, state D05/passkey, namespace layar | Ini yang berlaku bila bertentangan dengan sumber lain |
| 5 | `docs/archive/DESIGN-SYSTEM-KITCHEN-QC.md` | Tabel CCTV CAM-01..08, aturan 2-tap, 8 lane × 5 fase journey | Ini **arsip** — baca untuk ide, jangan ikuti tokennya (sudah dikoreksi di 00-MASTER) |
| 6 | `docs/preview/kitchen-qc-design.html` | Mockup pertama (684 baris) — lihat evolusinya | Jangan salin; digantikan `mockup/` dan `docs/inspiration/` |
| 7a | `docs/inspiration/index.html` (3 view: Web/Dapur/Lapangan) | Sheet konfirmasi + layar sukses, panel audit berurutan baru→lama, pola antrean "masuk antrean dulu" | Sudah ada — jangan bangun ulang alur kirim-bukti |
| 7b | `docs/inspiration/app.js` (§ capture, § lapangan) | Cara membuka sheet, menulis ringkasan, menambah audit, fallback simulasi bila prasyarat tidak terpenuhi | Jangan salin logika `api-client.js` — prompt ini nol jaringan (§2.1) |
| 7c | `docs/inspiration/styles.css` | Token + tipografi + komponen + responsive yang dipakai halaman ini | Ikuti, jangan bikin varian baru |
| 7d | `docs/inspiration/screenshots/` (17 PNG: owner-desktop/mobile/loading/error, dapur, labs, voice) | Bukti visual tiap state — bandingkan hasilmu dengan ini sebelum serah | Kalau hasilmu tidak menyerupai salah satunya, jelaskan kenapa di laporan |
| 7e | `docs/inspiration/assets/refs/` (ref-alert/drawer/textfield.jpg) | Potongan frame referensi pola alert, drawer, textfield — alasan tiap pola | Jangan pakai di materi publik (catatan lisensi di README) |
| 7f | Pola A1–A5 (README `docs/inspiration/`) | A1 sheet+aksi+sukses, A2 state komponen, A3 ringkasan dulu, A4 60/30/10, A5 motion hemat | Jangan bikin pola keenam tanpa menulis trade-off seperti `07-pattern-selection.md` |
| 8 | `mockup/index.html` + `app.js` + `styles.css` + `demo-data.js` | **Rujukan utama mockup tanpa API**: 30 layar, hash routing, `localStorage mealqc.mockup.v1`, `demo-data.js` sebagai satu-satunya sumber data | Jangan tulis ulang dari nol — **lanjutkan folder ini**. Kalau layar sudah ada di sana, tambah yang kurang, jangan duplikat |
| 8 | `mockup/index.html` + `app.js` + `styles.css` + `demo-data.js` | **Rujukan utama mockup tanpa API**: 30 layar, hash routing, `localStorage mealqc.mockup.v1`, `demo-data.js` sebagai satu-satunya sumber data | Jangan tulis ulang dari nol — **lanjutkan folder ini**. Kalau layar sudah ada di sana, tambah yang kurang, jangan duplikat |
| 9 | `docs/work/2026-11-28-mockup-product-design/00`–`09` | Proses desain yang sudah dikerjakan: `01` (outcome→desain O-01..O-P), `03` (TF-01..TF-08), `04` (SS-01..SS-09 + omission review), `05` (IC-01/IC-02/AI-01), `06` (kontrak interaksi AI), `07` (7 keputusan pola + trade-off), `09` (AC-01..AC-09 + handoff) | Jangan memutuskan ulang yang sudah diputuskan di `07` (mis. kartu 2×2 vs select, 2-tap vs swipe, panel vs halaman penuh). Baca kolom "Disconfirm jika" sebelum mengubah |
| 10 | `docs/research/PETA-INSPIRASI-GITHUB-FITUR.md` | Tier A/B/C/D: mana yang dibangun, mana yang simulasi | Tier D (RBAC, rute, payment, KYC) **tidak** dijadikan layar |
| 11 | `docs/research/LIVE-STREAMING.md` | Tier T1/T2/T3 + hitungan kuota | T2/T3 melebihi paket data (44,6 GB / 139,5 GB per bulan) — mockup hanya mensimulasikan T1 |
| 12 | `docs/inspiration/screenshots/` (17 PNG) | **Ekspektasi visual yang disetujui**, per layar dan per state: `owner-desktop/mobile/loading/error`, `dapur-confirm/success/mobile`, `labs-desktop/flags/mobile`, `lapangan-mobile`, `voice-recorder`, `notes-drawer`, `dapur-3d`, `dapur-lock-passkey` | Jangan membangun "versi baru" dari layar yang sudah ada screenshotnya — **samakan**, bukan tafsir ulang. Bila menyimpang, catat di laporan (§7.7) |

## 1B. Lima selisih screenshot vs ekspektasi — wajib diperbaiki atau dijelaskan

Lima hal yang terbukti tidak sesuai antara screenshot (bukti render 19:05) dan dokumen kanonik.
Setiap butir: perbaiki, atau tulis alasan eksplisit di laporan kenapa dibiarkan.

| ID | Selisih | Bukti | Perintah |
|---|---|---|---|
| S1 | Screenshot `labs-flags.png` menulis **"P1 (pendekatan satu-vendor lama)"** dan **"seluruh inferensi wajib pendekatan lama"** | `labs-flags.png` vs `index.html:638,838` (sudah provider gateway, ADR-0010) | Screenshot diambil 19:05, kode diubah 20:23. **Ambil ulang** semua screenshot yang memuat teks penyedia. Screenshot basi yang memuat klaim salah = ekspektasi yang menyesatkan. |
| S2 | Screenshot `voice-recorder.png` menampilkan tombol **"Simpan ke antrean"** | Tombol itu **tidak ada** di `index.html` maupun `app.js` (`rg` kosong). Yang ada: `voice-rec-open` → `openMedia("audio")` (`app.js:643`) | Buktikan tombol itu ada di kode yang berjalan, atau hapus ekspektasinya dari dokumen. Screenshot tanpa kode pendukung = janji palsu. |
| S3 | Mobile memakai **segmented control 3 peran** di atas (`role-switch`, `styles.css:81`) | `00-MASTER.md` §6.2 menetapkan **bottom nav** (maks 5 slot, pola `ux`). Mockup `mockup/` tidak punya bottom nav sama sekali | Putuskan satu: bottom nav (sesuai skill) atau segmented control (sesuai screenshot). Keduanya hidup berdampingan = dua pola navigasi untuk masalah yang sama. Tulis keputusan + alasan di laporan. |
| S4 | Screenshot `owner-mobile.png` memotong judul alert ("Q4 SDN 05 di bawah…") | `owner-desktop.png` menampilkan penuh "Q4 SDN 05 di bawah 35% tiga hari berturut" | Buktikan judul tidak terpotong di lebar 390 px, atau ubah menjadi judul pendek + detail di bawah (seperti `dapur-mobile.png` yang sudah benar). Jangan biarkan teks terpotong tanpa ellipsis + tooltip. |
| S5 | `labs-flags.png` + `voice-recorder.png` tidak punya label **`Mode simulasi`** yang terlihat | Aturan §1: setiap layar hasil wajib label simulasi. `labs-desktop.png` dan layar lain menaatinya | Tambahkan label ke kedua layar, atau catat pengecualian beralasan. Aturan yang berlaku selektif bukan aturan. |

Aturan pengikat dari tabel di atas:

- **Satu sumber kebenaran per hal.** Token → `00-MASTER.md`. Kontrak UX → `04-UX-SPEC.md`. Pola yang sudah diputuskan → `07-pattern-selection.md`. Bila dua sumber bertentangan, urutan menang: `04-UX-SPEC.md` > `00-MASTER.md` > `07` > sisanya.
- **Layar 26–29 sudah ada di `mockup/`** sebagai stub SPEC_ONLY (F02/F07/F09 + chip `OPEN-QUESTION`). Jangan membangunnya ulang menjadi "berfungsi".
- **AC-01..AC-09 di `09-engineering-handoff.md` adalah definition of done yang sudah disepakati.** §5 di bawah menambah 2 alur (rantai penuh + reload), bukan menggantikannya.

## 2. Batasan teknis (keras)

1. **Nol panggilan jaringan.** Tidak ada `fetch`, `XMLHttpRequest`, WebSocket. Boleh `setTimeout` untuk mensimulasikan jeda.
2. **Nol dependensi eksternal.** Tidak ada CDN, font web, Tailwind, React, ikon dari internet. SVG inline, font sistem. Hasil `ui-ux-pro-max` yang menyebut CDN/Google Fonts/Tailwind config **wajib diterjemahkan** ke stack lokal (token CSS + font stack sistem) — jangan ditempel mentah.
3. **Satu-satunya state adalah `localStorage`.** Antrean offline, pantangan siswa, dan audit trail disimpan di sana. Reload browser tidak boleh menghilangkan data demo.
4. **Jangan menambah framework.** HTML + CSS + JS vanilla, mengikuti pola `docs/inspiration/` yang sudah ada (buka `index.html` dan `app.js` dulu — pakai komponen dan token yang sama, jangan bikin sistem desain kedua).
5. **44 px target sentuh**, fokus keyboard terlihat, kontras teks ≥ 4.5:1 (hitung, jangan kira-kira), status tidak pernah hanya warna (selalu ada teks/bentuk).

## 3. Cakupan layar (wajib semua, boleh tambah)

Terapkan `product-design-and-ux` di tiap baris: entry, preconditions, happy path, cabang, semua state, recovery.

> **Scoping (§3A, hasil review PM 2026-11-27).** 15 layar di bawah tidak berubah. Layar 16–25 adalah
> tambahan hasil grill terhadap mindmap (`docs/archive/raw/mindmap-2026-11-27T04-27-53.png`). Klasifikasi
> MoSCoW: **Must** = rantai cerita putus tanpanya; **Should** = memperdalam keputusan yang sudah ada;
> **Could** = nilai tambah bila sempat. "Won't" (OCR sungguhan, payment nyata, verifikasi KTP)
> tetap di §6.

| # | Layar | Aktor | Yang harus bisa diklik |
|---|---|---|---|
| 1 | Audit sisa Q1–Q4 | Owner | Pilih kuadran, lihat persentase, tombol "Tandai perlu revisi" mengubah status |
| 2 | Triase sinyal | Owner | Daftar sinyal berprioritas, konfirmasi tindak lanjut (2-tap) menutup item |
| 3 | Keputusan menu | Owner | Bandingkan 2 usulan menu + opsi food bank, tombol "Tetapkan rencana" menulis ke audit |
| 4 | Terima ompreng | Sekolah | Input jumlah, status `dikirim → diterima`, selisih tampil sebagai temuan |
| 5 | Hitung sisa | Sekolah | Input 4 kuadran, total otomatis, simpan parsial diizinkan |
| 6 | Balikin ompreng | Sekolah | Serahkan balik, selisih tampil sebagai temuan bukan error |
| 7 | Antrean sinkron | Sekolah | Daftar menunggu, tombol "Sinkron semua" mensimulasikan retry lalu mengubah chip (terapkan pola `web-pwa-offline-first` bila dimuat) |
| 8 | Pantangan siswa | Sekolah | Tambah `siswa_ref` + kategori (non-halal / halal+vegan / alergi) — **tanpa field nama** (P4) |
| 9 | QC foto | Dapur | Pilih foto lokal (input file), tampilkan verdict simulasi dengan confidence + evidence + model + prompt_version + kalimat advisory |
| 10 | Retake | Dapur | Alasan `blur`/`gelap`, panduan satu tindakan konkret, tombol ambil ulang |
| 11 | Nota supplier | Dapur/SPPG | Foto nota → tabel baris terstruktur (nama, qty, satuan, harga) yang bisa dikoreksi per baris |
| 12 | Sidak | Auditor | Checklist 8 poin, tutup inspeksi |
| 13 | Verifikasi rantai | Auditor | Tombol "Verifikasi ulang", tampil `utuh/terputus + baris` |
| 14 | Alert + eskalasi | Lintas | Stepper 3 langkah, tombol konfirmasi menghentikan eskalasi |
| 15 | Onboarding sekolah | Admin | 4 slot foto (bangunan, depan, kantin, operator), tombol verifikasi aktif hanya bila lengkap |

**Nomor 1–25 di atas adalah kontrak dari prompt versi sebelumnya. Penomoran di `mockup/`
dan `02-information-architecture.md` memakai skema sendiri (`01..30`, `SS-01`, `TF-01`).
Jangan menyatukan penomoran — petakan saja: nomor prompt = syarat, nomor mockup = implementasi.
Bukti pemetaan wajib ada di laporan akhir (§7 butir 8).**

### 3A. Layar tambahan — hasil review PM (tidak ada di draft awal)

Grill artifact-first (`product-discovery`, pola "draft → satu pertanyaan konsekuensial"):
*15 layar menutupi Owner + Sekolah + Dapur + Auditor, tapi tidak ada yang membawa pengguna
baru masuk ke sistem, tidak ada yang menunjukkan **siapa yang mengirim apa ke siapa**,
dan tidak ada yang menjelaskan **kenapa Owner memutuskan sesuatu**.*

Bukti pendukung tiap layar di bawah ditautkan ke node mindmap (`M`), requirement (`R`),
atau invarian (`I`). Tanpa bukti = simulasi yang tidak berakar.

| # | Layar | Aktor | Yang harus bisa diklik | Bukti (mengapa layar ini ada) | MoSCoW |
|---|---|---|---|---|---|
| 16 | Pendaftaran SPPG | Admin SPPG | Form identitas dapur (nama, alamat, kapasitas/hari) + tombol "Daftarkan" yang mengubah status `draft → terdaftar` di audit | M: `onboarding → sekolah → bisa multi kitchen` + M: `Peran → supplier → dapat jatah supply ke kitchen`. Tanpa ini, tidak ada entitas dapur yang bisa menerima jatah pasok. | **Must** |
| 17 | Pendaftaran sekolah | Admin dinas | Form sekolah + pilih SPPG pemasok + kuota porsi/hari → status `terdaftar` | M: `Lokasi → Sekolah → terima hasil`. Tidak ada sekolah terdaftar = tidak ada penerima di rantai. | **Must** |
| 18 | Penetapan rute pasok | Admin SPPG | Pilih pemasok → pilih sekolah-sekolah → simpan peta `SPPG → supplier → sekolah` | M: `SPPG -> supplier → pencocokan (simple, relevan)`. Ini layar yang mewujudkan "jatah supply" menjadi relasi tercatat, bukan janji lisan. | **Must** |
| 19 | Penjadwalan kirim mingguan | Admin SPPG | Kalender 1 minggu: untuk tiap hari pilih menu baseline + jumlah porsi → status `terjadwal` | M: `SPPG → provide menu → per month → menu baseline`. Tanpa jadwal, tidak ada yang bisa "diterima" di layar 4. | **Must** |
| 20 | Pemberangkatan batch | Kru SPPG | Satu batch: tombol "Berangkat" → status `dikirim` (menulis event pertama ke audit) | M: `pengiriman → kayak gojek + bagi ke sekolah`. Status `dikirim` adalah awal dari semua layar sekolah. | **Must** |
| 21 | Dasar keputusan Owner | Owner | Panel "kenapa menu ini": sisa 7 hari per menu + keluhan terkait + biaya estimasi, berdampingan dengan usulan | I: keputusan tanpa bukti = opini. Layar 3 meminta Owner memutuskan; layar ini menunjukkan **bahan** keputusannya. Tanpa ini, tombol "Tetapkan rencana" ditekan buta. | **Should** |
| 22 | Pengalihan berlebih | Owner/SPPG | Daftar porsi berlebih → pilih penerima (sekolah lain / food bank) → status `dialihkan` + tulis audit | M: `redistribusi makanan yang berlebih → subsidi silang`. Sisa yang tidak dialihkan = sampah; layar ini menutup loop-nya. | **Should** |
| 23 | Daftar & evaluasi supplier | Admin SPPG | Tabel supplier (nama, bahan, nota terakhir) + tombol "Evaluasi" (bersih / tidak membuat keracunan) | M: `Supplier → evaluasi → bahan baku → bersih, tidak membuat keracunan` + `non performance based`. Tanpa ini, kriteria evaluasi hanya ada di kertas. | **Should** |
| 24 | Nota tercatat | Supplier | Foto nota (input file) → tabel baris (nama, qty, satuan, harga) yang bisa dikoreksi + total otomatis | M: `setiap penjualan → Nota: tulis tangan`. Layar 11 versi Dapur/SPPG melihatnya; layar ini versi **supplier menginput**. Beda aktor = beda layar. | **Could** |
| 25 | Rekap & pembayaran supplier | Admin SPPG | Rekap nota per periode → tombol "Tandai dibayar" → status `dibayar` | M: `SPPG -> supplier → payment → foto nota / dompet`. Tanpa status `dibayar`, tidak bisa dibedakan nota menunggu vs lunas. | **Could** |

Alasan tidak menambah lebih banyak:

- **SOP/halal copilot** tidak dijadikan layar: butuh korpus SOP yang belum ada (`OPEN-QUESTION` D3). Layar tanpa isi = tombol mati, dan §6 melarang tombol mati.
- **Verifikasi KTP/SIM operator** tidak dijadikan layar: bertabrakan dengan P4, menunggu keputusan K2. Lihat `docs/AUDIT-MINDMAP-VS-DOCS.md` §K2.
- **OCR sungguhan dan payment nyata** tetap di §6 (dilarang) — layar 24 memakai koreksi manual, layar 25 memakai status, keduanya bukan integrasi.
- **Form kategori per sekolah** (menu non-halal / halal-vegan / alergi) **tidak** dijadikan layar baru: sudah tercakup layar 8 (`siswa_ref` + kategori). Satu kebutuhan = satu layar.

## 4. Data simulasi (jangan karang di tempat)

Data sudah ada di **`mockup/demo-data.js`** — pakai itu, jangan bikin file kedua. Periksa dulu
apakah isinya memenuhi daftar di bawah; kalau kurang, **tambah ke file yang sama**, bukan file baru.
Aturan `mockup/`: `siswa_ref` seperti `A7F2`, tanpa nama asli; `localStorage mealqc.mockup.v1`.

- 3 sekolah (nama, kode SPPG, jumlah porsi), 2 batch aktif dengan status berbeda
- 1 batch dengan verdict FAIL + 3 laporan sekolah (untuk layar alert)
- 5 sinyal dengan urgensi campur (info/warn/critical)
- 3 usulan menu + angka sisa 7 hari
- 1 rantai audit 8 baris yang utuh + 1 rantai yang terputus di baris ke-5 (untuk layar verifikasi)
- Kosakata id-ID semua. Tidak ada nama siswa asli — pakai `siswa_ref` seperti `A7F2`.
- Tambahkan untuk layar 16–25: 1 SPPG (`SPPG-001`, kapasitas 500/hari), 2 sekolah (1 bagus, 1 remote), 1 supplier dengan 2 nota (1 menunggu, 1 dibayar), 1 jadwal mingguan terisi 3 dari 7 hari (4 kosong = state kosong), 1 batch `dikirim` yang belum diterima (untuk menguji layar 4), 1 menu baseline per bulan.

## 5. Alur yang harus bisa diselesaikan penuh (definition of done)

- [ ] **Rantai penuh (alur 0, wajib pertama):** daftar SPPG (16) → daftar sekolah (17) → tetapkan rute pasok (18) → jadwalkan 1 hari (19) → berangkatkan batch (20) → sebagai guru: terima → hitung → balikin (4–6) → sebagai Owner: lihat perubahannya di audit (1). **Kalau alur ini putus di satu layar, mockup gagal** — 15 layar lama tidak bisa berdiri tanpa 5 layar Must ini.
- [ ] Guru: terima → hitung sisa → balikin satu batch, lalu lihat perubahannya di layar Owner
- [ ] Owner: tandai revisi menu dari layar audit, terlihat di keputusan menu
- [ ] Alert FAIL muncul → konfirmasi menghentikan stepper eskalasi → tercatat di audit
- [ ] Matikan internet (DevTools offline): semua aksi tetap jalan, masuk antrean, chip `Menunggu sinkron` muncul
- [ ] Reload di tengah jalan: antrean dan pantangan tetap ada (localStorage)
- [ ] Auditor: verifikasi rantai utuh → PASS; buka rantai yang terputus → FAIL + nomor baris

## 6. Yang dilarang

- Field nama siswa di mana pun (P4).
- Skor/nilai yang terlihat final padahal asumsi (pakai label `OPEN-QUESTION`).
- Klaim "tamper-proof" untuk hash chain (mendeteksi, bukan mencegah).
- Tombol yang tidak melakukan apa-apa. Setiap tombol harus mengubah state yang terlihat.
- Duplikat token warna/font dari `docs/design-system/00-MASTER.md` — pakai yang sudah ada.
- Menempel output `ui-ux-pro-max` mentah yang menyebut CDN/Tailwind/GSAP/React — terjemahkan ke stack lokal.

## 7. Verifikasi sendiri sebelum selesai

Terapkan `verification-methodology`: setiap baris di bawah adalah kriteria pass/fail, bukan saran.

1. `rg -n "fetch\(|XMLHttpRequest|WebSocket|http://|https://" *.js *.html` → **harus kosong** (nol jaringan terbukti, bukan janji).
2. Buka via `python3 -m http.server`, klik semua 25 layar, selesaikan 7 alur di §5 (alur 0 lebih dulu).
3. Tab keyboard dari awal sampai akhir: fokus selalu terlihat, tidak ada jebakan fokus.
4. Matikan internet, ulangi alur guru: semua tetap jalan.
5. `node --check` setiap file `.js`.
6. Bandingkan token warna/font dengan `docs/design-system/00-MASTER.md`: tidak ada duplikat, tidak ada nilai baru yang tidak tercatat.
7. Sebutkan di laporan akhir: skill mana yang dimuat, query apa yang dijalankan ke `ui-ux-pro-max`, dan hasil mana yang **ditolak** (dengan alasan) — output yang ditolak tanpa catatan dianggap diterima.
8. Tabel pemetaan **nomor prompt (1–25) → layar di `mockup/` (`01..30`)**. Setiap nomor prompt wajib menunjuk tepat satu layar yang sudah ada atau yang baru dibuat. Nomor tanpa pasangan = pekerjaan belum selesai.
