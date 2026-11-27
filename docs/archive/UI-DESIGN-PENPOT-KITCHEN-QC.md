# UI/UX Design Penpot — Kitchen QC F01–F10

Status: selesai digambar di Penpot MCP. File design `coba-aja`, page `Kitchen QC - UI System`.

> Lanjutan: user journey mobile app + CCTV layout (M01–M25, CAM-01–CAM-08, aturan 2-tap, laporan
> siswa, pengalihan batch, pengantar makanan, video analytics, kompensasi, disiplin, kualitas stok)
> ada di `USER-JOURNEY-MOBILE-CCTV.md` dengan 7 board tambahan (total 18 board).

## Arah visual (dari skill `ui-ux-pro-max`)

Sumber: `~/komar.indonesia/.agents/skills/ui-ux-pro-max/scripts/search.py --design-system`,
query "internal operations console admin dashboard dense data tables forms",
dial `--variance 3 --motion 2 --density 9`, project "Kitchen QC".

| Token | Nilai | Peran |
|---|---|---|
| Primary | `#1E40AF` | Aksen data, tombol utama, navigasi aktif |
| Secondary | `#3B82F6` | Elemen pendukung |
| Accent CTA | `#D97706` | Peringatan operasional, CTA sekunder |
| Destructive | `#DC2626` | Galat, severity tinggi, `OUTBREAK_SUSPECTED`, `BLOCKED` |
| Success | `#15803D` | Badge `PASS` |
| Warning | `#B45309` | Badge `WARN` |
| Background | `#F8FAFC` | Latar board |
| Surface / Card | `#FFFFFF` | Kartu |
| Muted | `#475569` | Teks sekunder |
| Border | `#DBEAFE` | Garis kartu dan tabel |
| Foreground | `#1E3A8A` | Judul dan heading |

Tipografi: **Fira Sans** (tersedia di Penpot). Skala: H1 24/800, H2 16/700, Body 14/400,
label 12/600, bantahan 12/400. Ukuran teks minimal 12 px.

Aturan aksesibilitas yang diterapkan: kontras teks minimal 4.5:1, target sentuh minimal
44 x 44 px, label field selalu terlihat di atas field, pesan galet di dekat field,
tanpa ikon tanpa nama aksesibel, tanpa emoji sebagai ikon, cincin fokus 2 px pada
primary `#1E40AF`.

Gaya: **Minimalism & Swiss Style** (grid, kontras tinggi, tanpa ornamen), motion 2/10
(transisi halus 200–250 ms), density 9/10 untuk konsol operasional.

Skill `hallmark` tidak tersedia di lingkungan ini; pencarian di seluruh root skill dan plugin
hanya menemukan satu penyebutan kata "hallmark" di `pptx/SKILL.md` yang tidak berkaitan
dengan desain UI.

## Board yang digambar

| Board | Posisi | Shape | Fokus |
|---|---|---|---|
| `00 - Design System` | 0, 0 | 94 | Token warna, tipografi, tombol, badge, field, kartu, tabel, strip advisory, aturan aksesibilitas, pola grid |
| `F01 - Cek Foto Dapur` | 1520, 0 | 100 | Unggah bukti foto, verdict `PASS`/`WARN`/`FAIL`, temuan maks 3, status galat, riwayat audit per SPPG |
| `F02 - Tanya Dokumen` | 3040, 0 | 69 | Daftar dokumen, tanya-jawab dengan sitasi, status `no_evidence`, info retrieval |
| `F03 - Log Suara Dapur` | 4560, 0 | 99 | Rekam log, log terstruktur, konfirmasi TTS, eskalasi kesehatan, riwayat |
| `F04 - Faktur Supplier` | 6080, 0 | 97 | Unggah nota, tabel item OCR, flag kontrak, ringkasan, ekspor CSV dan ERP |
| `F05 - Perencana Menu` | 0, 1100 | 151 | Form batasan, rencana 10 hari, daftar belanja, aturan yang dijaga |
| `F06 - Rantai Dingin` | 1520, 1100 | 100 | Sensor, ambang suhu, bukti antar dan geofence, verifikasi HMAC, riwayat |
| `F07 - Analisis Data` | 3040, 1100 | 92 | Pertanyaan NL, SQL yang dieksekusi, tabel hasil, penolakan, laporan anomali |
| `F08 - Aduan Sekolah` | 4560, 1100 | 110 | Form aduan, hasil triase, kategori, status klaster |
| `F09 - Pelatihan Dapur` | 6080, 1100 | 102 | Editor modul, paket audio/video, kuis 3 soal, progres petugas |
| `F10 - Platform & Cache` | 0, 2200 | 105 | Metrik harian, cache semantik, router model, evaluasi RAG, riwayat eval |

Grid: 4 kolom x 1520 px, jarak antar baris 1100 px. Ukuran tiap board 1440 x 1024.

## Literal yang wajib dari spesifikasi

| Fitur | Literal yang digambar |
|---|---|
| F01 | `PASS`, `WARN`, `FAIL`, `max_size_8_mb`, `allowed: jpeg\|png\|heic`, `sppg_id_required`, `queue_full` |
| F02 | `no_evidence`, "Tidak ditemukan di dokumen yang tersedia." |
| F03 | `operasional`, `kesehatan`, `insiden`, severity 1–4, `max_120s_8_mb`, "Tercatat: sup 62 derajat, 412 porsi." |
| F04 | `kg`, `liter`, `pcs`, `lainnya`, `harga_melebihi_kontrak`, `estimasi`, `not_an_invoice` |
| F05 | `hitung`, `estimasi`, 550–650 kkal, protein minimal 20 g, anggaran 15.000, 10 hari |
| F06 | `dingin`, `hangat`, `HIGH`, `accepted`, `recovered`, `invalid_signature`, `replay` |
| F07 | `read_only_violation`, `query_timeout`, `truncated`, 1000 baris, timeout 10 detik, `\|z\| > 3` |
| F08 | `kualitas`, `porsi`, `keterlambatan`, `kesehatan`, `alergi`, `lainnya`, `OUTBREAK_SUSPECTED`, severity 1–4 |
| F09 | `id`, `en`, `done`, `bahasa_not_supported`, 120–180 detik, video 60 detik, 720p, 0,5 detik |
| F10 | `PASS`, `BLOCKED`, `simple`, `complex`, cosine 0,95, TTL 24 jam, 300 ms, 30 detik, MRR 0,05 |

Semua board memuat kalimat advisory P4 verbatim: "Hasil AI bersifat advisory. Verifikasi oleh
petugas sebelum dipakai sebagai dasar keputusan.", serta strip "Menunggu review manual"
dengan retry 2x dan backoff 2 dtk / 6 dtk sesuai P6.

Nilai yang masih `OPEN QUESTION (D<n>)` di spesifikasi ditampilkan sebagai label
`OPEN QUESTION (D<n>)`, bukan sebagai angka final. Yang tampil: D4 (AKG dan komposisi
bahan per 100 g) dan D15 (standar durasi dan bobot kelulusan pelatihan).

## Verifikasi

| Pemeriksaan | Metode | Hasil |
|---|---|---|
| Jumlah board | `penpot.currentPage.root.children` | 11 (00 + F01–F10) |
| Tumpang tindih antar board | perbandingan kotak batas absolut tiap board | 0 |
| Shape di luar board | selisih `x`/`y` anak terhadap kotak board | 0 |
| Shape liar di luar board | anak root bertipe bukan board | 0 |
| Nama board | daftar nama root | 11 nama sesuai tabel di atas |
| Teks minimal 12 px | konfigurasi lib | label 12/600, bantahan 12/400 |

Catatan verifikasi: pemeriksaan dilakukan dengan membaca ulang struktur shape dari Penpot
setelah setiap perubahan. Belum ada pemeriksaan visual berbasis render gambar, karena
`export_shape` pada mode remote mengembalikan galat format gambar.

## Cara regenerate

Runner terisolasi: `/tmp/opencode/kc/run.py` (membuat sesi MCP sendiri, retry hingga 7 kali).
Helper token dan tipografi: `/tmp/opencode/kc/lib.js`. Brief per layar:
`/tmp/opencode/kc/spec/f01.md` sampai `f10.md`.

Perbaikan koordinat: saat memindahkan board ke offset grid, `appendChild` mempertahankan
posisi absolut anak shape. Anak shape harus digeser sebesar offset board agar koordinat
lokal-board tetap berlaku. Implementasi: `fix_layout.js`.

## Risiko yang belum tertutup

- Render visual belum diperiksa pada citra; posisi teks panjang dapat berbeda dari
  perkiraan lebar font.
- Nilai ambang yang ditandai `OPEN QUESTION` pada spesifikasi tetap terbuka.
- `hallmark` tidak dipakai karena tidak tersedia di lingkungan ini.
