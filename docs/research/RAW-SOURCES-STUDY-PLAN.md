# RAW SOURCES — Hasil Ekstraksi & Rencana Studi

Sumber: `docs/archive/raw/` (3 ZIP WhatsApp, 2 PDF v1.1, 25 Nov 2026). Diekstrak 27 Nov 2026.
Tujuan dokumen ini: bahan mentah sudah bisa dibaca mesin/manusia, dan rencana mempelajarinya
memakai skill agen yang tersedia — bukan menyalin ulang isinya.

## 1. Angka hasil ekstraksi (terverifikasi)

| Hal | Nilai |
|---|---|
| ZIP | 3 file, 100 entri, **99 file** unik nama (1 nama muncul di 2 ZIP) |
| Duplikat byte-identik (sha256) | **19 file dibuang** (nama berbeda, isi sama; mis. `8.35.41 PM (1).jpeg` = `8.35.57 PM (1).jpeg`) |
| Media unik | **80 file**: 43 JPEG + 37 MP4 |
| Ukuran media unik | 125,5 MB (gambar 3,7 MB; video 117 MB) |
| Gambar | semuanya 738×1600 px kecuali 1 (1600×793); tanpa EXIF `DateTimeOriginal` |
| Video | 5,6–98,8 dtk, total **679,4 dtk** (11 mnt 19 dtk), semua ber-audio, resolusi 368×368 s/d 848×850 (mayoritas vertikal) |
| PDF | Journey 22 hlm, Rancangan UI 18 hlm; teks + render PNG 110 dpi per halaman |
| Kode layar di PDF | 37 kode (A1–A3, D1–D4, F1–F8, K1–K5, M1–M2, N1–N3, O1–O4, S1–S3, V1, W1–W8) + prioritas `P0–P2` |

## 2. Isi sebenarnya (temuan penting)

- **PDF = dokumen desain v1.1, lebih baru dari `docs/*.md`.** Tidak ada satu pun file `docs/*.md`
  yang menyebut "v1.1" atau "25 Nov"; `USER-JOURNEY-AND-UX.md` (571 baris, status LIVE/CUT/SEED)
  adalah versi sebelum ini. PDF memakai kode layar (D1, W2, K1, …) yang belum ada di repo.
- **80 media WhatsApp = referensi UI/UX, bukan bukti lapangan MBG.** Sampel 1 frame/video + semua
  gambar menunjukkan: galeri komponen (bottom sheet, text field, accordion, carousel, PIN keypad,
  date picker, skeleton loading, side drawer, dll.), checkout e-commerce, iklan SSD, dan short
  kreator desain (animasi, dashboard glassmorphism, "React Bits"). **Tidak ada ompreng, dapur MBG,
  atau siswa** di frame sampel. Jangan dipakai untuk kalibrasi model atau bukti F01–F10.
- Teks PDF ter-ekstrak tapi urutan kolom berantakan (slide multi-kolom); **PNG halaman adalah acuan
  baca**, teks hanya untuk grep kode/label.

## 3. Artefak hasil ekstraksi

```
docs/archive/raw/extracted/
  pdf/journey-ux-v1.1/{journey-ux-v1.1.md, pages/p01..p22.png}
  pdf/uiux-v1.1/{uiux-v1.1.md, pages/p01..p18.png}
  media/images/   43 JPEG
  media/videos/   37 MP4
  sheets/contact-images.jpg          (43 gambar, 8 kolom)
  sheets/contact-videos-1frame.jpg   (37 video, 1 frame @30% durasi)
  inventory.json                     (sha256, dimensi/durasi, jumlah salinan)
```

Reproduksi: `unzip -oq *.zip -d extracted/media/_incoming` → dedupe sha256 → `pymupdf`
(`get_text` + `get_pixmap(dpi=110)`). Skrip ad-hoc; tidak perlu dijadikan tool permanen.

## 4. Rencana studi (skill per fase, maks 2)

| Fase | Skill | Pekerjaan | Output | Gate lulus |
|---|---|---|---|---|
| **S1 — Kuasai dokumen v1.1** | `pdf` + `verification-methodology` | Baca 40 halaman PNG berdampingan dengan teks; catat 11 aktor, 9 permukaan (D/W/S/K/O/P/M/A/N), 37 kode layar, aturan fondasi (sentuh 64/56/48/40 px, warna status + teks, angka 28/800) | Bagian "v1.1 delta" di `docs/archive/USER-JOURNEY-AND-UX.md` (jangan bikin file baru) | 37/37 kode layar punya baris tujuan; 11/11 aktor disebut; setiap klaim menunjuk halaman PDF |
| **S2 — Triage 80 media** | `image-processing` (+ `vultr-inference-core` hanya bila perlu caption) | Pakai `sheets/` yang sudah ada; beri label tiap file: komponen / layout-navigasi / motion / tidak relevan; cocokkan ke kode layar atau token | `docs/archive/raw/extracted/CATALOG.md` (tabel 80 baris) | 80/80 berlabel, 0 "unknown"; setiap pola yang mau diadopsi menunjuk file + komponen/token tujuan |
| **S3 — Motion & audio** ✅ | `vultr-inference-media` | Selesai 27 Nov: 37/37 video ditranskripsi (`transcripts.json`, `TRANSCRIPTS.md`) + 4 frame/video; hasil & pola di `RAW-VIDEO-ANALYSIS.md` | `docs/research/RAW-VIDEO-ANALYSIS.md` | 10/37 berucap, 27 musik; 1 halusinasi ditandai |
| **S4 — Sintesis ke desain** | `ponytail` (potong) + `shadcn` **hanya jika** pindah React | Pilih maks 5 pola yang layak; petakan ke token/komponen yang sudah ada di `DESIGN-SYSTEM-KITCHEN-QC.md`; perbarui `UI-DESIGN-PENPOT-KITCHEN-QC.md` | Edit 2 file itu, tanpa framework baru | Default tetap HTML+HTMX; tidak ada komponen yang tidak dipakai satu layar pun |
| **S5 — Bukti akhir** | `verification-methodology` | `./render-diagrams.sh` (harus `gagal: 0`), hitung ulang 37 kode & 11 aktor, cek tautan | Baris bukti di dokumen yang diubah | Semua angka cocok dengan §1; diagram ter-render |

```mermaid
flowchart TD
  A["docs/archive/raw diekstrak<br/>80 media + 40 hlm PDF"] --> B["S1 Kuasai PDF v1.1<br/>pdf + verification"]
  A --> C["S2 Triage media<br/>image-processing"]
  B --> D{"37 kode layar<br/>11 aktor lengkap?"}
  C --> E{"80/80 berlabel?"}
  D -- belum --> B
  E -- belum --> C
  D -- ya --> F["S3 Motion terpilih<br/>vultr-inference-media"]
  E -- ya --> F
  F --> G["S4 Sintesis<br/>ponytail + shadcn(kondisional)"]
  G --> H["S5 Gate bukti<br/>render-diagrams gagal 0"]
```

## 5. Batasan yang mengikat

- **Jangan commit `docs/archive/raw/extracted/media/`** (117 MB video) — aturan aset besar di `AGENTS.md`.
- **Jangan pakai media WhatsApp di demo/produk**: asal-usul tidak jelas, berisi wajah kreator dan
  karya pihak ketiga (YouTube, galeri komponen, iklan). Hanya referensi internal.
- **Jangan menaikkan status fitur** di `MEAL-QC-INFERENCE.md` berdasarkan PDF: PDF adalah desain,
  bukan implementasi. Status tetap ditentukan test.
- PDF memakai istilah dan kode layar baru; `MEAL-QC-SEQUENCES.md` (S01–S25) memakai penomoran lain.
  Pemetaan kode layar v1.1 → S01–S25 adalah keputusan, bukan asumsi — catat sebagai OPEN-QUESTION.

## 6. OPEN-QUESTION

1. Apakah `USER-JOURNEY-AND-UX.md` diganti total oleh v1.1, atau v1.1 hanya untuk 3 layar owner?
2. Siapa pemilik sah 80 media (apakah kiriman tim desain)? Menentukan boleh/tidak dipakai di deck.
3. ~~Perlu STT untuk video tertentu?~~ Terjawab: 37/37 sudah ditranskripsi; hanya 10 berucap, 6 relevan UI/UX.
