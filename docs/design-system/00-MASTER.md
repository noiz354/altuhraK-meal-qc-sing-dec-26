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

Palet dari skill, dengan **dua koreksi** hasil pengukuran kontras.

| Peran | Hex | Token CSS | Kontras terukur |
|---|---|---|---|
| Primary | `#2563EB` | `--primary` | 5.17:1 dengan `#FFFFFF` ✓ |
| On primary | `#FFFFFF` | `--on-primary` | — |
| Secondary | `#3B82F6` | `--secondary` | — |
| Accent / CTA | `#EA580C` | `--accent` | 5.9:1 dengan `#000000` ✓ |
| On accent | `#000000` | `--on-accent` | — |
| Background | `#F8FAFC` | `--bg` | — |
| Foreground | `#1E293B` | `--fg` | 13.98:1 di `--bg` ✓ |
| Card | `#FFFFFF` | `--card` | — |
| Muted | `#E9EFF8` | `--muted` | — |
| Muted foreground | `#475569` | `--muted-fg` | 7.58:1 di `--card` ✓ |
| Border | `#E2E8F0` | `--border` | garis, bukan teks |
| Ring fokus | `#2563EB` | `--ring` | 4.94:1 di `--bg` ✓ |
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

## 11. Yang belum diputuskan

| # | Pertanyaan | Memblokir |
|---|---|---|
| 1 | Ambang "belum di-ACK dalam N menit" untuk eskalasi | Stepper §6.9 |
| 2 | Apakah `ompreng_id` manual atau turunan `(sekolah, tanggal, urut)` | Layar SC01 |
| 3 | ~~`localStorage` 5 MB cukup untuk berapa foto?~~ **TERJAWAB**: tidak cukup (0,75 foto). SC04 memakai **IndexedDB**. | — |
| 4 | Nama siswa untuk alergi: pseudonim vs amandemen P4 | Layar SC05 (lihat K4) |
| 5 | Ambang skor QC (D2) | Chip PASS/WARN/FAIL |
