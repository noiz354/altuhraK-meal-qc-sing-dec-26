# User Journey — Mobile App & CCTV Layout (Kitchen QC)

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Status: disusun 2026-11-17 · Ticket: SDD-KITCHEN-QC · Cakupan: 13 layar mobile (M01–M13), 8 kamera CCTV (CAM-01–CAM-08), 10 fitur F01–F10, aturan 2-tap, absen verifikasi wajah.

Dokumen ini adalah sumber kebenaran perjalanan pengguna. Board Penpot (`Mobile - Alur Petugas Dapur`,
`CCTV - Layout Dapur`, `User Journey - Peta Perjalanan`) adalah visualisasi dari dokumen ini.

> **Preview tanpa Penpot**: `preview/kitchen-qc-design.html` (mockup HTML mandiri, 25 layar + denah CCTV
> + peta journey) dan spesifikasi token di `DESIGN-SYSTEM-KITCHEN-QC.md`. Keduanya di-generate dari
> kontrak literal yang sama, sehingga tetap sinkron dengan Penpot saat plugin tab aktif kembali.

## 1. Arah desain

Skill `ui-ux-pro-max` (mesin `scripts/search.py --design-system`, query "mobile field operations app
camera capture evidence offline crew checklist", dial `--variance 3 --motion 2 --density 8`) menghasilkan:
**Minimalism & Swiss Style**, primary `#1E293B`/accent `#2563EB` untuk konteks mobile. Agar konsisten
dengan 11 board F01–F10 yang sudah jadi, board baru memakai token Kitchen QC yang sama
(primary `#1E40AF`, accent `#D97706`, bg `#F8FAFC`, font **Fira Sans**, teks minimal 12 px, target
sentuh 44 px, kontras 4.5:1).

Skill `hallmark` tidak tersedia di lingkungan ini sehingga tidak dipakai.

## 2. Aktor

| Aktor | Peran dalam journey |
|---|---|
| Kru Dapur | Pengguna utama aplikasi mobile selama shift; producer bukti |
| Supervisor Dapur | Penanda tangan bukti (tap ke-1) |
| Kolega Dapur | Penanda tangan bukti (tap ke-2) |
| Pengantar Makanan | Courier: jemput bahan, antar makanan siap, upload dokumen, tanda tangan digital, video bukti |
| Penerima Sekolah | Tanda tangan digital penerimaan di sekolah; pencocokan surat jalan |
| Dispatcher / Kepala SPPG | Alokasi batch antar dapur, kompensasi takeover, keputusan penerimaan, dan status dapur |
| Kepala SPPG / Dinas | Reviewer analitik, klaster aduan, gate rilis |
| HR | Review pemutusan hubungan kerja, hak jawab, dan persetujuan tindakan disiplin |
| Sistem AI (Vultr) | Advisory saja (P4); tidak pernah memutuskan status akhir |
| CCTV | Bukti pendukung; **tidak menggantikan** bukti aplikasi + 2-tap |

## 3. Peta fase

```mermaid
flowchart LR
  F1["FASE 1<br/>Persiapan Shift"] --> F2["FASE 2<br/>Absen & Briefing"]
  F2 --> F3["FASE 3<br/>Bukti & Sampling"]
  F3 --> F4["FASE 4<br/>Pelaporan & Distribusi"]
  F4 --> F5["FASE 5<br/>Tutup Shift & Review"]
  F2 --> M01["M01 Verifikasi wajah absen"]
  F2 --> M02["M02 Checklist 8 poin higiene"]
  F3 --> M03["M03 Foto bukti higiene"]
  F3 --> M04["M04 Box bahan tertutup"]
  F3 --> M05["M05 Box bahan dibuka + 2-tap"]
  F3 --> M06["M06 Sampling hasil + 2-tap"]
  F3 --> M07["M07 Sampling rasa + 2-tap"]
  F4 --> M08["M08 Log suara"]
  F4 --> M09["M09 Rantai dingin + bukti antar"]
  F4 --> M10["M10 Tanya dokumen, faktur, menu"]
  F4 --> M11["M11 Aduan sekolah"]
  F5 --> M12["M12 Pelatihan & kuis"]
  F5 --> M13["M13 Antrean offline & sinkron"]
  F5 --> F07["F07 Analitik NL-to-SQL<br/>(back-office dinas)"]
```

## 4. Interaksi 2-tap (dual sign-off)

Bukti wajib dual sign-off: **M03, M05, M06, M07**. Setiap bukti butuh 2 tap — Supervisor lalu Kolega —
masing-masing memverifikasi identitas sendiri. Tanpa dua konfirmasi, bukti tidak dikirim.

```mermaid
sequenceDiagram
  participant K as Kru Dapur
  participant A as Aplikasi Mobile
  participant AI as Sistem AI (Vultr, advisory)
  participant S as Supervisor Dapur
  participant R as Kolega Dapur
  participant C as CCTV (pendukung)
  K->>A: M03 Ambil foto bukti higiene
  A->>AI: Vision analysis (P1)
  AI-->>A: Skor + temuan (advisory, maks 3 temuan)
  A->>S: Minta konfirmasi supervisor
  S-->>A: Tap 1 Supervisor
  A->>R: Minta konfirmasi kolega
  R-->>A: Tap 2 Kolega
  A-->>K: Bukti sah, antrean sinkron
  C-->>A: Rekaman pendukung area (bukan pengganti)
```

Aturan yang dirender di layar:
- `Konfirmasi 2 pihak`, `Supervisor`, `Kolega`, `Belum dikonfirmasi`
- `Bukti minimal 2 tap: supervisor dan kolega.`
- `Tanpa dua konfirmasi, bukti tidak dikirim.`
- `OPEN QUESTION (D21): definisi kolega dan rotasi penanda tangan`

## 5. Langkah per langkah

| # | Layar | Aksi kru | Bukti / output | Gate | Fitur |
|---|---|---|---|---|---|
| 1 | M01 Masuk & Absen | Verifikasi wajah untuk absen, liveness kedip + lirik | Stempel absen `SPPG-001` | Fallback `Absen manual memerlukan verifikasi supervisor.` | baru (biometri) |
| 2 | M02 Briefing & Checklist | Centang 8 poin higiene | Checklist per shift | Tombol `Mulai Bukti Foto` mengunci tahap | baru |
| 3 | M03 Bukti Higiene Dapur | Foto talam/area masak via kamera | `PASS/WARN/FAIL`, skor 3 dimensi, maks 3 temuan | **2-tap** + validasi 8 MB / jpeg,png,heic | F01 |
| 4 | M04 Box Bahan Tertutup | Foto segel + label batch | Batch, tanggal produksi/kedaluwarsa | Checklist segel/label/suhu | baru |
| 5 | M05 Box Bahan Dibuka | Foto isi box + timbangan | Bobot sebelum/sesudah, kondisi bahan | **2-tap** | baru |
| 6 | M06 Sampling Hasil | Ambil sampel per batch, catat suhu/porsi | Suhu (C), porsi, waktu sampling | **2-tap** | baru (D19) |
| 7 | M07 Sampling Rasa | Nilai rasa 1–5 + catatan | Skala rasa + advisory AI | **2-tap** | baru (D20) |
| 8 | M08 Log Suara Dapur | Rekam log hands-free | Log terstruktur + konfirmasi TTS | Batas 120 dtk / 8 MB | F03 |
| 9 | M09 Rantai Dingin & Bukti Antar | Foto PoD + GPS, pantau sensor | `delivered:true` / `needs_review:true` | Geofence 100 m, HMAC 401 replay | F06 |
| 10 | M10 Referensi Dokumen/Faktur/Menu | Tanya SOP, foto nota, cek menu hari ini | Sitasi dokumen, item OCR, rencana 10 hari | `no_evidence` bila tanpa sitasi | F02/F04/F05 |
| 11 | M11 Aduan Sekolah | Catat aduan sekolah + gejala | Kategori, severity, klaster | ≥3 keluhan kesehatan gejala sama → `OUTBREAK_SUSPECTED` | F08 |
| 12 | M12 Pelatihan & Kuis | Dengarkan modul, jawab 3 soal | Skor kuis 0..3 per SPPG | Bahasa selain id/en → 400 | F09 |
| 13 | M13 Antrean & Sinkron | Kirim antrean offline | Status antrean, metrik cache | Retry 2× backoff 2/6 dtk → review manual | F10 + P6 |

## 6. Detail layar wajib (literal yang harus tampil)

### M01 — Masuk & Absen (verifikasi wajah)
`Absen Dapur` · `SPPG-001` · `Posisikan wajah di tengah bingkai` ·
`Liveness: kedipkan mata lalu lirik kiri-kanan` ·
`Verifikasi wajah untuk absen. Template biometrik disimpan terenkripsi, bukan foto.` ·
`OPEN QUESTION (D17): dasar persetujuan, lama retensi template, dan hak karyawan terhadap data biometrik` ·
`Verifikasi Wajah` · `Absen Manual` · `Absen manual memerlukan verifikasi supervisor.` ·
`Menunggu verifikasi` · `Terverifikasi pukul 07:15`

### M02 — Briefing & Checklist Higiene
`Briefing Shift` · `8 Poin Higiene Dapur` · 8 baris: `Cuci tangan 6 langkah`,
`Alat masak bersih dan bertanda`, `Apron dan masker dipakai`,
`Bahan berlabel dan belum kedaluwarsa`, `Area masak bebas dari kontaminasi`, `Air minum aman`,
`Sampah dipisahkan`, `Lantai dan drainase bersih` · status `Belum` / `Selesai` · `Mulai Bukti Foto`

### M03 — Bukti Higiene Dapur (F01)
`Unggah bukti foto setiap porsi, hasil pemeriksaan otomatis` · `Kode SPPG` `SPPG-001` ·
`Idempotency key` `abc-1` · `Format: jpeg|png|heic - Maks 8 MB - p95 < 20 detik` · `Periksa Foto` ·
`PASS` · `Skor 86/100` · `porsi 88/100` · `higiene 90/100` · `kesegaran 80/100` ·
`PASS bila semua skor >= 80` · `WARN bila ada skor 60-79 dan tidak ada skor < 60` ·
`FAIL bila ada skor < 60` · `Temuan (maks 3)` · `Maksimal 3 temuan ditampilkan.` ·
`413 max_size_8_mb` · `415 allowed: jpeg|png|heic` · `422 sppg_id_required` · `429 queue_full` ·
`Nama siswa tidak disimpan. Retensi foto 30 hari lalu dihapus otomatis.` · panel 2-tap

### M04 — Bukti Box Bahan Tertutup
`Bukti Box Bahan - Tertutup` · `Foto segel dan label batch sebelum dibuka` · `Nama bahan` ·
`Nomor batch` · `Tanggal produksi` · `Tanggal kedaluwarsa` · `Segel utuh` · `Label terbaca` ·
`Suhu penyimpanan sesuai` · `Simpan Bukti Tertutup` ·
`Foto ini disimpan 30 hari lalu dihapus otomatis.`

### M05 — Bukti Box Bahan Dibuka (2-tap)
`Bukti Box Bahan - Dibuka` · `Foto isi box dan timbangan saat opening` · `Bobot sebelum dibuka` ·
`Bobot setelah dibuka` · `Kondisi bahan` · `Tidak ada kontaminasi` · `Warna dan bau normal` ·
`Tidak ada kerusakan kemasan` · `Kirim Bukti` + panel 2-tap

### M06 — Sampling Hasil (2-tap)
`Sampling Hasil` · `Ambil sampel dari setiap batch sebelum distribusi` · `Waktu sampling` ·
`Suhu (C)` · `Porsi` · `Lokasi sampling` · `Metode` · badge `PASS` / `WARN` ·
`OPEN QUESTION (D19): metode, frekuensi, dan jumlah sampel per batch` + panel 2-tap

### M07 — Sampling Rasa (2-tap)
`Sampling Rasa` · `Penilaian rasa sampel sebelum servings` · skala `1 Tidak enak` … `5 Sangat enak` ·
`Nama sampel` · `Catatan rasa` · `Bahan utama` ·
`Hasil AI bersifat advisory. Verifikasi oleh petugas sebelum dipakai sebagai dasar keputusan.` ·
`Menunggu review manual` · `retry 2x, backoff 2 dtk / 6 dtk` ·
`OPEN QUESTION (D20): skala rasa final dan siapa yang berwenang menilai` + panel 2-tap

### M08 — Log Suara Dapur (F03)
`Rekam log` · `Rekam` · `Unggah audio` · `Audio (ogg/wav/m4a)` · `Unggah rekaman, maks 120 detik` ·
`Maks 120 detik dan 8 MB` · `413 max_120s_8_mb` · `Log terstruktur` · `suhu_c 62` · `porsi 412` ·
`menu nasi ayam` · `kategori operasional` · `severity 2` · `Konfirmasi suara` ·
`Tercatat: sup 62 derajat, 412 porsi.` · `Maksimal 2 kalimat, durasi maksimal 10 detik` ·
`Eskalasi kesehatan` · `severity 4` · `suspek keracunan` · `mual` · `muntah` · `diare` · `demam` ·
`p95 < 30 detik`

### M09 — Rantai Dingin & Bukti Antar (F06)
`device S-001` · `suhu_c 10.2` · `dingin` batas atas `8C` · `hangat` batas bawah `60C` ·
`Pelanggaran bertahan >= 15 menit berturut-turut` · `HIGH` · `recovered` · `Foto bukti antar` ·
`GPS` · `Geofence 100 meter` · `delivered:true` · `needs_review:true` ·
`X-Signature: sha256=...` · `X-Timestamp` · `anti-replay 300 detik` · `invalid_signature` ·
`replay` · `Alert dikirim <= 2 menit` · `recovered <= 5 menit`

### M10 — Referensi Dokumen, Faktur, Menu (F02/F04/F05)
`Tanya Dokumen` · `Ajukan pertanyaan` · `Tidak ditemukan di dokumen yang tersedia.` · badge `no_evidence` ·
`SOP Higiene Dapur v3 - hal. 12` · `kg` · `liter` · `pcs` · `lainnya` ·
`harga_melebihi_kontrak` · `422 not_an_invoice` · `Menu 10 Hari` · `550-650 kkal` · `Protein min 20 g` ·
`Anggaran maks 15000` · `Alergi: kacang` · `hitung` · `estimasi` ·
`OPEN QUESTION (D4): tabel AKG dan komposisi bahan per 100 g` + kalimat advisory

### M11 — Aduan Sekolah (F08)
`sekolah_id` `SDN-5` · `Isi aduan` · `Kategori` · `Gejala` · `kualitas` · `porsi` · `keterlambatan` ·
`kesehatan` · `alergi` · `lainnya` · `severity 1..4` · `OUTBREAK_SUSPECTED` ·
`3 aduan kesehatan gejala sama di 1 sekolah dalam 24 jam` ·
`Saran: minum air putih dan hubungi petugas SPPG. Nomor kontak SPPG: 0812-1000-2000.` ·
`Alert klaster <= 10 menit` · `p95 < 15 detik`

### M12 — Pelatihan & Kuis (F09)
`Pelatihan Dapur` · `Cuci Tangan 6 Langkah` · `Sekitar 300 kata` · `id` · `en` · `Sertakan video` ·
`202 job_id` · `status done <= 15 menit` · `Video <= 60 detik` · `Resolusi >= 720p` ·
`Subtitle SRT +/- 0,5 detik` · `Audio 120-180 detik` · `Bahasa lain: 400 bahasa_not_supported` ·
`Kuis modul` · `Soal 1: Urutan langkah yang benar adalah?` · pilihan `A` `B` `C` `D` · `Skor kuis 0..3` ·
`Laporan selesai dan skor kuis per SPPG` ·
`OPEN QUESTION (D15): standar durasi dan bobot kelulusan resmi`

### M13 — Antrean Offline & Sinkron (F10 + P6)
`Antrean Offline` · `Menunggu sinkron` · `Menunggu review manual` · `Gagal` · `Sinkron` ·
`retry 2x, backoff 2 dtk / 6 dtk` · `cache_hit_ratio 0,87` · `fallback_count 4` · `inference_calls 312` ·
`Bukti tetap tersimpan lokal sampai terkirim.` + kalimat advisory

## 6b. Laporan siswa per makan + tindakan dapur (tambahan 17-11-2026)

Siswa (atau orang tua) melaporkan **setiap** MBG yang dimakan: sekali **sesudah makan** (0–1 jam) dan
sekali **1 jam setelah makan**. Gejala keracunan punya tombol `ALERT KERACUNAN`. Dapur yang menyuplai
makanan wajib menjalankan 7 tindakan konkret. Tidak ada nama siswa yang disimpan (P4) — yang disimpan
hanya kode sekolah, kode batch, tanggal, menu, dan gejala.

```mermaid
sequenceDiagram
  participant S as Siswa/Orang Tua
  participant A as Form Laporan MBG
  participant D as Dapur Penyedia
  participant K as Kepala SPPG
  participant N as Dinas
  S->>A: M14 Lapor sesudah makan (menu, gejala)
  A-->>S: Laporan terkirim, dilacak per batch
  S->>A: M15 Lapor 1 jam setelah makan
  A-->>S: Gejala berat? tekan ALERT KERACUNAN
  A->>D: M16 Tindakan dapur - 7 langkah konkret
  D->>K: Tahahan batch <= 10 menit, eskalasi <= 5 menit
  K->>N: Webhook HMAC, alert health <= 5 menit
  Note over A,D: CCTV tidak dipakai: tidak ada CCTV di area sekolah
```

### Layar M14 — Lapor Sesudah Makan (siswa/orang tua)
`Lapor MBG - Sesudah Makan` · `Pilih makanan yang baru Anda makan.` · pemilih makan dari menu F05
(`Nasi ayam kecap`, `Sup ayam`, `Mie goreng`) · `Tanggal` · `Menu hari ini` · `Kode batch` ·
`Tidak ada nama yang disimpan. Kode sekolah dan kode batch saja.` ·
`OPEN QUESTION (D25): cara mengikat laporan ke batch tanpa data pribadi siswa` ·
gejala `mual` `muntah` `diare` `demam` `pusing` `nyeri perut` · tingkat `Keluhan ringan` /
`Keluhan berat` · tombol `Kirim Laporan` · `Laporan pada jam pertama setelah makan.`

### Layar M15 — Lapor 1 Jam Setelah Makan + ALERT
`Lapor 1 Jam Setelah Makan` · `Sudah 1 jam sejak makan. Apakah ada keluhan?` · gejala dan tingkat
sama seperti M14 · tombol merah `ALERT KERACUNAN` ·
`Jika ada muntah berulang, kejang, atau muntah lebih dari 3 kali, tekan ALERT KERACUNAN.` ·
`Hubungi 119 bila anak tidak bisa sadar.` · `Laporan terkirim. Dinas akan diberi tahu.` ·
`OPEN QUESTION (D26): batas waktu tombol ALERT dan eskalasi ke dinas` · `Tidak ada CCTV di area sekolah.`

### Layar M16 — Tindakan Dapur - Batch Dirasional (kitchen action console)
Banner `ALERT KERACUNAN DITERIMA` · `severity 4` · `OUTBREAK_SUSPECTED` ·
`3 laporan gejala sama di 1 sekolah dalam 24 jam`.
Jejak batch: `Menu F05` → `Foto QC F01` → `Faktur supplier F04` → `Pengiriman F06` → `Log sensor` →
`CCTV CAM-02, CAM-04, CAM-05`.

| # | Tindakan konkret | Penanggung jawab | Batas waktu | Status awal |
|---|---|---|---|---|
| 1 | `Tahan batch - hentikan distribusi sisa porsi` | `Supervisor Dapur` | `<= 10 menit` | `Dijadwalkan` |
| 2 | `Alihkan batch ke dapur lain dengan kapasitas memadai` | `Kepala SPPG` | `<= 30 menit` | `Belum` |
| 3 | `Ajukan kompensasi takeover` | `Kepala SPPG` | `<= 24 jam` | `Belum` |
| 4 | `Simpan seluruh bukti batch 30 hari - foto box, nota, log sensor, rekaman CCTV` | `Kolega Dapur` | `<= 15 menit` | `Belum` |
| 5 | `Isolasi dan bersihkan area masak - ulang checklist 8 poin higienis` | `Kru Dapur` | `<= 30 menit` | `Belum` |
| 6 | `Verifikasi rantai dingin batch - signature dan timestamp 300 detik` | `Petugas Rantai Dingin` | `<= 30 menit` | `Belum` |
| 7 | `Escalasi ke kepala SPPG dan dinas - webhook HMAC` | `Kepala SPPG` | `<= 5 menit` | `Selesai` |
| 8 | `Karantina bahan dan cek tanggal kedaluwarsa - telusuri faktur supplier` | `Petugas Gudang` | `<= 60 menit` | `Belum` |
| 9 | `Susun laporan insiden - kronologi, akar masalah, tindakan korektif` | `Kepala SPPG` | `<= 24 jam` | `Belum` |

`Dapur yang menyuplai wajib menjalankan 9 langkah.`

Acknowledgement tindakan tetap memakai aturan 2-tap: `Konfirmasi 2 pihak`, `Supervisor`, `Kolega`,
`Belum dikonfirmasi`, `Bukti minimal 2 tap: supervisor dan kolega.`,
`Tanpa dua konfirmasi, bukti tidak dikirim.`,
`OPEN QUESTION (D24): batas waktu resmi setiap tindakan dan penanggung jawab`.

CCTV tidak dipakai pada alur ini: `Tidak ada CCTV di area sekolah.` · `Laporan siswa tidak memakai rekaman CCTV.`

## 6c. Multi-kitchen per kota, pengalihan batch, dan operasi di bawah pengawasan (tambahan 17-11-2026)

Satu kota punya banyak dapur. Dapur yang **sangsi** tidak boleh melayani: batch-nya dialihkan ke dapur
lain dengan **kuota/capacity memadai**, dengan **kompensasi**. Dapur yang selesai disangsi boleh
**beroperasi di bawah pengawasan** dulu sebelum kembali normal.

```mermaid
stateDiagram-v2
  [*] --> Normal
  Normal --> Sangsi : insiden / temuan
  Sangsi --> Pengawasan : sanction selesai
  Pengawasan --> Normal : nol insiden 7 hari + audit bersih
  Sangsi --> Sangsi : batch dialihkan ke dapur lain
```

```mermaid
flowchart LR
  D1["SPPG-001<br/>Status: Sangsi<br/>180 porsi perlu dialihkan"] --> C1["SPPG-007<br/>kapasitas 320 porsi<br/>Memenuhi"]
  D1 --> C2["SPPG-012<br/>kapasitas 150 porsi<br/>Tidak memenuhi"]
  C1 --> AL["Alokasi 180 porsi<br/>Sisa kapasitas 140 porsi"]
  AL --> MF["Manifest transfer<br/>batch asal, batch baru, porsi, kendaraan, waktu"]
  MF --> KM["Kompensasi takeover per porsi"]
  MF --> B2["Bukti transfer: box tertutup + box dibuka + 2 tap"]
```

### M17 — Pengalihan Beban Dapur (Kepala SPPG / Dispatcher)
`Pengalihan Beban Dapur` · `Dapur yang sedang sangsi dialihkan ke dapur dengan kuota memadai.` ·
`Dapur bersangsi` · `SPPG-001` · `Status: Sangsi` · `Porsi hari ini: 500` · `Porsi yang perlu dialihkan: 180` ·
`Alasan sangsi` · `Kapasitas = kuota harian - porsi terjadwal` · `Kapasitas >= porsi yang dialihkan` ·
kandidat `SPPG-007 - kapasitas 320 porsi - sisa 12 menit`, `SPPG-012 - kapasitas 150 porsi - tidak memenuhi` ·
`Porsi dialihkan: 180` · `Kapasitas terpilih: SPPG-007` · `Sisa kapasitas setelah alokasi: 140 porsi` ·
`Manifest transfer wajib: kode batch asal, kode batch baru, jumlah porsi, kendaraan, waktu` ·
`Bukti transfer: foto box tertutup + box dibuka + 2 tap` · `Kompensasi takeover per porsi` · `Total kompensasi` ·
`OPEN QUESTION (D27): formula kompensasi takeover - per porsi, flat, atau bagi hasil` ·
`Dapur pengganti wajib CCTV aktif sebelum menerima batch.` ·
`Dapur pengganti wajib 2-tap untuk setiap batch.` · status `Belum dialihkan` / `Dialihkan` / `Ditolak`

### M18 — Dapur Sangsi Bawah Pengawasan (Supervisor pengawas)
`Dapur Sangsi Bawah Pengawasan` · `Operasi terbatas dengan supervisor pengawas dan audit harian.` ·
`Status: Pengawasan` · `Supervisor pengawas ditugaskan` · `Audit harian 100 persen` ·
`Kapasitas kuota dikurangi 50 persen` · `Tidak boleh menambah penerima baru` ·
`Bukti 2-tap wajib untuk setiap batch` · `Rekaman CCTV tidak boleh dimatikan` ·
`Nol insiden 7 hari berturut-turut` · `Audit bersih` · `Keputusan oleh kepala SPPG dan dinas` ·
timeline `Hari 1` `Hari 3` `Hari 7` (status `Berjalan` / `Selesai`) ·
`OPEN QUESTION (D28): durasi pengawasan, kuota selama pengawasan, dan kriteria pemulihan final`

### Dampak ke M16 (Tindakan Dapur)
Tambahan langkah setelah tahan batch:
`Alihkan batch ke dapur lain dengan kapasitas memadai` (Kepala SPPG, `<= 30 menit`, `Dijadwalkan`) dan
`Ajukan kompensasi takeover` (Kepala SPPG, `<= 24 jam`, `Belum`).

### Dampak ke CCTV
`Dapur pengganti wajib CCTV aktif sebelum menerima batch.` ·
`Rekaman CCTV tidak boleh dimatikan pada dapur di bawah pengawasan.`

## 6d. Peran pengantar makanan: jemput bahan, dokumen, tanda tangan digital, multi-step approval, video bukti, deteksi kecurangan (tambahan 17-11-2026)

Pengantar makanan (courier) menjalankan satu pekerjaan penuh: menjemput bahan → mengantarkan makanan
siap → menyiapkan semua dokumen (upload docs) → digital signature → multi-step approval → upload
video bukti keberhasilan persiapan dan pengiriman → deteksi kecurangan saat tiba di tujuan →
penerimaan yang tidak sesuai surat jalan.

```mermaid
flowchart LR
  M19["M19 Jemput bahan<br/>scan batch, cek segel"] --> M20["M20 Antar makanan<br/>upload dokumen + video bukti"]
  M20 --> SIGN["Digital signature<br/>pengantar + penerima"]
  SIGN --> APP["Persetujuan 4 langkah<br/>Pemuat → Supervisor → Dispatcher → Penerima"]
  APP --> M21["M21 Penerimaan di tujuan<br/> cocokkan surat jalan"]
  M21 --> FRAUD["6 sinyal kecurangan"]
  FRAUD --> DEC{"Keputusan"}
  DEC --> D1["Terima seluruhnya"]
  DEC --> D2["Terima sebagian"]
  DEC --> D3["Tolak penerimaan<br/>kembalikan batch"]
```

### M19 — Jemput Bahan
`Jemput Bahan` · `Muat dari dapur pengalihan bila batch dialihkan.` · muatan `Beras - 25 kg`,
`Ayam - 40 kg`, `Minyak goreng - 12 liter`, `Gula - 5 kg`, `Sayur - 30 kg` · `Kode batch` ·
`Nomor surat jalan` · `Nomor kendaraan` · `Suhu box saat muat` · checklist `Segel utuh`,
`Label batch terbaca`, `Foto box tertutup terunggah` · `Muat Selesai` ·
`Dokumen wajib sebelum berangkat: surat jalan, nota supplier, foto box.`

### M20 — Antar Makanan + Dokumen + Approval
`Antar Makanan Siap` · `Semua dokumen wajib unggah sebelum barang diterima.` · dokumen `Surat jalan`,
`Nota supplier`, `Dokumen batch`, `Foto box tertutup`, `Foto box dibuka` dengan status
`Belum diunggah` / `Terunggah` / `Diverifikasi` · `Video bukti keberhasilan persiapan` ·
`Video bukti keberhasilan pengiriman` · `Unggah video bukti, maks 60 detik` ·
`OPEN QUESTION (D29): batas durasi dan ukuran video bukti di perangkat pengantar` ·
`Tanda tangan digital pengantar` · `Tanda tangan digital penerima` · `Waktu tanda tangan` ·
`Tanda tangan tidak sah dibatalkan.` · `Persetujuan 4 langkah` · `Pemuat` · `Supervisor Dapur` ·
`Dispatcher` · `Penerima sekolah` · status `Menunggu` / `Disetujui` / `Ditolak` ·
`Tanpa 4 persetujuan, barang tidak dianggap diterima.`

### M21 — Penerimaan di Tujuan + Deteksi Kecurangan
`Penerimaan di Tujuan` · `Bandingkan dengan surat jalan.` · `Surat jalan: 180 porsi` ·
`Diterima: 160 porsi` · `Selisih: 20 porsi` · `Nomor surat jalan` · `Tanggal` ·
`Jumlah porsi seharusnya` · `Jumlah porsi diterima` · status `COCOK` / `TIDAK SESUAI` /
`POTENSI KECURANGAN` · sinyal `Selisih jumlah porsi dengan surat jalan`, `Segel box tidak utuh`,
`GPS tiba di luar geofence 100 meter`, `Waktu tempuh tidak wajar`,
`Berat box tidak sesuai manifest`, `Foto bukti tidak terbaca` · keputusan `Terima seluruhnya`,
`Terima sebagian`, `Tolak penerimaan`, `Kembalikan batch ke dapur` ·
`Cek manual wajib oleh supervisor sebelum keputusan final.` ·
`Hasil AI bersifat advisory. Verifikasi oleh petugas sebelum dipakai sebagai dasar keputusan.` ·
`Menunggu review manual` · `retry 2x, backoff 2 dtk / 6 dtk` ·
`OPEN QUESTION (D30): aturan toleransi selisih penerimaan dan hari pengajuan`

| Sinyal kecurangan | Ambang | Sumber data | Tindakan |
|---|---|---|---|
| `Selisih jumlah porsi dengan surat jalan` | `Selisih > 0 porsi` | `Surat jalan vs diterima` | `Tolak penerimaan` |
| `Segel box tidak utuh` | `Terdeteksi` | `Foto box dibuka` | `Kembalikan batch ke dapur` |
| `GPS tiba di luar geofence 100 meter` | `> 100 meter` | `GPS perangkat` | `Verifikasi manual` |
| `Waktu tempuh tidak wajar` | `Di luar jam-jemak` | `Waktu muat dan tiba` | `Tandai untuk diaudit` |
| `Berat box tidak sesuai manifest` | `Selisih tercatat` | `Timbangan muat` | `Tolak penerimaan` |
| `Foto bukti tidak terbaca` | `Tidak terbaca` | `Video bukti pengiriman` | `Minta ulang video` |

## 6e. Video analytics, skor kru, kompensasi, dan tindakan disiplin (tambahan 17-11-2026)

Analisis video CCTV menghasilkan **skor untuk tiap kru**: deteksi **kepadatan kitchen (kitchen crowd)**
dan **aktivitas kerja**. Kru yang **sesuai SOP dan bekerja lebih** mendapat **kompensasi lebih**. Kru atau
dispatcher yang melakukan **kecurangan** mendapat **tindakan: peringatan dan pemutusan hubungan kerja**.

```mermaid
flowchart LR
  CCTV["Rekaman CCTV + jadwal shift"] --> V["Video analytics"]
  V --> CROWD["Deteksi kepadatan kitchen"]
  V --> ACT["Aktivitas terverifikasi"]
  CROWD --> SCORE["Skor kru: kepatuhan SOP + aktivitas"]
  ACT --> SCORE
  SCORE --> COMP["Kompensasi = tarif dasar x jam terverifikasi x bobot kepatuhan"]
  M21["M21 Sinyal kecurangan"] --> DISC["Tindakan disiplin"]
  DISC --> L1["Tingkat 1-2 Peringatan tertulis"]
  DISC --> L3["Tingkat 3 Penyesuaian hak tugas"]
  DISC --> L4["Tingkat 4 Pemutusan hubungan kerja"]
  L4 --> REVIEW["Hak menjawab + review HR dan kepala SPPG"]
  style L4 fill:#FEE2E2,stroke:#DC2626
```

### M22 — Skor Kru - Video Analytics (Supervisor, Kepala SPPG)
`Skor Kru - Video Analytics` · `Aktivitas dan kepatuhan SOP per kru dari analisis video.` ·
`Deteksi kepadatan kitchen` · `Jumlah orang di area` · `Ambang kepadatan` · `Durasi area padat` ·
`Waktu tempuh di area padat` · `Aktivitas terverifikasi` · `Memasak` · `Menyiapkan bahan` ·
`Membersihkan` · `Menganggur` · `Menunggu persetujuan` · `Kode kru` · `Jam kerja terverifikasi` ·
`Pelanggaran SOP terdeteksi` · `Skor kepatuhan SOP` · `Skor aktivitas` · `Skor akhir` ·
`Tidak ada pengenalan identitas dari rekaman CCTV. Pen atribusi memakai jadwal dan jam kerja.` ·
`Posisi video dan jam kerja dapat dikoreksi oleh petugas.` · `Kru dapat mengajukan banding atas skor.` ·
`OPEN QUESTION (D32): ambang kepadatan area dapur dan durasi penandaan` ·
`OPEN QUESTION (D33): bobot skor kepatuhan SOP dan skor aktivitas dalam skor akhir` · kalimat advisory

### M23 — Kompensasi Kru (Kepala SPPG)
`Kompensasi Kru` · `Kompensasi mengikuti jam terverifikasi dan kepatuhan SOP.` ·
`Kompensasi = tarif dasar per jam x jam kerja terverifikasi x bobot kepatuhan` · kolom `Kode kru`,
`Jam terverifikasi`, `Skor kepatuhan`, `Bobot`, `Kompensasi` ·
`Kompensasi tambahan untuk kepatuhan SOP penuh` ·
`Kompensasi tambahan untuk aktivitas terverifikasi di atas target` ·
`Data aktivitas diverifikasi manual sebelum hitungan dibayar.` · `Kompensasi final disetujui kepala SPPG.` ·
`OPEN QUESTION (D31): formula kompensasi - tarif dasar, bobot kepatuhan, dan target aktivitas`

### M24 — Tindakan Disiplin untuk Kecurangan (Kepala SPPG, HR)
`Tindakan Disiplin untuk Kecurangan` · `Kecurangan pada pengiriman dan manipulasi dokumen.` ·
`Tingkat 1 - Peringatan tertulis` · `Tingkat 2 - Peringatan tertulis dengan konsekuensi` ·
`Tingkat 3 - Penyesuaian hak tugas` · `Tingkat 4 - Pemutusan hubungan kerja` · `Nomor kasus` ·
`Tanggal kejadian` · `Bukti: video, surat jalan, log GPS, foto box` · `Sinyal kecurangan dari M21` ·
`Hak menjawab sebelum keputusan` ·
`Batas waktu menjawab` · `Review oleh HR dan kepala SPPG` · `Keputusan tercatat di audit` ·
`Pemutusan hubungan kerja hanya dapat dilakukan setelah review.` ·
`OPEN QUESTION (D34): prosedur pemutusan hubungan kerja - masa tenggang, hak jawab, dan persetujuan HR`

## 6f. Analisa kualitas stok: live preview atau video analisis (tambahan 17-11-2026)

Mutu stok dinilai dari kamera: **pratinjau langsung (live preview)** dengan overlay hasil, atau
**video analisis** dari sampel batch. Contoh: tomat sudah bagus sesuai standar mutu.

### M25 — Cek Kualitas Stok (Kru Dapur, Petugas Gudang)
`Cek Kualitas Stok` · `Pratinjau langsung atau video analisis untuk menilai mutu bahan.` ·
`Mode: Pratinjau langsung` · `Mode: Video analisis` · `Ambil sampel dari batch` ·
`Standar mutu tomat` · `Warna seragam merah` · `Kematangan sesuai` · `Ukuran sesuai grade` ·
`Tanpa retak dan busuk` · `Kriteria: layak sortasi` · `Kualitas baik` · `Kualitas sedang` ·
`Tidak layak` · `Persen layak sortasi` · `Jumlah barang dinilai` · `Catatan mutu per barang` ·
`Tampilkan overlay hasil di atas pratinjau langsung.` ·
`Tidak ada analisis biometrik pada video stok.` · kalimat advisory · `Menunggu review manual` ·
`retry 2x, backoff 2 dtk / 6 dtk` ·
`OPEN QUESTION (D35): tabel standar mutu per jenis bahan` ·
`OPEN QUESTION (D36): mode default, durasi video, dan laju frame analisis`

## 7. CCTV layout

```mermaid
flowchart TB
  subgraph K["Dapur SPPG - top view"]
    CAM01["CAM-01<br/>Pintu masuk dan absen"] --> A1["Alur masuk dan aktivitas absen"]
    CAM02["CAM-02<br/>Area persiapan bahan"] --> A2["Opening box bahan dan hygiene tangan"]
    CAM03["CAM-03<br/>Gudang bahan kering"] --> A3["Penyimpanan dan penandaan bahan"]
    CAM04["CAM-04<br/>Area masak"] --> A4["Proses masak dan hygiene alat"]
    CAM05["CAM-05<br/>Area plating dan porsi"] --> A5["Porsi sebelum distribusi"]
    CAM06["CAM-06<br/>Cold storage"] --> A6["Rantai dingin dan akses kulkas"]
    CAM07["CAM-07<br/>Area pembuangan sampah"] --> A7["Pembuangan dan higiene"]
    CAM08["CAM-08<br/>Loading dock"] --> A8["Serah terima dan repacking"]
  end
  A2 -.->|"Titik butir: sudut pintu gudang kering"| CAM03
  A4 -.->|"Titik butir: sudut pintu area masak"| CAM04
```

| ID | Lokasi | Area diawasi | Langkah journey |
|---|---|---|---|
| CAM-01 | Pintu masuk dapur / area absen | Alur masuk, aktivitas absen | M01 |
| CAM-02 | Area persiapan bahan | Opening box, hygiene tangan | M02, M03, M04, M05 |
| CAM-03 | Gudang bahan kering | Penyimpanan, label batch | M04, M05 |
| CAM-04 | Area masak | Proses masak, hygiene alat | M03 |
| CAM-05 | Area plating dan porsi | Porsi sebelum distribusi | M03, M06, M07 |
| CAM-06 | Cold storage | Rantai dingin | M09 |
| CAM-07 | Area pembuangan sampah | Pembuangan, higiene | M03 |
| CAM-08 | Loading dock / koridor pengiriman | Serah terima, repacking | M09, M11 |

Aturan CCTV yang dirender:
- Overlay contoh: `CAM-02 | 2026-11-17 07:42 | SPPG-001`
- `Tidak merekam wajah siswa (P4).`
- `Area sekolah diberi privacy mask.`
- `CCTV adalah bukti pendukung. Bukti sah tetap foto aplikasi + 2 tap.`
- `Tidak ada analisis biometrik pada rekaman CCTV.`
- `Rekaman tanpa audio.`
- `OPEN QUESTION (D22): lama retensi rekaman CCTV dan penyedia penyimpanan`
- `OPEN QUESTION (D23): jumlah kamera minimum per tipe dapur`

## 8. Matriks cakupan fitur F01–F10

| Fitur | Layar mobile | Gate | CCTV | Sifat output AI |
|---|---|---|---|---|
| F01 Cek Foto Dapur | M03 | 2-tap | CAM-02, CAM-04, CAM-05 | advisory (P4) |
| F02 Tanya Dokumen | M10 | sitasi wajib | — | advisory (P4) |
| F03 Log Suara Dapur | M08 | batas 120 dtk / 8 MB | CAM-04 | advisory (P4) |
| F04 Faktur Supplier | M10 | OCR ≥4/5 baris exact | CAM-03 | advisory (P4) |
| F05 Perencana Menu | M10 | 10 hari, 550–650 kkal | — | advisory (P4) |
| F06 Rantai Dingin | M09 | geofence 100 m, HMAC | CAM-06, CAM-08 | advisory (P4) |
| F07 Analitik Data | back-office dinas (FASE 5) | read-only, maks 1000 baris | — | advisory (P4) |
| F08 Aduan Sekolah | M11 | klaster ≥3 dalam 24 jam | CAM-08 | advisory (P4) |
| F09 Pelatihan Dapur | M12 | 3 soal, skor 0..3 | — | advisory (P4) |
| F10 Platform & Cache | M13 | release gate MRR 0,05 | — | advisory (P4) |
| — Absen wajah (baru) | M01 | liveness + fallback supervisor | CAM-01 (rekam area) | biometrik, D17/D18 |
| — Box tertutup (baru) | M04 | checklist segel/label | CAM-02, CAM-03 | non-AI |
| — Box dibuka (baru) | M05 | 2-tap | CAM-02 | non-AI |
| — Sampling hasil (baru) | M06 | 2-tap + D19 | CAM-05 | advisory (P4) |
| — Sampling rasa (baru) | M07 | 2-tap + D20 | CAM-05 | advisory (P4) |
| — Laporan siswa per makan (baru) | M14, M15 | D25/D26, tanpa nama siswa | tidak ada CCTV di sekolah | non-AI (gejala diinput siswa) |
| — Tindakan dapur (baru) | M16 | 7 langkah, 2-tap ack, D24 | CAM-02, CAM-04, CAM-05 | advisory (P4) |
| — Pengalihan batch antar dapur (baru) | M17 | kapasitas memadai, manifest, kompensasi D27 | CAM wajib aktif di dapur pengganti | non-AI (operasional) |
| — Operasi di bawah pengawasan (baru) | M18 | audit harian, kuota 50%, kriteria pemulihan D28 | CCTV tidak boleh dimatikan | non-AI (operasional) |
| — Jemput bahan oleh pengantar (baru) | M19 | segel + label batch, dokumen wajib | CAM-02, CAM-03 | non-AI (operasional) |
| — Antar + dokumen + tanda tangan + approval (baru) | M20 | 4 persetujuan, video bukti D29 | CAM-08 | non-AI (operasional) |
| — Deteksi kecurangan saat tiba (baru) | M21 | 6 sinyal, cek manual supervisor, D30 | CAM-08 | advisory (P4) |
| — Skor kru via video analytics (baru) | M22 | atribusi lewat jadwal, banding, D32/D33 | CAM-02..CAM-07 | advisory (P4) |
| — Kompensasi kru (baru) | M23 | verifikasi manual sebelum bayar, D31 | — | non-AI (pembayaran) |
| — Tindakan disiplin kecurangan (baru) | M24 | 4 tingkat, hak jawab + review HR, D34 | CAM-08 | non-AI (ketegakan) |
| — Analisa kualitas stok (baru) | M25 | live preview atau video analisis, D35/D36 | CAM-03 | advisory (P4) |

## 9. Kepatuhan konstitusi

| Prinsip | Pemenuhan dalam journey |
|---|---|
| P1 Inferensi | Semua skor/ringkasan rasa/analitik lewat Vultr Serverless Inference (advisory) |
| P2 Data & secret | Template biometrik = terenkripsi, bukan foto; token/HMAC hanya via env |
| P3 Webhook | M09 menampilkan `X-Signature: sha256=...` dan anti-replay 300 detik |
| P4 Privasi | Tanpa nama/wajah siswa; CCTV tanpa analisis biometrik; output AI advisory; retensi foto 30 hari |
| P5 Acceptance | Literal ambang, kode galat, dan durasi tampil apa adanya; nilai belum final ditandai OPEN QUESTION |
| P6 Bahasa & resiliensi | id-ID; retry 2× backoff 2/6 dtk lalu antrean review manual; M13 menunjuk antrean offline |

## 10. Open Question baru

| ID | Pertanyaan | Dampak |
|---|---|---|
| D17 | Dasar persetujuan, lama retensi template biometrik, hak karyawan terhadap data biometrik | M01 |
| D18 | Metode pencocokan wajah dan liveness (on-device atau server) | M01 |
| D19 | Metode, frekuensi, jumlah sampel per batch | M06 |
| D20 | Skala rasa final dan siapa yang berwenang menilai | M07 |
| D21 | Definisi kolega sebagai penanda tangan kedua dan rotasinya | M03/M05/M06/M07 |
| D22 | Lama retensi rekaman CCTV dan penyedia penyimpanan | Board CCTV |
| D23 | Jumlah kamera minimum per tipe dapur | Board CCTV |
| D24 | Batas waktu resmi setiap tindakan korektif dan penanggung jawab | M16 |
| D25 | Cara mengikat laporan ke batch tanpa data pribadi siswa | M14/M15 |
| D26 | Batas waktu tombol ALERT dan jalur eskalasi ke dinas | M15 |
| D27 | Formula kompensasi takeover - per porsi, flat, atau bagi hasil | M17 |
| D28 | Durasi pengawasan, kuota selama pengawasan, dan kriteria pemulihan final | M18 |
| D29 | Batas durasi dan ukuran video bukti di perangkat pengantar | M20 |
| D30 | Aturan toleransi selisih penerimaan dan hari pengajuan | M21 |
| D31 | Formula kompensasi - tarif dasar, bobot kepatuhan, dan target aktivitas | M23 |
| D32 | Ambang kepadatan area dapur dan durasi penandaan | M22 |
| D33 | Bobot skor kepatuhan SOP dan skor aktivitas dalam skor akhir | M22 |
| D34 | Prosedur pemutusan hubungan kerja - masa tenggang, hak jawab, dan persetujuan HR | M24 |
| D35 | Tabel standar mutu per jenis bahan | M25 |
| D36 | Mode default, durasi video, dan laju frame analisis | M25 |

## 11. Verifikasi

| Pemeriksaan | Metode | Hasil |
|---|---|---|
| Jumlah board | inventaris per page | 18 board di 2 page: `Kitchen QC - UI System` (17) + `Kitchen QC - Dispatcher` (1) |
| Tumpang tindih antar board | perbandingan kotak batas absolut | 0 |
| Offset relatif anak vs ukuran board | `parentX`/`parentY` tiap anak | 0 anak di luar `[0, board.width]` / `[0, board.height]` |
| Shape di luar batas board | selisih `x`/`y` anak vs kotak board | 0 |
| Shape liar di root | anak root bertipe bukan board | 0 |
| Literal M14–M16 (board laporan siswa) | substring teks shape vs kontrak | 67/67 ada |
| Literal M17–M18 (board dispatcher) | substring teks shape vs kontrak | 43/43 ada |
| Literal M19–M21 (board pengantar) | substring teks shape vs kontrak | 69/69 ada |
| Literal M22–M25 (board analytics/kualitas stok) | substring teks shape vs kontrak | 76/76 ada |
| Literal CCTV (CAM-01…CAM-08 + aturan) | substring teks shape vs kontrak | 14/14 ada |
| Peta perjalanan | lane + sel + chip | 8 lane, 40 sel, chip M01–M25 + CAM-01–CAM-08 + F01–F10 lengkap |
| Teks < 12 px | konfigurasi helper | label 12/600, bantahan 12/400 |
| Literal M01–M13 (board kru) | substring teks shape vs kontrak | 195/195 ada |
| Total literal wajib terverifikasi | substring teks shape vs kontrak | **464/464 ada, 0 hilang** |

Verifikasi dilakukan dengan membaca ulang struktur shape dari Penpot setelah setiap perubahan.
Belum ada pemeriksaan visual berbasis render gambar karena `export_shape` mode remote gagal
(`Input buffer contains unsupported image format`).

## 12. Cara regenerate

- Kontrak isi: `/tmp/opencode/kc/spec/journey_core.md`
- Brief per board: `mobile_brief.md`, `cctv_brief.md`, `journeymap_brief.md`
- Skrip gambar: `/tmp/opencode/kc/mobile.js`, `cctv.js`, `journeymap.js`
- Runner terisolasi MCP: `/tmp/opencode/kc/run.py` (sesi sendiri + retry)
- Penempatan board: `/tmp/opencode/kc/place_board.js` (menggeser board + merebase anak sebesar offset)
- Helper token/tipografi/mobile: `/tmp/opencode/kc/lib.js`
