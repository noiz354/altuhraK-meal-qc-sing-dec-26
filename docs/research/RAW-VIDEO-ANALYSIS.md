# Analisa 37 Video `docs/archive/raw` — Transkrip + Pola UI/UX

Diekstrak 27 Nov 2026 dari 3 ZIP WhatsApp (26 Nov, 20.31–20.37). Melanjutkan
`RAW-SOURCES-STUDY-PLAN.md` Fase S3: **semua 37 video ditranskripsi**, bukan sampel.
Pengukuran hex/tipografi dan tonton penuh 1 fps: lihat `RAW-MEDIA-MEASUREMENTS.md`.

## 1. Metode & angka

| Hal | Nilai |
|---|---|
| Video | 37, total 679,4 dtk (5,6–98,8 dtk) |
| STT | `whisper-large-v3-turbo` via Vultr, 37/37 sukses, billing **695 dtk** (dibulatkan per file) |
| Punya ucapan bermakna | **10/37**; hanya **6** yang benar-benar membahas UI/UX (sisanya lirik lagu) |
| Visual | 4 frame/video (12/37/62/87% durasi) → `sheets/video-frames/page-01..07.jpg` |
| Transkrip mentah | `transcripts.json`; bentuk tabel: `TRANSCRIPTS.md` |
| Kualitas STT | 1 halusinasi pada audio musik (`8.36.12 PM (1)` → kata "Intro" berulang); 27 video hanya musik/ucapan tak jelas |

**Konfirmasi temuan sebelumnya:** tidak ada satu pun video yang menampilkan dapur MBG, ompreng,
siswa, atau operasi lapangan. Isinya referensi desain, tutorial web, e-commerce, dashboard, dan
hiburan. Jangan dipakai sebagai bukti/ kalibrasi F01–F10.

## 2. Klasifikasi 37 video

`Pakai?` = ada pola yang layak diadopsi (✓) atau tidak (—). Sumber waktu: 26 Nov 2026.

| # | Video | Dtk | Isi visual | Audio | Pola | Pakai? |
|---|---|---|---|---|---|---|
| 1 | 8.31.32 | 7,9 | Presentasi web fashion "$1,500 brief"; hero split-screen, produk di rak | musik | Hero web showcase | — |
| 2 | 8.32.44 | 15,9 | Situs/ app restoran: kartu hidangan, panel pesanan, CTA oranye | lirik | Menu grid + panel detail | ✓ |
| 3 | 8.32.59 | 17,2 | Produk fashion "Velvet" di HP; bottom sheet detail + pilih warna | lirik | Bottom sheet produk | ✓ |
| 4 | 8.34.34 (1) | 18,6 | Alur bayar: kartu, konfirmasi, layar sukses centang hijau $1,250 | — | Konfirmasi + sukses | ✓ |
| 5 | 8.34.34 | 14,1 | Katalog → varian warna → keranjang → ringkasan pesanan | — | Varian + ringkasan | ✓ |
| 6 | 8.34.35 | 6,5 | Cari dengan keyboard, hasil, halaman produk sepatu | — | Search → detail | ✓ |
| 7 | 8.34.39 | 9,5 | Home screen iOS: widget, ikon kustom | musik | — | — |
| 8 | 8.35.05 | 21,7 | Teori warna 60/30/10 (Graphite, Navy, Cream) + situs lampu | narasi | Proporsi warna | ✓ |
| 9 | 8.35.13 | 18,4 | Dashboard karbon hijau: peta, kartu metrik, versi HP | — | Peta + metrik | ✓ |
| 10 | 8.35.32 | 9,7 | Foto galeri: pinch/zoom, gambar melayang | — | Gestur foto | — |
| 11 | 8.35.38 | 16,4 | Dashboard analitik: chart, donat "Popular Repeats", parallax | — | Data-viz | ✓ |
| 12 | 8.35.39 (1) | 8,7 | Potongan cepat: dashboard, scan, halaman produk | — | — | — |
| 13 | 8.35.39 | 10,5 | Dashboard restoran desktop: kartu KPI, tren, tabel | — | Ringkasan atas, detail bawah | ✓ |
| 14 | 8.35.42 | 49,6 | Walkthrough desain web: ilustrasi hand-drawn, tipografi besar, label seksi (font, color, animation, usability) | "thank you" | Editorial storytelling | — |
| 15 | 8.36.05 | 8,3 | Galeri komponen: layar Notifications (label Jepang) | musik | Daftar notifikasi | ✓ |
| 16 | 8.36.06 (1) | 8,0 | "Change one number": slider radius/shadow/spacing | musik | Tweak parameter | — |
| 17 | 8.36.06 (2) | 10,1 | Galeri "Text Field" dark: default/focus/error/disabled | musik | State input | ✓ |
| 18 | 8.36.06 | 5,6 | Galeri "Notifications" dark: toast, banner, badge | musik | State notifikasi | ✓ |
| 19 | 8.36.11 | 13,3 | Galeri "Side Drawer": kiri/kanan, modal, nested | musik | Drawer | ✓ |
| 20 | 8.36.12 (1) | 10,6 | Galeri "Tab Bar" light: 2–5 item, aktif, badge | halusinasi STT | Tab bar | — |
| 21 | 8.36.12 (2) | 12,0 | Galeri "Button" light: primary, disabled, icon, toggle | musik | State tombol | ✓ |
| 22 | 8.36.12 | 7,3 | Tabel padat ala admin (teks Jepang), filter | musik | Tabel padat | — |
| 23 | 8.36.13 | 10,0 | "Dashboard" glassmorphism: kartu, grafik, sidebar | musik | Glass card | — |
| 24 | 8.36.14 | 18,8 | Produk fashion + bottom sheet "add to bag", toast sukses | musik | Sheet + toast | ✓ |
| 25 | 8.36.15 | 20,0 | Build hero coffee shop: hijau emerald, galeri diagonal, hover | narasi prompt | Prompt → UI | — |
| 26 | 8.36.21 | 9,8 | Ulangan hero coffee (versi pendek) | narasi | Prompt → UI | — |
| 27 | 8.36.31 (1) | 14,9 | "Make your website look expensive": kartu kaca touchable | musik | Glass surface | — |
| 28 | 8.36.31 | 98,8 | Studi kasus situs bakery: mochi stretch, cookie anatomy, harga, CTA | narasi | Scroll storytelling | ✓ |
| 29 | 8.36.32 (1) | 10,0 | "Glassy Dashboard" +43: kartu, chart, breakdown | musik | Glass dashboard | — |
| 30 | 8.36.32 (2) | 25,2 | "See the storm before it hits": dashboard cuaca gradien | musik | Alert-first card | ✓ |
| 31 | 8.36.32 | 14,1 | Halaman produk kopi: "Shake up your ritual" | lirik | Hero produk | — |
| 32 | 8.36.49 | 24,7 | Situs furnitur: hero, promise, free lotion, footer; sticky | narasi | Section 40/60, sticky footer | ✓ |
| 33 | 8.37.00 | 32,6 | 5 resource: ReactBits, Watermelon UI, KokonutUI, Apache ECharts | narasi | Katalog library | ✓ |
| 34 | 8.37.11 | 50,2 | Tips konsistensi wajah pada image generation | narasi | — | — |
| 35 | 8.37.18 | 7,1 | Portofolio arsitektur (label Portugis): grid proyek + lightbox | "terima kasih" | Grid → lightbox | — |
| 36 | 8.37.19 | 30,6 | Landing "AI agents" ungu, blob, diagram alur | lirik | Landing AI | — |
| 37 | 8.37.21 | 12,7 | Dashboard gelap: chart merah, tabel, filter | "thank you" | Dark dashboard | — |

**Ringkasan klaster (37):** galeri komponen mobile **8** (≈60 dtk) · e-commerce/checkout **6** ·
dashboard & data-viz **8** · landing/portofolio web **10** · motion/gestur **2** · prinsip warna **1** ·
katalog resource UI **1** · tidak relevan (AI face) **1**.
Dominasi warna: hitam/putih + satu aksen; padat teks Jepang pada galeri komponen.

## 3. Yang layak diadopsi (maks 5, sesuai `ponytail`)

| # | Pola | Bukti video | Terapkan di | Catatan |
|---|---|---|---|---|
| A1 | **Bottom sheet + 1 tombol primer besar + layar sukses** | 8.32.59, 8.34.34 (1), 8.36.14 | Konfirmasi serah terima (Sopir), tambah bukti (Dapur) | Tombol ≥64 px sesuai PDF v1.1; sheet, bukan pop-up |
| A2 | **State komponen eksplisit**: default/focus/error/disabled, skeleton, toast, empty | 8.36.06 (2), 8.36.06, 8.36.12 (2) | Semua layar; isi §7 "State" di Rancangan UI | Belum ada di repo; ini yang paling menutup celah |
| A3 | **Ringkasan dulu, detail kemudian**: KPI di atas, tren, tabel di bawah; alert di paling atas | 8.35.39, 8.37.21, 8.36.32 (2) | Web Dapur (owner & dispatcher) | Sudah tertulis di PDF; video memberi contoh konkret |
| A4 | **Proporsi warna 60/30/10 + warna status selalu dengan teks/ikon** | 8.35.05 | Token `DESIGN-SYSTEM-KITCHEN-QC.md` | Sudah selaras dengan PDF; tidak perlu token baru |
| A5 | **Motion hemat**: stagger 80–120 ms hanya untuk hero/ringkasan, sticky footer, accordion pertama terbuka | 8.36.49, 8.36.31 | Web owner, bukan app dapur | Wajib hormati `prefers-reduced-motion` |

**Jangan diadopsi:** hero 3D/galeri diagonal (8.36.15), glassmorphism berlebihan (8.36.13/8.36.32 (1)),
custom cursor & hover dekoratif (8.36.31 (1)), tab bar 5 item untuk app dapur (8.36.12 (1)) —
bertentangan dengan aturan PDF "satu tindakan utama per layar", tabel padat di HP (8.36.12),
dark mode toggle (kontras dapur terang).

```mermaid
flowchart LR
  V["37 video<br/>679 dtk"] --> C1["Galeri komponen<br/>8 video"]
  V --> C2["E-commerce/checkout<br/>6 video"]
  V --> C3["Dashboard/data-viz<br/>8 video"]
  V --> C4["Landing & portofolio<br/>10 video"]
  V --> C5["Motion/gestur<br/>2 video"]
  V --> C6["Prinsip & resource<br/>2 video"]
  V --> C7["Tidak relevan<br/>1 video"]
  C1 --> A2["A2 state komponen"]
  C2 --> A1["A1 sheet + sukses"]
  C3 --> A3["A3 ringkasan dulu"]
  C6 --> A4["A4 palette 60/30/10"]
  C4 --> A5["A5 motion hemat"]
  C7 --> X["Buang"]
```

## 4. Batasan bukti

- Frame 132 px: cukup untuk layout/komponen, **tidak** untuk tipografi atau detail warna. Jika A1–A5
  diadopsi, buka video aslinya (bukan sheet).
- 27/37 video tanpa narasi; analisis visual di atas dari 4 frame/video, bisa melewatkan state di
  antaranya. Tidak ada klaim soal isi yang tidak terlihat di frame/transkrip.
- Transkrip lagu/kreator tetap milik pihak ketiga; jangan kutip di deck publik.
