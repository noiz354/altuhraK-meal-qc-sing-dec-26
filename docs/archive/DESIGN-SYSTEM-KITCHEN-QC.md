# Design System Kitchen QC — Mobile App, CCTV, dan Dispatcher

Status: 2026-11-17 · Ticket: SDD-KITCHEN-QC · Sumber: skill `ui-ux-pro-max` (mode design-system) + kontrak literal `journey_core.md`.

Dokumen ini adalah spesifikasi desain yang **independen dari Penpot MCP**. Penpot sedang tidak stabil
(tab plugin freeze), jadi seluruh sistem desain ditulis di sini dan diwujudkan sebagai mockup HTML
mandiri: `preview/kitchen-qc-design.html` (buka di browser, tanpa dependensi eksternal).

## 1. Arah visual dari ui-ux-pro-max

Perintah yang dipakai:

```bash
python3 ~/komar.indonesia/.agents/skills/ui-ux-pro-max/scripts/search.py \
  "mobile field operations quality control camera capture staff app" \
  --design-system --variance 3 --motion 2 --density 8 -p "Kitchen QC" -f markdown
```

| Aspek | Hasil skill | Penerapan Kitchen QC |
|---|---|---|
| Style | **Minimalism & Swiss Style** | Grid, kontras tinggi, tanpa ornamen, tanpa gradien |
| Density | 8/10 (Dense / Dashboard) | Konsol operasional padat; label 12 px, target sentuh 44 px |
| Variance | 3/10 (Centered / Minimal) | Fokus ke konten bukti, bukan dekorasi |
| Motion | 2/10 (Subtle) | Transisi 200–250 ms, hormati `prefers-reduced-motion` |
| Performance | cost low, drivers none | Tanpa grafik berat di layar kru; grafik hanya di layar supervisor |
| Accessibility | contrast 4.5, keyboard, visible focus, reduced motion | Cincin fokus 2 px, label selalu terlihat, nama aksesibel untuk ikon |

Supplement UX dari skill yang dipakai:

| Aturan | Sumber skill | Penerapan |
|---|---|---|
| Touch Target Size | ux-guidelines (Tinggi) | 44 pt iOS / 48 dp Android; jarak ≥ 8 px antar target |
| Touch Spacing | ux-guidelines (Sedang) | `gap` 8 px pada deretan tombol dan chip |
| Safe Area Insets | app-interface (Tinggi) | Konten tidak masuk notch/gesture bar; bottom nav di safe area |
| Form Control Labels | app-interface (Kritis) | Setiap input punya label terlihat + accessibility label |
| Icon Button Labels | app-interface (Kritis) | Tidak ada tombol ikon tanpa nama aksesibel, tanpa emoji sebagai ikon |

## 2. Token

| Peran | Nilai | Token CSS |
|---|---|---|
| Primary | `#1E293B` | `--primary` |
| Secondary | `#334155` | `--secondary` |
| Accent / CTA | `#2563EB` | `--accent` |
| Destructive | `#DC2626` | `--destructive` |
| Success | `#15803D` | `--success` |
| Warning | `#B45309` | `--warning` |
| Background | `#F8FAFC` | `--bg` |
| Foreground | `#0F172A` | `--fg` |
| Card | `#FFFFFF` | `--card` |
| Muted / Muted foreground | `#F1F2F3` / `#475569` | `--muted` / `--muted-fg` |
| Border | `#E4E5E7` | `--border` |
| Ring fokus | `#1E293B` | `--ring` |
| Success surface | `#DCFCE7` | badge PASS |
| Warning surface | `#FEF3C7` | badge WARN, strip advisory |
| Danger surface | `#FEE2E2` | badge FAIL, tombol ALERT |
| Info surface | `#E0F2FE` | panel 2-tap |

Tipografi: **Inter** (400/500/600/700) untuk UI, **JetBrains Mono** untuk kode galat, ID batch, dan metrik.
Skala: H1 24/700, H2 16/600, H3 15/700, body 14/400, label 12/600, bantahan 12/400, mono 13/600.
Radius: 12 px kartu, 8 px kontrol. Border 1 px `--border`. Tanpa shadow kompleks (anti-pattern skill).

## 3. Komponen inti

| Komponen | Spesifikasi |
|---|---|
| App bar | Tinggi 60 px, judul layar 15/700 di atas, subtitle 12/400; tetap di safe area |
| Bottom nav | 4 slot: Beranda, Bukti, Sampling, Laporan; state aktif biru muda + 700; tinggi ≥ 44 px |
| Tombol | Tinggi min 44 px, radius 8, primer `--primary`, aksen `--accent`, sekunder outline, destruktif `--destructive` |
| Field | Label 12/600 di atas kontrol, kontrol tinggi 44 px, hint 12/400 di bawah, pesan galat dekat field |
| Chip status | Pill 12/600: PASS hijau, WARN kuning, FAIL/ALERT merah, `OPEN QUESTION (D<n>)` kuning, kode mono |
| Kartu bukti | Radius 12, border 1 px, isi minimal 12 px |
| Strip advisory | Latar `--warning-bg`, teks 12/600: `Hasil AI bersifat advisory. Verifikasi oleh petugas sebelum dipakai sebagai dasar keputusan.` |
| Panel 2-tap | Latur info, dua chip penanda tangan (Supervisor, Kolega) + status `Belum dikonfirmasi` |
| Area kamera | Ringkas dashed `#94A3B8`, tinggi 120–300 px, label aksi di bawah (`Ambil foto`) |
| Tabel | Header latar muted, zebra baris, font 12/400, scroll horizontal di layar sempit |
| Antrean offline | Status `Menunggu sinkron` / `Menunggu review manual` / `Gagal` / `Sinkron` + `retry 2x, backoff 2 dtk / 6 dtk` |

## 4. Peta layar

| ID | Layar | Peran | Gate utama |
|---|---|---|---|
| M01 | Masuk & Absen | Kru Dapur | Liveness + fallback supervisor |
| M02 | Briefing & Checklist | Kru Dapur | 8 poin higiene |
| M03 | Bukti Higiene Dapur | Kru Dapur | **2-tap**, F01 |
| M04 | Bukti Box Bahan Tertutup | Kru Dapur | Checklist segel/label |
| M05 | Bukti Box Bahan Dibuka | Kru Dapur | **2-tap** |
| M06 | Sampling Hasil | Kru Dapur | **2-tap**, D19 |
| M07 | Sampling Rasa | Kru Dapur | **2-tap**, D20 |
| M08 | Log Suara Dapur | Kru Dapur | 120 dtk / 8 MB, F03 |
| M09 | Rantai Dingin & Bukti Antar | Kru Dapur | Geofence 100 m, F06 |
| M10 | Referensi Dokumen, Faktur, Menu | Kru Dapur | Sitasi wajib, F02/F04/F05 |
| M11 | Aduan Sekolah | Kru Dapur | Klaster ≥ 3, F08 |
| M12 | Pelatihan & Kuis | Kru Dapur | 3 soal, F09 |
| M13 | Antrean Offline & Sinkron | Kru Dapur | Retry 2×, F10 |
| M14 | Lapor Sesudah Makan | Siswa/Orang Tua | Tanpa nama siswa, D25 |
| M15 | Lapor 1 Jam + ALERT | Siswa/Orang Tua | `ALERT KERACUNAN`, D26 |
| M16 | Tindakan Dapur | Supervisor/Kolega/Kru | 9 langkah, ack 2-tap, D24 |
| M17 | Pengalihan Beban Dapur | Kepala SPPG | Kapasitas memadai, kompensasi D27 |
| M18 | Dapur Sangsi Bawah Pengawasan | Supervisor pengawas | Audit harian, D28 |
| M19 | Jemput Bahan | Pengantar | Segel + label batch |
| M20 | Antar Makanan + Dokumen | Pengantar/Penerima | 5 dokumen, tanda tangan, 4 persetujuan, D29 |
| M21 | Penerimaan di Tujuan | Pengantar/Penerima/Supervisor | 6 sinyal kecurangan, cek manual, D30 |
| M22 | Skor Kru - Video Analytics | Supervisor/Kepala SPPG | Kepadatan + aktivitas, D32/D33 |
| M23 | Kompensasi Kru | Kepala SPPG | Verifikasi manual, D31 |
| M24 | Tindakan Disiplin | Kepala SPPG/HR | 4 tingkat + hak jawab, D34 |
| M25 | Cek Kualitas Stok | Kru/Petugas Gudang | Live preview atau video analisis, D35/D36 |

## 5. CCTV

| ID | Lokasi | Area diawasi | Langkah |
|---|---|---|---|
| CAM-01 | Pintu masuk dan absen | Alur masuk dan aktivitas absen | M01 |
| CAM-02 | Area persiapan bahan | Opening box dan hygiene tangan | M02–M05 |
| CAM-03 | Gudang bahan kering | Penyimpanan dan label batch | M04, M05, M25 |
| CAM-04 | Area masak | Proses masak dan hygiene alat | M03 |
| CAM-05 | Area plating dan porsi | Porsi sebelum distribusi | M03, M06, M07 |
| CAM-06 | Cold storage | Rantai dingin | M09 |
| CAM-07 | Area pembuangan sampah | Pembuangan dan hygiene | M03 |
| CAM-08 | Loading dock | Serah terima, repacking | M09, M11, M20, M21, M24 |

Aturan rekaman: overlay `CAM-02 | 2026-11-17 07:42 | SPPG-001`; `Tidak merekam wajah siswa (P4).`;
`Area sekolah diberi privacy mask.`; `CCTV adalah bukti pendukung. Bukti sah tetap foto aplikasi + 2 tap.`;
`Tidak ada analisis biometrik pada rekaman CCTV.`; `Rekaman tanpa audio.`; `Tidak ada CCTV di area sekolah.`;
`Dapur pengganti wajib CCTV aktif sebelum menerima batch.`; `Rekaman CCTV tidak boleh dimatikan pada dapur di bawah pengawasan.`
Titik butir yang ditandai: sudut pintu gudang kering dan sambungan area masak.

## 6. Aturan produk yang melintasi semua layar

1. **2-tap**: M03, M05, M06, M07 wajib dual sign-off Supervisor + Kolega; acknowledgement M16 memakai gate yang sama.
2. **Advisory**: seluruh keluaran AI hanya saran; kalimat advisory verbatim selalu tampil bersama `Menunggu review manual` dan `retry 2x, backoff 2 dtk / 6 dtk`.
3. **Privasi**: tanpa nama/wajah siswa; template biometrik terenkripsi; area sekolah privacy mask; retensi foto 30 hari.
4. **Resiliensi**: bukti tersimpan lokal, antrean dengan status terlihat, retry 2× backoff 2/6 detik.
5. **Nilai belum final**: `OPEN QUESTION (D<n>)` tampil sebagai label, tidak pernah sebagai angka final (D1–D36).
6. **Bahasa**: seluruh antarmuka id-ID; istilah teknis boleh Inggris.

## 7. Verifikasi

| Pemeriksaan | Metode | Hasil |
|---|---|---|
| Layar ter-render | hitung frame `.phone` di mockup HTML | 25 (M01–M25) |
| Isi literal per layar | parse kontrak `journey_core.md` → blok per layar | 168 blok, 464 literal |
| CCTV | SVG denah + tabel kamera + daftar aturan | 8 kamera, 2 titik butir, 1 privacy mask |
| Peta journey | tabel lane × fase | 8 lane × 5 fase |
| Matriks fitur | tabel cakupan | 22 baris (F01–F10 + 12 modul baru) |
| Karakter korup | sapuan unicode CJK/Hangul | 0 |
| Mockup mandiri | `<html>` tanpa dependensi eksternal | 88 KB, tanpa CDN |

## 8. Regenerasi

```bash
python3 /tmp/opencode/kc/gen_preview.py
```

Input: `/tmp/opencode/kc/spec/journey_core.md` (kontrak literal). Output:
`_docs/tasks-2026-11-17/SDD-KITCHEN-QC/preview/kitchen-qc-design.html`.

## 9. Risiko yang belum tertutup

- Mockup HTML adalah wireframe terstruktur, bukan render visual final; hierarchy visual final tetap perlu Penpot (saat ini plugin tab freeze).
- Angka kompensasi, ambang kepadatan, toleransi selisih, dan standar mutu masih `OPEN QUESTION` (D27–D36) sampai dinas memberi angka resmi.
- Target Android dipakai 48 dp dan iOS 44 pt; implementasi native harus mengunci keduanya, bukan memakai satu angka global.
