# Referensi UI/UX → tema banner Meal QC (Pengiriman & Penjadwalan)

Tanggal: 2026-11-29 · Sumber: folder lokal `C:\laragon\www\altuhraK-meal-qc-reference-ui-ux`
(tidak di-commit, 127 MB) · Dasar riset: `13-Riset-Menu-Realokasi-Rute-FoodWaste-Siswa.pdf`
(§4 rute, §6 ompreng tidak kembali) · Work log: `docs/work/2026-11-29-tema-banner-pengiriman-jadwal.md`

## 1. Inventaris yang dianalisis

| Kelompok | Jumlah | Isi | Relevansi |
|---|---|---|---|
| Banner `Mini-X-Banner-A3-30x40-Meal-QC-preview.png` + `hero-crop.jpg` + `flow-strip.jpg` | 3 | Identitas visual tim untuk Grand Finale: latar hijau tua, aksen hijau neon, kartu alur 01 Supply → 05 Trace to supplier | **Sumber warna primer** (§2) + pola kartu alur |
| `Image/*.jpeg` (tangkapan layar Instagram `ui_motion_prompts`) | 55 dari 62 | Katalog micro-interaction: Progress Steps (Order Tracking, Checkout Icons, Bead Line), Bottom Sheet, Date Picker (week strip), Pagination, Number Counter, Segmented Control, Skeleton Loading, Swipe to Delete, Toast/Dialog, Input Error, Tab Bar, Side Drawer, Switch, PIN, Copy to Clipboard | Pola interaksi aplikasi sopir dan layar jadwal |
| `Image/*.jpeg` lain | 7 | Kalender mingguan (Spline “One Design System”, Januari 2026), dashboard absensi, halaman produk e-commerce, poster “Caching Strategies”, poster ML tabular | Kalender minggu → layar Penjadwalan; sisanya tidak relevan |
| `Video/*.mp4` | 38 | Reel desain: dashboard analytics (oranye/terang dan gelap), alur pembayaran mobile (“Money sent ✓”), katalog UI motion (Text Field, Side Drawer, Tab Bar, Notifications), landing page, dashboard properti, daftar resep | Pola dashboard + konfirmasi sukses; banyak yang konten gaya hidup, tidak relevan |
| PDF riset 13 | 8 hlm | Menu, realokasi, rute, food waste per siswa | §4 dan §6 = kebutuhan Pengiriman & Penjadwalan |

Cara melihat video tanpa ffmpeg: grid `<video>` di browser, 3 frame per video (15/50/85 %).
Satu dari 62 foto (#62) adalah tangkapan layar feed + panggilan video, diabaikan.

## 2. Warna primer dari banner (diukur, bukan ditebak)

Sampel piksel dari `Mini-X-Banner-A3-30x40-Meal-QC-preview.png` (Pillow, 1701×2268):

| Titik banner | Hex terukur | Token baru |
|---|---|---|
| Latar utama | `#07362A` | `--brand-800` |
| Latar bawah (tergelap) | `#031E18` | `--brand-900` |
| Panel kartu alur | `#094334` | `--brand-700` |
| Garis tepi kartu | `#397C5B` | `--brand-line` |
| Pil “Team altuhraK” + teks “from supplier to plate.” | `#4ADE80` | `--accent` (neon) |

Hijau tua banner terlalu gelap untuk tombol di permukaan terang (tampak hitam), jadi tombol
utama memakai satu tingkat di antaranya: **`--primary: #0B5D45`**.

### Kontras (WCAG 2.1, dihitung dengan rumus luminans relatif)

| Pasangan | Rasio | Lolos |
|---|---|---|
| `#FFFFFF` di `--primary #0B5D45` | 7.88:1 | AA + AAA |
| `--primary` di `--bg #F6FAF8` | 7.48:1 | AA |
| `--primary` di `--primary-soft #E7F3EE` | 6.92:1 | AA |
| `--on-accent #052E1F` di `--accent #4ADE80` | 8.50:1 | AA + AAA |
| `--accent #4ADE80` di `--brand-800 #07362A` | 7.68:1 | AA |
| `--on-dark-muted #A7C4B8` di `--brand-800` | 7.15:1 | AA |
| `#FFFFFF` di `--brand-800` | 13.37:1 | AAA |
| `--fg #16302A` di `--bg` | 13.39:1 | AAA |
| `--muted-fg #4B635B` di `#FFFFFF` | 6.49:1 | AA |
| `--accent-ink #0E6B4F` di `#FFFFFF` | 6.49:1 | AA |

Aturan pakai:

1. **Neon `#4ADE80` tidak pernah jadi warna teks/garis di permukaan terang** (kontras ±1.6:1).
   Neon hanya untuk isi tombol CTA (teks `--on-accent`) dan aksen di permukaan gelap.
   Teks/garis/fokus “aksen” di permukaan terang memakai `--accent-ink #0E6B4F`.
2. Status tetap: PASS `#15803D`, WARN `#B45309`, FAIL `#B91C1C`, INFO. Primer hijau ≠ PASS:
   status selalu berpasangan teks + ikon, tidak hanya warna (aturan lama `00-MASTER.md`).
3. “Hold (In Amber)” di banner = `--warn-*` yang sudah ada; tidak menambah warna baru.

## 3. Pola yang diambil vs dibuang

| Pola referensi | Diterapkan di | Alasan |
|---|---|---|
| Hero gelap hijau + teks putih + pil neon (banner) | Header aplikasi sopir, sidebar mockup | Identitas yang sama dengan banner pameran |
| Kartu alur bernomor `01 · SUPPLY` (flow-strip) | Label urutan stop “Stop 1, 2, …” di daftar sopir | Urutan = rute hari itu (riset §4) |
| Progress Steps “Order Tracking” (van melaju di garis) | Detail tugas sopir: garis kemajuan + ikon truk di tahap aktif | Sopir paham posisi dalam alur antar → jemput |
| Date Picker “week strip” + kalender minggu Spline | Layar 19 Penjadwalan: strip 7 hari, slot antar & jemput | Jadwal mingguan F15 terbaca sekilas |
| Bottom Sheet (Stacked/Resize) | Sudah ada di sopir (ConfirmSheet); diberi handle + radius | Konsisten dengan referensi, tanpa animasi baru |
| Payment success “Money sent ✓” | Toast sukses tetap; tidak menambah layar | Cukup, hindari layar ekstra |
| Swipe to Delete, Confetti, Text Effects, 3D flip, Liquid button | **Dibuang** | Mainan visual; berisiko salah tekan untuk sopir di jalan |
| Dashboard analytics oranye/gelap (video) | **Dibuang untuk sekarang** | Owner dashboard di luar lingkup tugas ini |

Motion dibatasi: transisi ≤ 200 ms, dan `prefers-reduced-motion: reduce` mematikan animasi truk.

## 4. Pemetaan ke riset 13 (Pengiriman & Penjadwalan)

| Riset 13 | Kebutuhan UI | Status di tugas ini |
|---|---|---|
| §4 “Aplikasi sopir: urutan stop dari solver, bukti terima dengan geofence 100 m + foto” | Urutan stop bernomor, bukti foto + lokasi | **UI diterapkan** dengan urutan dari `sortTasks()` (prioritas status). Solver VRP belum ada → label “Urutan tugas”, **bukan** “rute optimal” |
| §4 “Fase 2, jemput ompreng kosong: VRP dengan backhaul” | Kelompok “Jemput ompreng” terpisah | Sudah ada di PR #1; diberi warna fase jemput |
| §6.1 Tenggat T1/T2 | Tampilkan tenggat per tugas | **Belum** — T1/T2 masih OPEN (riset §9 butir 4). Tidak ditampilkan supaya tidak mengarang angka |
| §6.3 Rekonsiliasi dikirim vs diterima vs dibalikin | Selisih ompreng terlihat | Sudah ada (`shortfall`) — diberi chip warn |
| F15 jadwal mingguan (layar 19) | Penjadwalan per hari | **Mockup diterapkan**: strip 7 hari dengan slot antar/jemput dari data demo |

## 5. Yang tidak dikerjakan di sini

- Solver rute (OR-Tools/PyVRP) dan matriks jarak: butuh ADR + data koordinat (riset §7 butir 5).
- Tenggat T1/T2 dan event `terlambat_lapor`: menunggu keputusan owner.
- Frontend owner/dapur/sekolah hanya berganti token warna; tata letaknya tidak diubah.
