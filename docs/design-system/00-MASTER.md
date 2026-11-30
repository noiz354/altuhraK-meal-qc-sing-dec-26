# 00 — MASTER Design System: Meal QC

Tanggal: 2026-11-27 · Folder: `docs/design-system/` · Sumber: skill `ui-ux-pro-max` (mode `--design-system` + domain `ux`/`typography`/`chart`/`icons`)

Dokumen ini adalah **sumber kebenaran visual** untuk seluruh fitur Meal QC. Turunannya:

| File | Isi |
|---|---|
| `00-MASTER.md` (ini) | Token, tipografi, komponen, motion, aksesibilitas |
| `01-FITUR-DAN-LAYAR.md` | 16 layar untuk 14 fitur + alur mermaid |
| `mockup.html` | Mockup mandiri, tanpa dependensi eksternal |

## 0. Yang terverifikasi vs yang tidak

Skill `ui-ux-pro-max` dijalankan dengan perintah nyata. Hasilnya tidak semuanya bisa dipakai — ini pemisahannya.

| Hasil skill | Status | Alasan |
|---|---|---|
| Style **Minimalism & Swiss Style** | **DIPAKAI** | Sama untuk dua query berbeda → cocok, bukan kebetulan |
| Dials variance 3 / motion 2 / density 8 | **DIPAKAI** | Cocok untuk konsol operasional padat |
| Palet warna (primary `#2563EB`, accent `#EA580C`) | **DIPAKAI** | Diverifikasi kontras manual, 2 nilai dikoreksi |
| Tipografi **Fira Code + Fira Sans** | **DIPAKAI** | Pairing "Dashboard Data", muncul 2× |
| Aturan UX: Touch Target, Loading, Table, Live Badge | **DIPAKAI** | Kutipan langsung, severity High |
| Chart: **Bar Chart** untuk perbandingan kategori | **DIPAKAI** | `risk:low`, aksesibel |
| Ikon **Phosphor** (`warning-circle`, `bell`) | **DIPAKAI** | Ada `aria-hidden` / text alternative guidance |
| Pattern **"Hero + Features + CTA"** | **DITOLAK** | Muncul **identik** untuk query `"school meal quality control..."` dan `"field data collection..."` → default tetap, bukan hasil pencocokan. Pola landing page tidak berlaku untuk aplikasi operasional. |
| `--domain product` query `"food quality inspection"` | **0 hasil** | Tidak ada padanan produk di database |
| `--domain ux` query `"escalation alert acknowledgement"` | **0 hasil** | Tidak ada guideline eskalasi |
| `--domain ux` query `"waste measurement chart"` | **0 hasil** | Tidak ada guideline pengukuran sisa |

Perintah yang dijalankan:

```bash
S=~/komar.indonesia/.agents/skills/ui-ux-pro-max/scripts/search.py
python3 $S "school meal quality control field operations dashboard offline" \
  --design-system --variance 3 --motion 2 --density 8 -p "Meal QC" -f markdown
python3 $S "dashboard data analytics" --domain typography -n 2
python3 $S "touch target" --domain ux -n 2
python3 $S "comparison bar ranking" --domain chart -n 1
python3 $S "status alert sync queue" --domain icons -n 4
```

## 1. Dial

| Dial | Nilai | Konsekuensi desain |
|---|---|---|
| Variance | **3/10** — Centered / Minimal | Fokus ke bukti, bukan dekorasi. Tidak ada gradien, ilustrasi, atau hero. |
| Motion | **2/10** — Subtle | Transisi 200–250 ms. Hormati `prefers-reduced-motion`. |
| Density | **8/10** — Dense / Dashboard | Baris tabel 36 px, label 12 px, target sentuh tetap 44 px. |

## 2. Gaya

**Minimalism & Swiss Style.** Grid, kontras tinggi, tanpa ornamen.

| Aspek | Nilai dari skill |
|---|---|
| Keywords | clean, simple, spacious, functional, white space, high contrast, geometric, sans-serif, grid-based, essential |
| Performance | `cost:low`, `drivers:none` |
| Accessibility | `risk:low`; wajib contrast-text-4.5, keyboard, visible-focus, reduced-motion |
| Key effects | Hover halus 200–250 ms, transisi mulus, hierarki tipe jelas, tanpa shadow kompleks |

**Anti-pattern yang dilarang** (dari tabel prioritas skill):

- Emoji sebagai ikon → wajib SVG
- Menghapus focus ring
- Tombol ikon tanpa label aksesibel
- Hanya mengandalkan hover
- Placeholder sebagai satu-satunya label
- Teks body < 12 px
- Satu durasi untuk semua transisi

## 3. Token warna

**Tema banner (2026-11-29)** menggantikan palet biru/oranye dari skill supaya aplikasi selaras
dengan banner Grand Finale. Hex brand diukur dari piksel banner; analisis dan semua rasio di
`docs/research/REFERENSI-UI-UX-BANNER.md` §2. Palet lama (`#2563EB` / `#EA580C`) tidak dipakai lagi.

**DESIGN.md v1.0.0 (2026-11-30, `docs/design-system/DESIGN.md`) menggantikan tema banner di 7 PWA.**
Token baru (`--bg-canvas`, `--status-ok`, `--gradient-spectral`, kelas `.tag`/`.hud-overlay`/`.scanline`)
disimpan satu sumber di `frontend/design-tokens.css` dan disalin ke `frontend/*/src/design-tokens.css`
(`scripts/sync_pwa_shared.py --check` menjaga identik). Nama token lama (`--primary`, `--pass-bg`,
`--fail-fg`, `--bg`, `--card`) dipertahankan agar 7 `App.jsx` tidak berubah; nilainya kini OKLCH
emerald gelap DESIGN.md §2.1. Perubahan ini hanya menyentuh 7 PWA; mockup tetap tema banner
sampai diperbarui terpisah (lihat work log `2026-11-30-design-md-pwa.md` §6).

| Peran | Hex | Token CSS | Kontras terukur |
|---|---|---|---|
| Primary | `#0B5D45` | `--primary` | 7.88:1 dengan `#FFFFFF` ✓ |
| On primary | `#FFFFFF` | `--on-primary` | — |
| Primary soft | `#E7F3EE` | `--primary-soft` | `--primary` di atasnya 6.92:1 ✓ |
| Secondary / accent ink | `#0E6B4F` | `--secondary`, `--accent-ink` | 6.49:1 di `#FFFFFF` ✓ — teks/garis “aksen” di permukaan terang |
| Accent / CTA (neon banner) | `#4ADE80` | `--accent` | 8.5:1 dengan `--on-accent` ✓ — **bukan** untuk teks di permukaan terang |
| On accent | `#052E1F` | `--on-accent` | — |
| Brand 800 (latar banner) | `#07362A` | `--brand-800` | `#FFFFFF` 13.37:1, neon 7.68:1 ✓ |
| Brand 900 | `#031E18` | `--brand-900` | gradien header/sidebar |
| Brand 700 / garis | `#094334` / `#397C5B` | `--brand-700` / `--brand-line` | permukaan & garis di area gelap |
| On dark muted | `#A7C4B8` | `--on-dark-muted` | 7.15:1 di `--brand-800` ✓ |
| Background | `#F6FAF8` | `--bg` | — |
| Foreground | `#16302A` | `--fg` | 13.39:1 di `--bg` ✓ |
| Card | `#FFFFFF` | `--card` | — |
| Muted | `#EAF2EE` | `--muted` | — |
| Muted foreground | `#4B635B` | `--muted-fg` | 6.49:1 di `--card` ✓ |
| Border | `#DCE6E1` | `--border` | garis, bukan teks |
| Ring fokus | `#0B5D45` | `--ring` | 7.48:1 di `--bg` ✓ (di area gelap: `--accent`) |
| Destructive | `#DC2626` | `--destructive` | 4.83:1 dengan `#FFFFFF` ✓ |

### Status (permukaan + teks)

| Status | Permukaan | Teks | Kontras | Catatan |
|---|---|---|---|---|
| PASS | `#DCFCE7` | `#15803D` | 4.57:1 ✓ | |
| WARN | `#FEF3C7` | `#B45309` | 4.51:1 ✓ | pas di ambang, jangan diturunkan |
| FAIL | `#FEE2E2` | `#B91C1C` | **5.3:1 ✓** | **koreksi**: skill/`DESIGN-SYSTEM-KITCHEN-QC.md` memakai `#DC2626` = 3.95:1 → **gagal** 4.5:1 |
| INFO | `#E0F2FE` | `#1E293B` | 12.75:1 ✓ | |

### Hint & placeholder — koreksi kedua

| Peran | Lama | Kontras | Baru | Kontras |
|---|---|---|---|---|
| Hint / placeholder | `#94A3B8` | **2.56:1 GAGAL** | `#64748B` | 4.76:1 ✓ |

`#94A3B8` hanya boleh untuk ikon dekoratif dan garis, **tidak** untuk teks apa pun.

### Aturan warna

1. **Jangan pernah** menyampaikan status hanya dengan warna (skill `chart`: "never encode category solely by bar color"). Selalu ada teks atau bentuk.
2. Status FAIL memakai `#B91C1C`, bukan `#DC2626`, untuk teks di atas permukaan merah muda.
3. Hex mentah dilarang di komponen; pakai token.
4. Neon `--accent` hanya sebagai isi (dengan teks `--on-accent`) atau aksen di permukaan gelap `--brand-*`. Di permukaan terang, teks/garis/fokus aksen memakai `--accent-ink`.
5. Primer hijau ≠ PASS: status tetap memakai `--pass-*` + teks/ikon, tidak cukup dengan warna hijau saja (aturan 1).

## 4. Tipografi

Pairing **Dashboard Data**: Fira Code (mono) + Fira Sans (sans). Mood: dashboard, data, analytics, code, technical, precise.

```css
--font-sans: 'Fira Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
--font-mono: 'Fira Code', 'JetBrains Mono', ui-monospace, 'SF Mono', monospace;
```

> Font **tidak** dimuat dari CDN. Mockup memakai stack dengan fallback sistem supaya tetap mandiri. Kalau font final dipakai, host sendiri sebagai `.woff2`.

| Peran | Ukuran / bobot | Font | Pemakaian |
|---|---|---|---|
| H1 layar | 24 / 700 | sans | Judul layar owner |
| H2 seksi | 16 / 600 | sans | Judul kartu |
| H3 | 15 / 700 | sans | Sub-judul dalam kartu |
| Body | 14 / 400, line-height 1.5 | sans | Teks isi |
| Label | 12 / 600 | sans | Label field, header tabel |
| Bantahan | 12 / 400 | sans | Hint, advisory |
| Mono | 13 / 600 | mono | ID batch, hash, kode galat, metrik |

Aturan: body tidak pernah < 12 px (skill: "Text < 12px body" = anti-pattern). Angka metrik selalu mono supaya sejajar kolom.

## 5. Spasi, radius, elevasi

Skala 4 px: `4, 8, 12, 16, 24, 32, 48`.

| Elemen | Radius | Catatan |
|---|---|---|
| Kartu | 12 px | border 1 px `--border` |
| Kontrol (tombol, field, chip) | 8 px | |
| Pill status | 999 px | |

**Tanpa shadow kompleks.** Satu-satunya bayangan: `0 1px 2px rgba(15,23,42,.06)` untuk sheet/modal. Skill menyebut "sharp shadows if any".

Target sentuh: **44 pt iOS / 48 dp Android / 24 CSS px web** (skill `ux`, severity High). Jarak antar target ≥ 8 px.

## 6. Komponen

### 6.1 App bar
Tinggi 60 px. Judul 15/700, subtitle 12/400. Tetap di safe area atas (`env(safe-area-inset-top)`).

### 6.2 Bottom nav
Maksimum **5 slot** (skill `ux`: "Bottom nav ≤5"). Untuk guru yang memegang banyak peran, slot berubah menurut peran aktif — bukan menambah slot.

### 6.3 Tombol

| Varian | Latar | Teks | Tinggi |
|---|---|---|---|
| Primer | `--primary` | `--on-primary` | 44 px |
| Sekunder | transparan, border 1 px | `--fg` | 44 px |
| Destruktif | `--destructive` | `#FFFFFF` | 44 px |
| CTA aksen | `--accent` | `--on-accent` | 44 px |

Fokus: `outline: 2px solid var(--ring); outline-offset: 2px`. **Jangan pernah** `outline: none`.

### 6.4 Field
Label 12/600 **selalu terlihat** di atas kontrol (skill: placeholder-only label = anti-pattern). Kontrol 44 px. Hint 12/400 `#64748B` di bawah. Pesan galat **di dekat field**, bukan hanya di atas form.

### 6.5 Chip status
Pill, 12/600, teks + titik bentuk. Varian: PASS, WARN, FAIL, `OPEN-QUESTION (D<n>)`, `SINKRON`, `MENUNGGU SINKRON`, `GAGAL`.

Badge yang berubah async (jumlah antrean) wajib `role="status" aria-atomic="true"` dengan teks bermakna — bukan angka telanjang (skill `ux`, "Contextual Live Badge Updates").

### 6.6 Kartu bukti
Radius 12, border 1 px, padding 12. Isi minimum: foto, verdict chip, confidence, model, `prompt_version`, tombol aksi.

### 6.7 Tabel
Header `--muted`, baris 36 px, zebra. Di layar sempit: `overflow-x: auto` (skill `ux`: "Table Handling"). Kolom angka rata kanan, font mono.

### 6.8 Baris antrean offline

| Kolom | Isi |
|---|---|
| Status | chip `MENUNGGU SINKRON` / `SINKRON` / `GAGAL` |
| Bukti | thumbnail + jumlah foto |
| Percobaan | `retry 1/2` |
| Aksi | `Coba lagi` (44 px) |

### 6.9 Banner alert + eskalasi

Tiga tingkat, warna berbeda, **selalu** dengan label teks:

| Tingkat | Warna | Label |
|---|---|---|
| INFO | `#E0F2FE` | `Info` |
| WARN | `#FEF3C7` | `Perlu tindakan` |
| CRITICAL | `#FEE2E2` + border `#B91C1C` | `ALERT KERACUNAN` |

Eskalasi ditampilkan sebagai **stepper** 3 langkah: `Terkirim` → `Menunggu ACK (n menit)` → `Eskalasi ke <peran>`. Langkah aktif ditandai teks + ikon, bukan warna saja.

### 6.10 Blok verifikasi hash chain
Menampilkan: `record_id`, `hash` (mono, dipotong 12+…), `prev_hash`, status `Rantai utuh` / `Rantai terputus di baris <id>`. Tombol `Verifikasi ulang`.

### 6.11 Pemilih kuadran Q1–Q4
Empat kotak 2×2, tiap kotak: label kuadran, persentase sisa (mono), chip status. Bisa dioperasikan keyboard (arrow), bukan hanya klik.

### 6.12 Empty / loading / error

| Keadaan | Tampilan |
|---|---|
| Kosong | Ikon + satu kalimat + satu aksi utama |
| Memuat | Skeleton dengan `aria-busy="true"`, **bukan** spinner berkedip (skill: "Flickering spinner" = anti-pattern) |
| Galat | Pesan dekat sumber + `Coba lagi` |

## 7. Motion

Motion 2/10. Hanya transisi yang membawa makna.

| Kejadian | Durasi | Easing |
|---|---|---|
| Hover / fokus | 150–200 ms | `ease-out` |
| Buka sheet/modal | 250 ms | `cubic-bezier(.2,0,0,1)` |
| Munculnya baris antrean baru | 300 ms, geser 8 px | `power1.out` |
| Perubahan chip status | 200 ms | `ease-out` |

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

Jangan animasikan `width`/`height` (skill: layout thrashing). Jangan satu durasi untuk semua.

## 8. Ikon

Library **Phosphor** (dari skill). Ukuran 20 px default, 24 px untuk aksi utama.

| Kebutuhan | Ikon |
|---|---|
| Peringatan / notice | `warning-circle` |
| Notifikasi / alert | `bell` |

Aturan (kutipan skill):
- Dekoratif di samping teks terlihat → `aria-hidden="true"`
- Bermakna tanpa teks pendamping → sediakan teks alternatif
- Di dalam kontrol interaktif → kontrol punya nama aksesibel

**Emoji dilarang sebagai ikon.**

## 9. Checklist sebelum serah

| # | Periksa | Cara |
|---|---|---|
| 1 | Tidak ada emoji sebagai ikon | `rg -n '[\x{1F300}-\x{1FAFF}]'` kosong |
| 2 | Semua target sentuh ≥ 44 px | ukur di DevTools |
| 3 | Focus ring terlihat di semua kontrol | Tab melalui layar |
| 4 | Kontras teks ≥ 4.5:1 | hitung pasangan token, bukan perkiraan |
| 5 | Status tidak hanya warna | ada teks/bentuk |
| 6 | Label field selalu terlihat | tidak ada placeholder-only |
| 7 | Badge async punya `role="status"` | inspeksi DOM |
| 8 | `prefers-reduced-motion` dihormati | set di OS, ulang animasi |
| 9 | Tabel lebar `overflow-x: auto` | layar 360 px |
| 10 | Font tidak dari CDN | `rg 'fonts.googleapis'` kosong |
| 11 | Bahasa id-ID di seluruh teks | tinjau manual |
| 12 | Kalimat advisory tampil bersama hasil AI | layar D01 |

## 10. Aturan produk yang mengikat desain

Dari `docs/00-CONSTITUTION.md` dan audit mindmap — bukan preferensi visual:

| Aturan | Sumber | Konsekuensi UI |
|---|---|---|
| Output AI **advisory** | P4 | Setiap hasil AI menampilkan: `Hasil AI bersifat advisory. Verifikasi petugas sebelum dipakai.` |
| Tanpa nama/wajah siswa | P4, K4 | Form pantangan memakai `siswa_ref`, bukan nama. Mockup menampilkan pseudonim. |
| Retensi foto 30 hari | P4 | Tampilkan tanggal kedaluwarsa di kartu bukti |
| `OPEN-QUESTION (D<n>)` bukan angka | P5 | Angka yang belum diputuskan tampil sebagai label, tidak pernah angka final |
| Bahasa id-ID | P6 | Semua label; istilah teknis boleh Inggris |
| Offline-first | mindmap `pending sync` | Antrean selalu terlihat, tidak disembunyikan di menu |

## 10a. Teks antarmuka & konsistensi komponen (2026-11-30)

Pengguna Meal QC adalah petugas dapur, guru, sopir, dan owner, bukan developer.

| Aturan | Contoh salah | Contoh benar |
|---|---|---|
| Tanpa em-dash/en-dash di teks yang tampil | `Terima ompreng — SC01` | `Terima ompreng` |
| Nilai kosong ditulis `-` | `Selisih: —` | `Selisih: -` |
| Tanpa istilah pemrograman atau kode internal | `Reset demo (localStorage)`, `F01 BUILD`, `siswa_ref`, `POST /v1/...`, `ACK`, `flag` | `Ulang data contoh`, `Siap`, `Kode siswa`, `dikonfirmasi`, `sakelar` |
| Status hasil AI dalam bahasa Indonesia | `WARN`, `PASS`, `FAIL` | `Perlu perhatian`, `Aman`, `Tidak lolos` |
| Tanpa sinyal, bukan offline/sinkron | `Offline · menunggu sinkron` | `Tanpa sinyal · menunggu dikirim` |
| Input file tidak memakai tombol bawaan browser | `Choose File · No file chosen` | tombol `Pilih foto dari galeri` |

Komponen (mockup + 4 PWA):

- Tombol, input, select: tinggi **44 px** (layar HP **48 px**), radius 10 px, font 14 px. Tidak ada tombol dengan tinggi berbeda dalam satu alur.
- Pilihan kartu (Utuh/Sebagian/Rusak, Q1-Q4) mengisi kolom penuh, tinggi 56 px, sejajar tepi field.
- Ritme jarak di dalam kartu: **14 px** antar-elemen; tombol bersebelahan berjarak 8 px.
- Scrollbar bertema: thumb `#B9CCC3` (hover `--primary`), sidebar gelap memakai `--brand-line` (hover neon).
- Lebar < 980 px: sidebar jadi satu baris menu yang digeser horizontal; konten langsung terlihat.

## 10b. Logo, sidebar per alur, bahasa (2026-11-30)

- **Logo:** logo tim altuhraK (pohon dalam lingkaran). Logo mark = crop lingkaran pohon + cincin `#C98C4A`;
  aset di `mockup/assets/brand/` dan `frontend/*/public/` (`favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`,
  `logo-mark.png`, PWA `icon-192/512.png` berlatar `--brand-800`).
- **Sidebar:** dikelompokkan per alur kerja: Ringkasan → 1 Perencanaan & pengiriman → 2 Di sekolah → 3 Di dapur →
  4 Keputusan owner → 5 Pengawasan → Supplier & pembayaran → Admin → Uji coba (15 fitur dilipat). Setiap item punya ikon garis 17 px.
- **Bahasa:** pemilih EN/ID di navbar, **bawaan EN**. Sumber teks tetap Indonesia; terjemahan EN di `mockup/i18n.js`
  (kamus + pola). Teks baru wajib ditambahkan ke kamus `D` atau pola `R` di file itu.
- **Bahasa di 4 PWA** (owner, dapur, sekolah, sopir): komponen `LangSwitch` dari `src/i18n.js` (salinan identik di
  tiap aplikasi, dijaga test) + kamus aplikasi di `src/lang.js`. Tanggal mengikuti bahasa (`locale` en-GB / id-ID).
  Teks di `alert()`/`prompt()` wajib dibungkus `t()` karena tidak lewat DOM.
- **Modul bersama PWA:** `frontend/sopir/src/{i18n.js,shell.js}` adalah **satu sumber**; salin ke owner/dapur/sekolah
  dengan `python scripts/sync_pwa_shared.py` (cek: `--check`). `shell.js` berisi `Clock` (jam realtime, zona perangkat)
  dan `AppFooter` (isi sama dengan footer mockup) beserta gayanya.

## 10c. Navbar, jam, footer, laci menu (2026-11-30)

- **Navbar:** judul layar, chip, **jam realtime** (jam:menit:detik, hari + tanggal, zona waktu perangkat:
  WIB/WITA/WIT untuk Indonesia, UTC±n di luar), pemilih bahasa. Format hari/tanggal mengikuti bahasa (en-GB / id-ID).
- **Footer** (semua layar + 4 PWA, menempel di dasar): Team altuhraK · Google Cloud AI Builder Cup 2026
  ("Dibangun dengan ekosistem Google Cloud"; status peringkat lomba **tidak** ditampilkan) · bendera + Indonesia (bendera SVG, bukan emoji, karena Windows tidak merender emoji bendera).
- **≤ 980 px:** sidebar menjadi **laci dari kiri** (lebar min(300px, 86vw)) dengan overlay; dibuka tombol hamburger
  di navbar yang juga menampilkan logo Meal QC. Tutup: X, overlay, Esc, atau memilih menu. Fokus dikunci di laci saat terbuka.
  Navbar 2 baris: [menu][logo][jam][bahasa] / [judul][chip]. ≤ 640 px: tanggal & chip riwayat disembunyikan; ≤ 380 px: logo tanpa teks.
- Pindah layar selalu kembali ke atas halaman.

## 11. Yang belum diputuskan

| # | Pertanyaan | Memblokir |
|---|---|---|
| 1 | Ambang "belum di-ACK dalam N menit" untuk eskalasi | Stepper §6.9 |
| 2 | Apakah `ompreng_id` manual atau turunan `(sekolah, tanggal, urut)` | Layar SC01 |
| 3 | ~~`localStorage` 5 MB cukup untuk berapa foto?~~ **TERJAWAB**: tidak cukup (0,75 foto). SC04 memakai **IndexedDB**. | — |
| 4 | Nama siswa untuk alergi: pseudonim vs amandemen P4 | Layar SC05 (lihat K4) |
| 5 | Ambang skor QC (D2) | Chip PASS/WARN/FAIL |
