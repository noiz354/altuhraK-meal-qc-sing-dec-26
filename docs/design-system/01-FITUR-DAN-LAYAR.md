# 01 — Fitur & Layar

> **Namespace layar:** `O` owner, `SC` sekolah, `D` dapur, `A` auditor, `X` lintas.
> Layar sekolah memakai `SC01–SC06` agar tidak bentrok dengan feature ID `F01–F10`.

Tanggal: 2026-11-27 · Turunan dari `00-MASTER.md` · Status kode dari `docs/research/AUDIT-MINDMAP-VS-DOCS.md`

## 0. Ringkasan

**11 fitur (F01–F11), 17 layar.** Hanya 3 yang sudah ada kodenya; sisanya desain untuk yang belum dibangun.

Wireframe low-fi untuk **17/17 layar**: `design-system/wireframes.html` (satu kartu per layar +
tabel audit gap layar vs bukti). Dokumen ini tetap sumber AC; wireframe hanya bentuk.

| Kelompok | Layar | Fitur | Status kode |
|---|---|---|---|
| Owner (hero) | O01–O03 | Sisa Q1–Q4, triase, keputusan menu | PARTIAL |
| Sekolah | SC01–SC06 | Siklus ompreng, antrean, pantangan, onboarding | MISSING |
| Dapur | D01–D05 | QC foto, retake, APD, nota, live pantau | BUILD (D01), sisanya MISSING |
| Auditor | A01–A02 | Sidak, verifikasi rantai | MISSING |
| Lintas | X01 | Alert + eskalasi | MISSING |

## 1. Alur utama

### 1.1 Siklus ompreng (fitur inti yang tidak punya padanan OSS)

```mermaid
stateDiagram-v2
    [*] --> Dikirim: SPPG tutup batch
    Dikirim --> Diterima: sekolah konfirmasi (SC01)
    Dikirim --> TidakDiterima: lewat batas waktu
    Diterima --> Dihitung: sisa per kuadran dicatat (SC02)
    Dihitung --> Dibalikin: ompreng diserahkan balik (SC03)
    Dibalikin --> [*]: SPPG verifikasi jumlah
    TidakDiterima --> Dikirim: kirim ulang
    note right of Dihitung
        Tiap transisi menulis satu event
        ke audit trail (A02)
    end note
```

### 1.2 Antrean offline

```mermaid
flowchart TD
    A["Guru buka layar<br/>sinyal tidak ada"] --> B["Foto + isian<br/>disimpan lokal"]
    B --> C{"Sinyal / kuota<br/>tersedia?"}
    C -->|"tidak"| D["Chip MENUNGGU SINKRON<br/>antrean terlihat (SC04)"]
    D --> C
    C -->|"ya"| E["Kirim dengan<br/>idempotency_key"]
    E --> F{"HTTP 2xx?"}
    F -->|"ya"| G["Chip SINKRON<br/>baris keluar dari antrean"]
    F -->|"tidak"| H{"Percobaan < 2?"}
    H -->|"ya"| I["Backoff 2 dtk lalu 6 dtk"] --> E
    H -->|"tidak"| J["Chip GAGAL<br/>+ tombol Coba lagi"]
    J --> E
```

### 1.3 Alert dan eskalasi

```mermaid
sequenceDiagram
    autonumber
    participant S as Sistem
    participant P as Petugas SPPG
    participant K as Kepala SPPG
    participant D as Dinas
    S->>S: verdict = FAIL
    S->>P: Alert level 1 (app + dashboard)
    Note over P: stepper: Terkirim
    alt ACK dalam N menit
        P->>S: Konfirmasi tindak lanjut
        S->>S: Catat ACK, tutup alert
    else Lewat N menit
        S->>K: Eskalasi level 2
        Note over K: stepper: Menunggu ACK
        alt ACK dalam M menit
            K->>S: Konfirmasi
        else Lewat M menit
            S->>D: Eskalasi level 3 (dinas)
            Note over D: stepper: Eskalasi
        end
    end
```

## 2. Layar Owner

### O01 — Audit sisa Q1–Q4

| Aspek | Isi |
|---|---|
| Aktor | Kitchen Owner |
| Tujuan | Melihat sebaran sisa per kuadran untuk satu batch, memutuskan perlu revisi atau tidak |
| Komponen | App bar, kartu bukti ×4 (satu per kuadran), pemilih kuadran 2×2 (§6.11), chip status, strip advisory |
| Data | `batch_id`, `sekolah`, `tanggal`, sisa % per Q1–Q4, confidence, `model`, `prompt_version`, jumlah sampel |
| Aksi | `Tandai Menu Perlu Revisi` (44 px, primer) |
| Keadaan | Kosong: "Belum ada batch hari ini"; Memuat: skeleton 4 kartu; Galat: pesan + `Coba lagi`; Sampel kurang: chip `Sampel < 10` |

**AC:** Given batch dengan 4 kuadran terisi dan confidence ≥ ambang, When layar dibuka, Then keempat kuadran tampil dengan persentase mono dan chip status, dan tombol `Tandai Menu Perlu Revisi` aktif.
Given confidence < ambang, Then chip `Perlu verifikasi` tampil dan tombol aksi **tetap aktif** dengan konfirmasi tambahan — AI advisory, keputusan tetap di manusia.

### O02 — Triase sinyal lapangan

| Aspek | Isi |
|---|---|
| Aktor | Kitchen Owner |
| Tujuan | Menggabungkan voice note, klip, dan laporan sekolah menjadi satu antrean berprioritas |
| Komponen | Daftar baris 36 px, chip urgensi (INFO/WARN/CRITICAL), filter 3 chip, kartu bukti ringkas |
| Aksi | `Konfirmasi Tindak Lanjut` (2-tap) |
| Keadaan | Kosong: "Tidak ada sinyal masuk"; Banyak: paginasi 20/baris |

**AC:** Given 3 sinyal dengan urgensi berbeda, When layar dibuka, Then urutan CRITICAL → WARN → INFO, dan setiap baris menampilkan sumber (sekolah / voice / klip).

### O03 — Keputusan menu berikutnya

| Aspek | Isi |
|---|---|
| Aktor | Kitchen Owner |
| Tujuan | Membandingkan usulan menu dengan sisa tercatat dan opsi pengalihan |
| Komponen | Tabel perbandingan, bar chart (perbandingan kategori, §10 skill), kartu usulan, chip capaian AKG dari CSV resmi |
| Aksi | `Tetapkan Rencana Berikutnya` |
| Keadaan | D4/D11 RESOLVED 2026-11-30 — capaian dari `akg.csv`+`tkpi.csv`; status kepatuhan menunggu ambang per porsi |

**AC:** Given dua usulan menu, When dibandingkan, Then tabel menampilkan sisa rata-rata 7 hari terakhir per menu dan chart batang terurut menurun, dengan label nilai langsung di batang (bukan hanya warna).

## 3. Layar Sekolah

### SC01 — Terima ompreng

| Aspek | Isi |
|---|---|
| Aktor | Guru / operator sekolah |
| Tujuan | Menandai batch diterima dan mencatat jumlah ompreng |
| Komponen | App bar, field `Jumlah diterima` (stepper +/−, 44 px), field `Kondisi` (radio 3 pilihan), tombol `Konfirmasi terima` |
| Data | `batch_id`, `jumlah_diterima`, `kondisi`, `diterima_pada` |
| Keadaan | Offline → aksi masuk antrean, chip `MENUNGGU SINKRON` |

**AC:** Given batch `dikirim` dengan jumlah 120, When guru mengisi 118 dan menekan konfirmasi, Then status berubah `diterima` dan selisih 2 dicatat sebagai `selisih_terima`, ditampilkan sebagai chip WARN di baris batch.
Given tanpa sinyal, Then aksi tersimpan lokal dan chip `MENUNGGU SINKRON` muncul dalam 200 ms.

### SC02 — Hitung sisa Q1–Q4

| Aspek | Isi |
|---|---|
| Aktor | Guru |
| Tujuan | Mencatat sisa makanan per kuadran ompreng |
| Komponen | Pemilih kuadran 2×2 keyboard-navigable, input persentase per kuadran (mono), total otomatis, tombol `Simpan` |
| Data | 4 nilai 0–100, `dihitung_pada` |
| Keadaan | Semua kosong → tombol `Simpan` disabled dengan alasan terlihat |

**AC:** Given Q1=25, Q2=10, Q3=0, Q4=40, When disimpan, Then total = 75% dan tiap nilai tersimpan terpisah (bukan rata-rata).
Given hanya 1 kuadran terisi, Then chip `Sampel < 4` tampil dan simpan tetap boleh — data parsial lebih baik daripada data hilang.

### SC03 — Balikin ompreng

| Aspek | Isi |
|---|---|
| Aktor | Guru |
| Tujuan | Menutup siklus: menyerahkan ompreng balik ke SPPG |
| Komponen | Ringkasan batch (diterima / dihitung / dibalikin), field `Jumlah dibalikin`, tombol `Serahkan balik` |
| Data | `jumlah_dibalikin`, `dibalikin_pada` |
| Keadaan | Selisih > 0 → banner WARN dengan penjelasan, bukan blokir |

**AC:** Given diterima 118 dan dibalikin 115, Then banner menampilkan `Selisih 3 ompreng` dan status tetap bisa ditutup — selisih adalah temuan, bukan kesalahan input.

### SC04 — Antrean offline

| Aspek | Isi |
|---|---|
| Aktor | Guru |
| Tujuan | Melihat bukti yang belum terkirim dan mengirim ulang |
| Komponen | Baris antrean (§6.8), badge jumlah `role="status" aria-atomic`, tombol `Coba lagi` per baris, tombol `Sinkron semua` |
| Data | `idempotency_key`, `percobaan`, `status`, `ukuran_kb` |
| Keadaan | Kosong: "Semua bukti sudah terkirim"; GAGAL: alasan galat dalam mono |

**AC:** Given 3 bukti menunggu dan sinyal kembali, When `Sinkron semua` ditekan, Then tiap baris berubah `SINKRON` satu per satu dan badge jumlah berkurang dengan pengumuman `role="status"` (`2 bukti menunggu`), bukan angka telanjang.

### SC05 — Pantangan siswa

| Aspek | Isi |
|---|---|
| Aktor | Guru |
| Tujuan | Mencatat kategori pantangan per siswa tanpa menyimpan nama (P4) |
| Komponen | Baris per `siswa_ref` (mono pendek), pemilih kategori 3 chip: `non-halal`, `halal + vegan`, `alergi`, tombol `Tambah` |
| Data | `siswa_ref` (pseudonim), `kategori`, `sumber` (`aplikasi` / `tulis tangan`) |
| Keadaan | Kosong: "Belum ada data pantangan" |

**AC:** Given `siswa_ref: A7F2` kategori `alergi`, When disimpan, Then baris tampil dengan chip FAIL-soft (bukan merah penuh — ini bukan kegagalan) dan **tidak ada field nama** di mana pun di layar.
Given kategori `alergi`, Then baris menampilkan catatan `Wajib dicek sebelum distribusi` — informasi keselamatan, bukan preferensi.

> **Bergantung pada K4.** Kalau pemilik produk memutuskan nama siswa wajib diketahui aplikasi, layar ini berubah dan P4 harus diamandemen. Lihat `docs/research/AUDIT-MINDMAP-VS-DOCS.md` §K4.

### SC06 — Onboarding sekolah

| Aspek | Isi |
|---|---|
| Aktor | Admin / petugas pendataan |
| Tujuan | Mendaftarkan sekolah dengan bukti foto |
| Komponen | Checklist 4 slot foto (bangunan, depan sekolah, kantin, operator), tiap slot: thumbnail / `Belum ada`, tombol kamera 44 px, indikator kelengkapan |
| Data | `sekolah_id`, 4 URI foto, `jumlah_kitchen`, `status_verifikasi` |
| Keadaan | Slot kosong → `Belum ada` + tombol; semua terisi → tombol `Ajukan verifikasi` aktif |

**AC:** Given 3 dari 4 slot foto terisi, When `Ajukan verifikasi` dilihat, Then tombol disabled dengan alasan `Foto operator belum ada`.
**Tidak ada** field KTP/SIM di layar ini — lihat K2.

## 4. Layar Dapur

### D01 — QC foto (sudah BUILD)

| Aspek | Isi |
|---|---|
| Aktor | Kru dapur |
| Tujuan | Mengirim foto talam dan menerima verdict |
| Komponen | Area kamera dashed `#94A3B8` 120–300 px, tombol `Ambil foto` 44 px, chip verdict, daftar temuan, strip advisory |
| Data | `id`, `verdict`, `confidence`, `gate`, `evidence[]`, `model`, `prompt_version` |
| Keadaan | Memuat: skeleton + `aria-busy`; `retake`: chip WARN + alasan precheck; `needs_review`: chip `Perlu verifikasi` |

**AC:** Given foto blur, When dikirim, Then tidak ada panggilan model dan chip `Foto perlu diulang` tampil dengan alasan (`blur` / `gelap`).
Setiap verdict menampilkan strip advisory verbatim dari §10.

> **Drift yang harus diperbaiki di kode, bukan desain:** `docs/F01` menyebut `scores{porsi,higiene,kesegaran}` dan `POST /v1/qc/checks`; kode mengembalikan `verdict/confidence/gate` di `POST /v1/qc/photos`. Layar ini mengikuti **kode**, karena kode yang berjalan.

### D02 — Foto perlu diulang

| Aspek | Isi |
|---|---|
| Aktor | Kru dapur |
| Tujuan | Memperbaiki foto tanpa kehilangan konteks |
| Komponen | Thumbnail foto gagal, alasan precheck (mono), panduan 2 baris, tombol `Ambil ulang` |
| Keadaan | Alasan: `blur`, `terlalu gelap`, `resolusi rendah` |

**AC:** Given alasan `blur`, Then panduan menyebut satu tindakan konkret (`Dekatkan kamera, tahan 1 detik`), bukan kalimat umum.

### D03 — Kontrol dapur (APD + timelapse)

| Aspek | Isi |
|---|---|
| Aktor | Kru / supervisor |
| Tujuan | Memantau kepatuhan APD dan menyediakan timelapse area masak |
| Komponen | Daftar 4 item APD (penutup kepala, masker, sarung tangan, celemek) dengan status `terpakai` / `tidak terpakai`, preview timelapse, tombol `Ambil snapshot` |
| Data | `sppg_id`, `waktu`, status per item, URI timelapse |
| Keadaan | Kamera tidak tersedia → banner WARN + input manual |

**AC:** Given snapshot dengan 1 item APD tidak terpakai, Then item itu ditandai `Tidak terpakai` dengan ikon `warning-circle` — bukan hanya warna merah.
**Catatan P1:** semua repo APD yang ditemukan berbasis YOLO lokal. Layar ini mengasumsikan penilaian lewat vision provider terdaftar. Model lokal di sini melanggar P1.

### D04 — Nota supplier (OCR)

| Aspek | Isi |
|---|---|
| Aktor | Supplier / petugas SPPG |
| Tujuan | Mengubah nota tulis tangan menjadi baris terstruktur |
| Komponen | Area foto, tabel hasil ekstraksi (nama bahan, qty, satuan, harga, total), confidence per field, tombol `Koreksi` per baris |
| Data | `nota_id`, `baris[]`, `confidence` per field, `total` |
| Keadaan | Confidence < ambang → field disorot dengan label `Perlu dicek`, bukan disembunyikan |

**AC:** Given nota dengan 5 baris, When diekstrak, Then tabel menampilkan 5 baris dan setiap baris punya tombol `Koreksi`.
Given satu field confidence rendah, Then field itu diberi label `Perlu dicek` dan total **tidak** dianggap final sampai dikonfirmasi.

### D05 — Live pantau dapur (F11)

| Aspek | Isi |
|---|---|
| Aktor | Kitchen Owner (utama), kru dapur (menyalakan kamera) |
| Tujuan | Melihat dapur selama jam masak tanpa hadir, dan tetap berguna di sinyal buruk |
| Komponen | Kotak frame 4:3, chip rung `L4`–`L0b` (bukan warna saja — ada angka interval), label **"Pemantauan — bukan bukti QC"**, chip antrean `N menunggu`, tombol `Hentikan`, tombol `Lihat langsung · 60 dtk` (hanya `L3`/`L4`), tombol `Analisis frame ini` (hanya bila long edge ≥ 480) |
| Data | `camera_id`, `rung`, `interval_s`, `bytes`, `received_at`, `queue.pending`, `policy_version` |
| Keadaan | 7 state (`04-UX-SPEC.md` §5.1): belum aktif, mengukur, aktif, tertunda, kamera gagal, burst, `monitoring_only` |
| Aturan | Tidak ada verdict tanpa `mode=qc`; frame tidak pernah ditampilkan dengan klaim mutu pangan; target sentuh ≥ 44 px; chip rung selalu disertai teks interval |

**AC:** Given jaringan turun ke 30 kbps, When 2 kiriman gagal, Then chip berpindah `L3`→`L2`→`L1`→`L0a` satu langkah per 2 kegagalan dan label antrean muncul — layar tidak menampilkan spinner tanpa akhir.
Given rung `L1`, Then tombol `Lihat langsung` tidak dirender dan tombol `Analisis frame ini` tidak dirender (480×360 memenuhi syarat, 320×240 tidak).

## 5. Layar Auditor

### A01 — Sidak

| Aspek | Isi |
|---|---|
| Aktor | Auditor (dinas / swasta) |
| Tujuan | Menjalankan inspeksi mendadak dengan stratifikasi (terlalu bagus / terlalu jelek / menengah) |
| Komponen | Kartu sekolah terpilih + alasan pemilihan, checklist 8 poin, tombol `Tutup inspeksi` |
| Data | `sppg_id`, `alasan_stratifikasi`, hasil per poin |
| Keadaan | Belum ada jadwal → empty state dengan penjelasan stratifikasi |

**AC:** Given sekolah masuk strata `terlalu bagus`, Then alasan pemilihan tampil eksplisit (`Skor konsisten tinggi 14 hari`) — audit harus bisa menjelaskan kenapa sekolah itu dipilih.

### A02 — Verifikasi rantai audit

| Aspek | Isi |
|---|---|
| Aktor | Auditor |
| Tujuan | Membuktikan tidak ada baris audit yang diubah |
| Komponen | Blok verifikasi hash (§6.10), tabel event (waktu, aktor, aksi, hash), tombol `Verifikasi ulang` |
| Data | `record_id`, `prev_hash`, `hash`, hasil verifikasi |
| Keadaan | Utuh: chip PASS `Rantai utuh`; Terputus: chip FAIL + `Rantai terputus di baris <id>` |

**AC:** Given rantai 500 baris utuh, When diverifikasi, Then chip `Rantai utuh` dan jumlah baris yang diperiksa tampil (`500 baris`).
Given satu baris diubah manual, Then chip `Rantai terputus di baris <id>` dan baris itu ditandai di tabel.
**Klaim yang dilarang:** "tamper-proof". Hash chain **mendeteksi**, tidak mencegah.

## 6. Lintas

### X01 — Alert + eskalasi

| Aspek | Isi |
|---|---|
| Aktor | Petugas → Kepala SPPG → Dinas |
| Tujuan | Memastikan kegagalan tidak berhenti sebagai notifikasi yang diabaikan |
| Komponen | Banner CRITICAL (§6.9), stepper 3 langkah, tombol `Konfirmasi tindak lanjut` 44 px, riwayat ACK |
| Data | `alert_id`, `level`, `dikirim_pada`, `ack_pada`, `oleh` |
| Keadaan | Belum ACK → hitung mundur terlihat (`Eskalasi dalam 8 menit`) |

**AC:** Given alert level 1 terkirim dan tidak di-ACK dalam N menit, Then level 2 terkirim ke Kepala SPPG dan stepper menunjukkan `Eskalasi`.
**N belum ditentukan** — `OPEN-QUESTION` #1 di `00-MASTER.md`.

## 7. Cakupan per fitur

| Fitur | Layar | Status kode | Catatan desain |
|---|---|---|---|
| QC foto + verdict | D01 | **BUILD** | Ikuti kode, bukan `F01` spec |
| Precheck / retake | D02 | **BUILD** | Ambang sudah terkalibrasi 36 foto — jangan diubah desain |
| Sisa Q1–Q4 | O01, SC02 | MISSING | Fitur inti, tanpa padanan OSS |
| Siklus ompreng | SC01, SC03 | MISSING | Tanpa QR; `ompreng_id` belum diputuskan |
| Antrean offline | SC04 | MISSING | **IndexedDB**, bukan `localStorage` (terukur: 0,75 foto) |
| Alert + eskalasi | X01 | MISSING | Ambang N belum ada |
| Audit hash chain | A02 | PARTIAL | `store.py` belum ber-hash |
| OCR nota | D04 | MISSING | Mesin tetap VLM provider terdaftar (P1, ADR-0010) |
| Pantangan siswa | SC05 | MISSING | Bergantung K4 |
| Onboarding sekolah | SC06 | MISSING | KTP/SIM dihapus (K2) |
| Kontrol dapur | D03 | MISSING | Bergantung P1 |
| Live pantau | D05 | MISSING | Spec F11; T1 snapshot, bukan WebRTC (ADR-0005) |
| Triase sinyal | O02 | PARTIAL | `m3_triage.py` ada, endpoint belum |
| Keputusan menu | O03 | PARTIAL | AKG dari CSV resmi (D4 RESOLVED) |
| Sidak auditor | A01 | MISSING | Stratifikasi belum ada |
| Dapur 3D (Labs) | — | LAB | `kitchen3d`; three.js, geometri fiktif, status hanya zona Pengiriman |
