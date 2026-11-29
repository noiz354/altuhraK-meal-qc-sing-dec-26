# MEAL-QC — SEQUENCE DIAGRAMS (26 alur)

Turunan dari `meal-qc-requirements.txt`. Setiap diagram diberi label status terhadap kode yang ada di `kitchen-qc/`:

- **BUILD** — sudah jalan atau hanya perlu wiring (ada test).
- **PARTIAL** — logika ada, belum ada endpoint/korpus.
- **FAKE** — layak didemokan dengan data seeded, jangan diklaim fungsional.
- **CUT** — di luar scope demo; alasan di `MEAL-QC-INFERENCE.md`.

Semua diagram divalidasi dengan `@mermaid-js/mermaid-cli@12.2.0` (lihat `diagrams/`).

| # | Alur | Status | Baris sumber |
|---|---|---|---|
| S01 | Ledger append + verifikasi hash chain | PARTIAL | 9–11, 121, 146 |
| S02 | Capture zero-friction + gate confidence | BUILD | 12, 34, 96, 408 |
| S03 | Terima bahan supplier → gudang 3 zona | FAKE | 56, 132, 540 |
| S04 | Batch cooking SOP + bukti packaging | PARTIAL | 56, 132, 482 |
| S05 | Dispatcher fase 1 (antar makanan) | FAKE | 50, 559 |
| S06 | Dispatcher fase 2 (jemput ompreng) | FAKE | 50, 559 |
| S07 | Serah terima sekolah + TTD digital | FAKE | 61, 567 |
| S08 | QC ompreng Q1–Q4 before/after | BUILD | 33, 428 |
| S09 | Triase voice note lapangan | PARTIAL | 24, 282, 429 |
| S10 | Action-to-Ack tiket keluhan | PARTIAL | 56, 544 |
| S11 | Pengalihan sisa ke Food Bank | CUT | 46, 533 |
| S12 | Re-optimasi menu (jarak + musim) | PARTIAL | 36–41, 430 |
| S13 | Alert keracunan → portal medis → trace | FAKE | 598, 685 |
| S14 | Pencairan saldo supplier UMKM | FAKE | 57, 583 |
| S15 | Auto-scheduling sidak PNS | FAKE | 68, 586 |
| S16 | Siklus izin lokasi | FAKE | 68, 585 |
| S17 | Kitchen Cup bulanan | CUT | 69, 588 |
| S18 | Opt-out + realokasi porsi | CUT | 63, 575 |
| S19 | Metering kuota analisis | FAKE | 76, 606 |
| S20 | Fraud price-to-portion | CUT | 62, 595 |
| S21 | Laporan harian ke orang tua | CUT | 63, 574 |
| S22 | Sampling 100 foto per tingkat | CUT | 62, 568 |
| S23 | Mode swasta (checklist) | CUT | 41, 546 |
| S24 | Subsidi silang 3T | FAKE | 67, 584 |
| S25 | Agen AI percepat perizinan | CUT | 69, 587 |
| S26 | Live pantau dapur T1 adaptif (F11) | SPEC_ONLY | tidak ada di requirements — turunan riset |

---

## S01 — Ledger append + verifikasi hash chain (PARTIAL)

Inti "mirip blockchain": tiap aktor menulis event, `prev_hash` merangkai. Di kode sekarang hanya `store.py` (record + log JSON), belum ada hash chain.

```mermaid
sequenceDiagram
  autonumber
  participant A as Aktor lapangan
  participant API as API kitchen-qc
  participant H as Penghitung hash
  participant L as Ledger append-only
  participant V as Verifikator

  A->>API: kirim event + media + geotag + confidence
  API->>API: validasi aktor dan kelengkapan bukti
  API->>H: payload_hash = hash(payload)
  H-->>API: payload_hash
  API->>L: ambil prev_hash event terakhir batch ini
  L-->>API: prev_hash
  API->>L: tulis event_id, prev_hash, payload_hash
  L-->>API: event_id
  API-->>A: event tersegel + event_id
  Note over V,L: Audit kemudian
  V->>L: minta seluruh rantai untuk batch_id
  L-->>V: daftar event berurutan
  V->>V: hitung ulang hash tiap event
  alt semua prev_hash cocok
    V-->>V: rantai utuh, bukti sah
  else ada yang tidak cocok
    V-->>V: tandai event rusak, eskalasi
  end
```

## S02 — Capture zero-friction + gate confidence (BUILD)

Sudah jalan di `POST /v1/qc/photos`: `precheck()` menolak foto buruk sebelum model, `gate()` memaksa `needs_review` bila evidence kosong.

```mermaid
sequenceDiagram
  autonumber
  actor U as Pengguna lapangan
  participant API as POST /v1/qc/photos
  participant P as precheck M1
  participant M as vision provider terdaftar
  participant G as gate A1
  participant S as store

  U->>API: upload foto + X-Api-Key
  API->>API: cek kunci dan ukuran maks 8 MB
  API->>P: decode, blur, gelap, dHash
  alt foto gelap atau blur
    P-->>API: ok=false, reasons
    API->>G: verdict retake, confidence 0
  else foto layak
    P-->>API: ok=true
    API->>M: classify foto + prompt_version
    alt model membalas JSON valid
      M-->>API: verdict, confidence, evidence
    else 5xx tiga kali atau JSON rusak
      M-->>API: needs_review, evidence kosong
    end
    API->>G: nilai verdict
  end
  G-->>API: gate auto atau needs_review
  API->>S: simpan hasil + alasan
  S-->>API: record_id
  API-->>U: verdict, confidence, evidence, gate
  Note over API,U: Tanpa evidence hasil tidak boleh auto
```

## S03 — Terima bahan supplier → gudang 3 zona (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant Sup as Supplier UMKM
  participant K as Staf gudang
  participant W as Gudang 3 zona
  participant L as Ledger

  Sup->>K: antar bahan + surat jalan
  K->>K: scan QR atau isi 3 field saja
  K->>W: pilih zona basah, dingin, atau ruang
  W->>W: catat lot, tanggal, suhu
  W->>L: tulis event penerimaan bahan
  L-->>K: bukti terima tersegel
  K-->>Sup: konfirmasi terima satu tap
  Note over W: FEFO dipakai saat ambil bahan
```

## S04 — Batch cooking SOP + bukti packaging (PARTIAL)

`m7_coldchain.py` sudah menghitung kurva pendinginan; SOP step dan bukti rasa/gizi belum ada.

```mermaid
sequenceDiagram
  autonumber
  actor C as Chef
  participant T as Pelacak SOP batch
  participant K as Kamera dapur
  participant L as Ledger
  participant O as Owner

  C->>T: mulai batch baru
  loop setiap langkah SOP
    C->>T: tandai langkah selesai
    K->>T: klip singkat bukti visual
    alt langkah wajib terlewat
      T-->>C: blokir lanjut, minta ulangi
    end
  end
  C->>T: unggah bukti rasa, gizi, kebersihan
  T->>L: tulis event batch selesai
  L-->>O: batch siap distribusi
  Note over T: Suhu simpan dicek m7 sebelum rilis
```

## S05 — Dispatcher fase 1: antar makanan (FAKE)

```mermaid
sequenceDiagram
  autonumber
  actor D as Dispatcher
  participant App as Aplikasi 2 tombol
  participant R as Optimasi rute
  participant L as Ledger
  participant S as Sekolah

  D->>App: buka tugas hari ini
  App->>R: minta urutan antar
  R-->>App: urutan sekolah + jam
  D->>App: foto mobil dan ompreng termuat
  App->>L: tulis event muat
  D->>S: tiba di gerbang
  S->>App: konfirmasi akses masuk
  D->>App: satu tap sampai
  App->>L: tulis event tiba
```

## S06 — Dispatcher fase 2: jemput ompreng (FAKE)

Siklus balik ini yang disebut gap #2 di `MEAL-QC-INFERENCE.md` — tidak ada di OSS umum.

```mermaid
sequenceDiagram
  autonumber
  actor D as Dispatcher
  participant S as Sekolah
  participant App as Aplikasi 2 tombol
  participant L as Ledger
  participant K as Kitchen

  S->>D: serahkan ompreng kotor
  D->>App: hitung jumlah ompreng
  alt jumlah kurang dari manifest
    App->>L: tulis event selisih + laporan rusak
    App-->>K: tandai ompreng hilang
  end
  D->>App: foto bongkar muat
  App->>L: tulis event jemput
  D->>K: kembali ke dapur
  K->>K: cuci dan sanitasi
  K->>L: tulis event ompreng siap pakai
```

## S07 — Serah terima sekolah + TTD digital (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant D as Dispatcher
  participant G as Satpam gerbang
  participant T as Guru penerima
  participant L as Ledger
  participant O as Owner

  D->>G: minta akses masuk
  G->>G: cek jadwal dan identitas
  G-->>D: izin masuk
  D->>T: serahkan ompreng + dokumen
  T->>T: cek jumlah dan kondisi
  T->>L: TTD digital + absensi penerima
  L-->>O: bukti serah terima lengkap
  O->>O: bukti jadi syarat pencairan
```

## S08 — QC ompreng Q1–Q4 before/after (BUILD)

Gap AI satu-satunya yang harus dibangun: `m1_vision_qc.py` sekarang menilai satu foto, belum membandingkan before/after per kuadran.

```mermaid
sequenceDiagram
  autonumber
  actor O as Kitchen Owner
  participant UI as Layar 1 audit batch
  participant QC as QC kuadran
  participant G as gate confidence
  participant L as Ledger

  O->>UI: buka batch, pilih 10 ompreng
  UI->>QC: kirim pasangan foto before dan after
  alt ada pasangan lengkap
    QC->>QC: segmentasi Q1 sampai Q4
    QC-->>UI: sisa per kuadran + confidence
  else hanya foto bebas
    QC->>QC: mode worst case
    QC-->>UI: estimasi kasar + confidence rendah
  end
  UI->>G: nilai kecukupan sampel
  alt sampel kurang dari 10 atau foto buram
    G-->>UI: perlu verifikasi manual
  else sampel cukup
    G-->>UI: lolos
  end
  O->>UI: tandai menu perlu revisi
  UI->>L: tulis event evaluasi menu
  Note over QC: Sisa bukan bukti selera siswa
```

## S09 — Triase voice note lapangan (PARTIAL)

`m3_triage.py` punya klaster gejala deterministik; STT tersedia lewat provider gateway (`<model STT terdaftar>`, ADR-0010).

```mermaid
sequenceDiagram
  autonumber
  actor P as Pelapor sekolah
  participant API as Ingest audio
  participant STT as Whisper large v3
  participant T as Triase M3
  participant L as Ledger
  actor O as Owner

  P->>API: kirim voice note maks 120 detik
  API->>STT: transkripsi
  STT-->>API: teks + durasi
  API->>T: ekstrak entitas dan urgensi
  T-->>API: menu, batch, gejala, urgensi
  API->>L: tulis event laporan
  alt ada kata kunci gejala berat
    API->>O: eskalasi segera
    API->>L: tulis event eskalasi
  else keluhan biasa
    API->>O: masuk antrean tiket
  end
```

## S10 — Action-to-Ack tiket keluhan (PARTIAL)

```mermaid
sequenceDiagram
  autonumber
  participant S as Sekolah atau ortu
  participant T as Sistem tiket
  participant K as Chef atau kitchen
  participant O as Owner
  participant L as Ledger

  S->>T: kirim keluhan
  T->>K: buat tiket wajib ACK
  Note over K: Tenggat ACK tercatat di ledger
  alt ACK dalam tenggat
    K->>T: tindakan + bukti perbaikan
    T->>S: kabari perbaikan
    T->>L: tulis event tiket tertutup
  else lewat tenggat
    T->>O: eskalasi ke owner
    O->>T: ambil alih atau tugaskan
    T->>L: tulis event eskalasi
  end
```

## S11 — Pengalihan sisa ke Food Bank (CUT)

Alur ini butuh cek kelayakan waktu dan suhu yang datanya belum ada.

```mermaid
sequenceDiagram
  autonumber
  participant QC as Hasil QC kuadran
  participant E as Pemeriksa kelayakan
  participant W as Gudang food bank
  participant B as Program benefit karyawan
  participant L as Ledger

  QC->>E: sisa + suhu simpan + waktu tutup
  alt lolos batas waktu dan suhu
    E->>W: ajukan pengalihan
    W-->>E: terima atau tolak
    E->>L: tulis event pengalihan
  else tidak lolos
    E->>B: hanya untuk konsumsi internal
    E->>L: tulis event limbah atau kompos
  end
  Note over E: Sisa piring bukan otomatis layak donasi
```

## S12 — Re-optimasi menu: jarak dan musim (PARTIAL)

`m4_menu.py` sudah memvalidasi gizi dan biaya dari angka per 100 g.

```mermaid
sequenceDiagram
  autonumber
  actor O as Owner
  participant M as Planner menu M4
  participant G as Data jarak dan musim
  participant W as Riwayat sisa
  participant L as Ledger

  O->>M: minta usulan menu periode berikut
  M->>G: ambil jarak dapur ke supplier
  M->>W: ambil tren sisa per menu
  M->>M: hitung gizi dan biaya per porsi
  alt dapur dekat supplier
    M-->>O: prioritas bahan segar
  else dapur jauh atau akses sulit
    M-->>O: prioritas bahan awet
  end
  O->>M: tetapkan rencana
  M->>L: tulis event rencana menu
  Note over M: Bukti belum cukup bila sampel sedikit
```

## S13 — Alert keracunan → portal medis → trace (FAKE)

Hero flow kandidat B; di dokumen akhirnya turun jadi panel konteks.

```mermaid
sequenceDiagram
  autonumber
  participant S as Sekolah
  participant T as Triase M3
  participant L as Ledger
  participant RS as Portal medis
  participant G as PNS atau Kepdinas
  participant K as Kitchen

  S->>T: laporan gejala beberapa siswa
  T->>T: klaster gejala dan batch terkait
  alt klaster melewati ambang
    T->>L: tulis event dugaan insiden
    T->>RS: kirim peringatan dini + jumlah terpapar
    RS-->>T: konfirmasi kesiapan IGD
    T->>L: trace backward batch ke supplier
    L-->>G: rantai asal usul lengkap
    G->>K: tangguhkan izin sementara
    K->>L: tulis event penangguhan
  else kasus tunggal
    T->>L: catat sebagai keluhan biasa
  end
```

## S14 — Pencairan saldo supplier UMKM (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant L as Ledger
  participant O as Owner
  participant G as Verifikator pemerintah
  participant W as Wallet supplier
  participant Sup as Supplier UMKM

  L->>O: bukti lengkap terkumpul
  O->>O: cek tidak ada insiden aktif
  O->>G: ajukan pencairan
  alt ada temuan atau insiden
    G-->>W: tahan dana
    G->>Sup: kabari alasan penahanan
  else bersih
    G-->>W: cairkan
    W->>Sup: saldo masuk
    W->>L: tulis event pembayaran
  end
```

## S15 — Auto-scheduling sidak PNS (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant R as Mesin penjadwal
  participant P as PNS inspektur
  participant K as Kitchen
  participant L as Ledger
  participant G as Kepdinas

  R->>R: pilih kitchen berbobot risiko M6
  R->>P: tugaskan sidak mendadak
  P->>K: datang tanpa pemberitahuan
  P->>L: catat temuan + foto
  L-->>G: ringkasan temuan
  alt temuan berat
    G->>K: minta perbaikan bertenggat
  else temuan ringan
    G->>K: catatan perbaikan
  end
```

## S16 — Siklus izin lokasi (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant O as Owner
  participant G as PNS atau Kepdinas
  participant L as Ledger
  participant K as Kitchen

  O->>G: ajukan izin lokasi baru
  G->>L: periksa riwayat dan temuan
  alt riwayat bersih
    G->>K: izin aktif
  else ada temuan terbuka
    G->>K: izin evaluasi atau ditangguhkan
  end
  G->>L: tulis event perubahan status
  L-->>O: status terlihat di dashboard
  Note over G: Pencabutan butuh konfirmasi Kepdinas
```

## S17 — Kitchen Cup bulanan (CUT)

```mermaid
sequenceDiagram
  autonumber
  participant P as Publik
  participant C as Papan peringkat
  participant Q as Data QC dan gizi
  participant S as Sentimen
  participant L as Ledger

  P->>C: kirim voting
  C->>Q: ambil skor QC bulan ini
  C->>S: ambil sentimen siswa
  C->>C: hitung rasio harga terhadap porsi
  C-->>P: peringkat bulanan
  C->>L: tulis event hasil
  Note over C: Tidak membantu keputusan harian owner
```

## S18 — Opt-out + realokasi porsi (CUT)

```mermaid
sequenceDiagram
  autonumber
  actor O as Orang tua
  participant P as Portal ortu
  participant K as Kitchen
  participant L as Ledger
  participant X as Siswa lain

  O->>P: aktifkan opt-out X hari
  P->>K: kurangi pesanan sebelum batas dapur
  alt sebelum batas waktu
    K->>K: realokasi porsi
    K->>L: tulis event realokasi
    L-->>X: tambahan porsi tercatat
  else lewat batas waktu
    P-->>O: opt-out ditolak
    K->>L: tulis event porsi tetap
  end
```

## S19 — Metering kuota analisis (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant U as Owner
  participant A as Gateway analisis
  participant M as Metering
  participant L as Ledger

  U->>A: minta satu analisis
  A->>M: cek sisa kuota paket
  alt kuota masih ada
    M-->>A: izin
    A->>A: jalankan analisis
    A->>M: catat pemakaian 1000 unit
    M->>L: tulis event pemakaian
    A-->>U: hasil analisis
  else kuota habis
    M-->>A: tolak
    A-->>U: minta upgrade paket
  end
```

## S20 — Fraud price-to-portion (CUT)

```mermaid
sequenceDiagram
  autonumber
  participant S as Foto porsi siswa
  participant F as Pemeriksa fraud
  participant I as Faktur supplier
  participant G as Pemerintah
  participant L as Ledger

  S->>F: foto porsi nyata
  F->>F: estimasi gramasi lauk
  F->>I: bandingkan harga tagihan
  alt selisih melewati ambang
    F->>G: alert ketidaksesuaian
    F->>L: tulis event alert
    G->>L: minta bukti tambahan
  else dalam toleransi
    F->>L: tulis event lolos
  end
  Note over F: Foto bukan bukti fraud tanpa faktur
```

## S21 — Laporan harian ke orang tua (CUT)

```mermaid
sequenceDiagram
  autonumber
  participant QC as Hasil QC dan sisa
  participant P as Portal ortu
  actor O as Orang tua
  participant L as Ledger

  QC->>P: ringkas menu dan kecenderungan habis
  P->>P: filter alergi dan status halal
  O->>P: buka riwayat anak
  P-->>O: riwayat + catatan
  O->>P: tandai alergi baru
  P->>L: tulis event perubahan profil
```

## S22 — Sampling 100 foto per tingkat (CUT)

```mermaid
sequenceDiagram
  autonumber
  participant S as Siswa atau guru
  participant I as Ingest sampling
  participant Q as QC massal
  participant G as Grading kitchen
  participant L as Ledger

  loop sampai 100 foto per tingkat
    S->>I: foto makanan saat dibuka
    I->>Q: kirim ke QC
    Q-->>I: temuan per foto
  end
  I->>I: hitung kecukupan sampel
  alt sampel kurang dari target
    I-->>G: status perlu verifikasi
  else sampel cukup
    I->>G: skor grading kitchen
    G->>L: tulis event grading
  end
```

## S23 — Mode swasta: checklist ringan (CUT)

```mermaid
sequenceDiagram
  autonumber
  actor C as Chef swasta
  participant K as Checklist
  participant L as Ledger
  actor O as Owner swasta

  C->>K: buka checklist harian
  C->>K: centang item wajib
  alt ada item gagal
    K-->>C: minta perbaikan
    C->>K: unggah bukti perbaikan
  end
  K->>L: tulis event checklist selesai
  L-->>O: status kepatuhan harian
```

## S24 — Subsidi silang 3T (FAKE)

```mermaid
sequenceDiagram
  autonumber
  participant D as Data wilayah
  participant A as Alokasi subsidi
  participant G as Pemerintah
  participant L as Ledger
  participant S as Sekolah

  D->>A: kirim indikator keterjangkauan
  A->>A: kelompokkan sekolah bersubsidi
  alt sekolah kota atau mampu
    A-->>G: usul tanpa subsidi
  else daerah tertinggal
    A-->>G: usul benefit lebih besar
  end
  G->>L: tulis event keputusan alokasi
  L-->>S: kuota porsi terlihat
```

## S25 — Agen AI percepat perizinan (CUT)

```mermaid
sequenceDiagram
  autonumber
  participant O as Owner
  participant Ag as Agen AI
  participant D as Basis data izin
  participant P as PNS
  participant L as Ledger

  O->>Ag: ajukan berkas izin
  Ag->>D: cek kelengkapan dan riwayat
  alt berkas lengkap
    Ag->>P: kirim ringkasan siap putus
    P->>L: tulis event keputusan
  else ada kekurangan
    Ag-->>O: daftar kekurangan spesifik
    O->>Ag: unggah perbaikan
  end
  Note over Ag: Agen mengusulkan, manusia memutuskan
```

---

## S26 — Live pantau dapur T1 adaptif (SPEC_ONLY)

Bukan turunan `meal-qc-requirements.txt`: alur ini lahir dari riset repo
(`research/LIVE-STREAMING.md`) dan diputuskan di `adr/0005-live-monitor-t1-adaptive.md`.
Status **SPEC_ONLY** — belum ada endpoint; AC di `specs/F11-live-kitchen-monitor.md`.

```mermaid
sequenceDiagram
  autonumber
  participant K as Kru dapur
  participant B as Browser D05
  participant A as FastAPI
  participant C as CCTV ONVIF
  participant V as provider gateway Vision

  K->>B: nyalakan pantauan (kamera HP atau cctv1)
  B->>A: GET /v1/qc/live/policy
  A-->>B: 6 rung + aturan anggaran (live-policy-1)
  B->>B: ukur uplink dari frame percobaan, pilih rung
  loop tiap interval rung (5-20 dtk)
    alt kamera HP
      B->>B: canvas.toBlob sesuai rung
      B->>A: POST /v1/qc/photos mode=monitoring Idempotency-Key
    else CCTV
      B->>A: GET /v1/qc/live/cctv1.jpg
      A->>C: GET snapshot (Digest, timeout 3 dtk)
      C-->>A: image/jpeg
      A->>A: resize + mask persegi
    end
    A->>A: precheck + simpan live_frames (gate=monitoring_only)
    A-->>B: 200 {frame_id, gate: monitoring_only}
    Note over A: tanpa inferensi di mode=monitoring
  end
  opt owner ingin verdict dari frame itu
    B->>A: POST mode=qc (frame sama, key qc-frame_id)
    A->>V: classify (wajib lewat provider gateway terdaftar, P1)
    V-->>A: AiResult
    A-->>B: 200 {verdict, confidence, gate}
  end
  Note over B,A: turun satu rung setelah 2 gagal, naik satu setelah 3 sukses
```

**Yang membuat alur ini murah:** tidak ada WebRTC, TURN, HLS, RTSP, atau transcoder. Kamera
CCTV dibaca sebagai **JPEG per permintaan** lewat URL snapshot ONVIF, bukan sebagai stream.
**Yang membuatnya jujur:** `mode=monitoring` tidak pernah menghasilkan verdict (I11), sehingga
frame pemantauan tidak bisa diklaim sebagai bukti mutu pangan.

---

## Verifikasi render

Seluruh blok mermaid di `docs/*.md` dirender dengan `@mermaid-js/mermaid-cli@12.2.0` (global npm, prefix `~/.npm-global`; Chromium `/usr/bin/google-chrome`), **64 blok, 0 gagal**:

- 7 di `MEAL-QC-INFERENCE.md` → `diagrams/meal-qc-inference-*.svg`
- 26 di file ini → `diagrams/meal-qc-sequences-*.svg`
- 17 di `USER-JOURNEY-AND-UX.md` (11 journey + 6 alur modalitas) → `diagrams/user-journey-and-ux-*.svg`
- 15 sisanya di dokumen SDD lama

Sekali setup, lalu render ulang kapan saja (tanpa argumen = semua `docs/*.md`; bisa juga `./render-diagrams.sh docs/X.md`):

```bash
npm install -g @mermaid-js/mermaid-cli@12.2.0
cd ~/ai-builder-cup-26-hackathon && ./render-diagrams.sh
# blok: 64, gagal: 0, svg: 64
```

`render-diagrams.sh` mengekstrak tiap blok mermaid, merender dengan `puppeteer.json` (`--no-sandbox`), dan keluar non-zero bila ada yang gagal — jumlah SVG selalu bisa dicocokkan dengan jumlah blok.
