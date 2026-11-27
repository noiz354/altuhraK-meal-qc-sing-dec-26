# USER JOURNEY & UX — MEAL QC (MBG/SPPG)

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Turunan dari `meal-qc-requirements.txt`, `MEAL-QC-INFERENCE.md`, dan 25 alur di `MEAL-QC-SEQUENCES.md`.
Fokus: **11 aktor** (journey masing-masing) + **UX untuk 7 modalitas**: foto, video, audio, live streaming, konektivitas, chat app, analisis online.

Legenda status:

| Tag | Arti |
|---|---|
| **LIVE** | Bisa didemokan hari ini dengan kode yang ada (69 test) |
| **PARTIAL** | Logika ada di `kitchen-qc/app/ml/`, belum ada layar |
| **SEED** | Layar jadi, datanya simulasi — jangan diklaim fungsional |
| **CUT** | Di luar demo; ada di dokumen sebagai roadmap |

Legenda skor journey (mermaid): **1 = tersendat/berisiko gagal, 5 = mulus**. Skor rendah adalah temuan desain, bukan nilai produk.

---

## 0. Tujuh keputusan UX yang mengikat

1. **Satu layar = satu keputusan.** Tidak ada "dashboard AI" yang menampung 5 pekerjaan.
2. **Hanya Kitchen Owner yang punya layar interaktif penuh.** 10 aktor lain muncul sebagai *bukti masuk* (evidence card) atau *penerima tindak lanjut* di layar Owner — sesuai keputusan di `MEAL-QC-INFERENCE.md`.
3. **Observasi dan kesimpulan dipisah visual.** Kartu bukti berlabel `Terlihat` (foto/audio/angka) vs `Tafsiran` (rekomendasi AI). Warna dan posisi berbeda, tidak pernah satu baris.
4. **Confidence selalu terlihat, fallback selalu mungkin.** Foto buram → tetap diterima sebagai bukti lemah dengan status `Perlu verifikasi`, bukan ditolak.
5. **Capture maksimal 3 tap, tanpa form panjang.** Field wajib hanya: bukti (foto/audio/video) + otomatis (waktu, lokasi, batch dari QR).
6. **Offline adalah keadaan normal, bukan error.** Antrean lokal + idempotency key; UI tidak pernah menampilkan "gagal" untuk sekadar sinyal hilang.
7. **Semua aksi berdampak butuh konfirmasi 2 tap** (P4): tap pertama memilih, tap kedua mengonfirmasi beserta konsekuensi yang tertulis.

---

## 1. Matriks aktor × modalitas

`●` = modalitas utama aktor, `○` = pendukung, `–` = tidak dipakai.

| Aktor | Foto | Video | Audio | Live | Chat | Offline | Analisis online | Status |
|---|---|---|---|---|---|---|---|---|
| Kitchen Owner / Yayasan | ● | ● | ● | ○ | ● | ○ | ● | LIVE/PARTIAL |
| Chef / Staf Dapur | ● | ● | ○ | ● | ○ | ● | ○ | CUT |
| Supplier UMKM | ● | – | ○ | – | ● | ● | ○ | CUT |
| Dispatcher | ● | ○ | ○ | ○ | ● | ● | – | CUT |
| Siswa | ● | – | ○ | – | ● | ● | ● | CUT |
| Guru / Staf Katering | ● | ○ | ● | – | ● | ● | ● | CUT |
| Kepsek & Satpam | ○ | – | – | ● | ● | ○ | – | CUT |
| Orang Tua | – | – | ○ | – | ● | ● | ○ | CUT |
| PNS Inspektur & Kepdinas | ● | ● | ● | ● | ● | ○ | ● | SEED |
| Tenaga Medis / RS | – | ○ | – | – | ● | ○ | ● | SEED |
| Platform Admin | – | – | – | – | ○ | – | ● | SEED |

Beban desain per modalitas (dipakai di §4):

| Modalitas | Aktor yang butuh | Kompleksitas | Risiko demo |
|---|---|---|---|
| Foto | 9 dari 11 | sedang | rendah — sudah jalan (F01) |
| Audio | 8 | sedang | sedang — STT perlu jaringan |
| Video | 6 | tinggi | tinggi — ukuran + durasi |
| Live streaming | 4 | tinggi | **sangat tinggi** — butuh ingest RTSP |
| Chat app | 10 | sedang | sedang — webhook + verifikasi tanda tangan |
| Offline | 8 | sedang | rendah — antrean lokal |
| Analisis online | 6 | sedang | rendah — job + progres |

---

## 2. Journey per aktor

### 2.1 Kitchen Owner / Yayasan — **LIVE**

Tujuan: memutuskan **revisi menu batch berikutnya**, **pengalihan sisa**, atau **tindak lanjut insiden** — dari bukti, bukan dari laporan verbal.

```mermaid
journey
  title Kitchen Owner: pagi sampai keputusan
  section Masuk
    Buka app dan lihat 3 kartu tugas: 5: Owner
    Pilih batch yang perlu evaluasi: 4: Owner
  section Audit sisa
    Lihat foto before-after per kuadran: 4: Owner
    Cek confidence dan kecukupan sampel: 3: Owner
    Tandai menu perlu revisi: 5: Owner
  section Sinyal lapangan
    Putar voice note dan baca transkrip: 4: Owner
    Tonton klip POV 15 detik: 4: Owner
    Konfirmasi tindak lanjut: 5: Owner
  section Keputusan menu
    Bandingkan jarak supplier dan musim: 3: Owner
    Tetapkan rencana berikutnya: 5: Owner
```

| Aspek | Definisi |
|---|---|
| Layar | 3 (S08 audit, S09 sinyal, S12 rencana) + role switcher |
| Bukti yang terlihat | persentase sisa per Q1–Q4, confidence, jumlah sampel, transkrip + urgensi, klip POV, jarak supplier, status izin, sisa kuota |
| Aksi | `Tandai Menu Perlu Revisi`, `Konfirmasi Tindak Lanjut`, `Tetapkan Rencana Berikutnya` |
| Modalitas | foto (utama), audio, video POV, chat (ringkasan masuk), analisis (kuadran) |
| Offline | baca cache 24 jam; aksi tulis diantrekan |
| Tidak pernah melihat | identitas siswa individual, harga supplier lain, data medis mentah |

### 2.2 Chef / Staf Dapur — **CUT**

Tujuan: menjalankan batch sesuai SOP dan mengirim bukti tanpa menghentikan masak.

```mermaid
journey
  title Chef: satu batch
  section Mulai
    Scan QR batch: 5: Chef
    Lihat 6 langkah SOP: 4: Chef
  section Memasak
    Tandai langkah selesai: 3: Chef
    Rekam klip bukti 10 detik: 3: Chef
  section Serah
    Unggah bukti rasa dan bersih: 2: Chef
    Serahkan ke dispatcher: 4: Chef
```

Kesulitan utama: tangan basah/berminyak. Karena itu semua kontrol minimal 56 px, tanpa dropdown, dan klip otomatis berhenti di 10 detik. Status CUT karena SOP tracker belum ada di kode (`MEAL-QC-SEQUENCES.md` S04 = PARTIAL).

### 2.3 Supplier UMKM — **CUT**

```mermaid
journey
  title Supplier: kirim dan dibayar
  section Kirim
    Terima PO lewat chat: 4: Supplier
    Antar bahan dan tunjukkan QR: 4: Supplier
  section Verifikasi
    Tunggu staf gudang menimbang: 2: Supplier
    Lihat bukti terima: 4: Supplier
  section Dibayar
    Cek saldo dan status pencairan: 3: Supplier
    Terima notifikasi cair: 5: Supplier
```

Titik gesek: menunggu penimbangan tanpa informasi. Desain: tampilkan status `diterima / ditimbang / diverifikasi` sebagai 3 titik, bukan spinner.

### 2.4 Dispatcher — **CUT**

Tujuan: dua fase, dua tombol. Tidak ada formulir.

```mermaid
journey
  title Dispatcher: antar lalu jemput
  section Fase antar
    Lihat 4 sekolah berurutan: 5: Dispatcher
    Foto muat dan mobil: 3: Dispatcher
    Satu tap sampai di gerbang: 5: Dispatcher
  section Serah terima
    Tunggu TTD guru: 2: Dispatcher
    Satu tap selesai: 4: Dispatcher
  section Fase jemput
    Hitung ompreng kembali: 2: Dispatcher
    Foto bongkar dan kirim: 4: Dispatcher
```

Skor terendah ada di `tunggu TTD` dan `hitung ompreng` — keduanya sengaja dibuat 1 tap + kamera, tanpa input angka manual kecuali selisih.

### 2.5 Siswa — **CUT**

```mermaid
journey
  title Siswa: makan lalu lapor
  section Terima
    Terima ompreng: 4: Siswa
  section Makan
    Buka tutup dan foto: 3: Siswa
    Makan: 2: Siswa
  section Lapor
    Pilih 3 emoji rasa: 4: Siswa
    Kirim keluhan suara 10 detik: 3: Siswa
```

Foto siswa adalah sampel massal (target 100/tingkat). Karena itu UI hanya 2 kontrol: tombol kamera besar dan 3 emoji. Tidak ada login per anak — memakai QR kelas dari guru.

### 2.6 Guru / Staf Katering Sekolah — **CUT**

```mermaid
journey
  title Guru: terima dan nilai
  section Terima
    Cek jumlah ompreng: 3: Guru
    TTD digital: 4: Guru
  section Sampling
    Foto 10 ompreng acak: 3: Guru
    Tandai kondisi mencurigakan: 4: Guru
  section Tindak lanjut
    Buat tiket keluhan: 3: Guru
    Pantau ACK dari dapur: 4: Guru
```

### 2.7 Kepsek & Satpam — **CUT**

```mermaid
journey
  title Satpam dan Kepsek: gerbang
  section Kedatangan
    Lihat jadwal mobil: 4: Satpam
    Izinkan masuk satu tap: 5: Satpam
  section Verifikasi
    Cocokkan jumlah ompreng: 3: Satpam
  section Eskalasi
    Kepsek menerima alert darurat: 2: Kepsek
    Kepsek menghubungi dinas: 3: Kepsek
```

Satpam memakai layar paling sederhana dari semua aktor: satu daftar, satu tombol. Live view gerbang (CCTV) hanya sebagai konteks, bukan kontrol.

### 2.8 Orang Tua — **CUT**

```mermaid
journey
  title Orang tua: memantau
  section Notifikasi
    Terima ringkasan harian via chat: 4: Ortu
  section Memeriksa
    Buka riwayat dan kecenderungan habis: 3: Ortu
    Cek alergi dan halal: 4: Ortu
  section Bertindak
    Aktifkan opt-out bekal: 3: Ortu
    Kirim laporan keracunan: 1: Ortu
```

Skor 1 pada laporan keracunan adalah disengaja: tombol darurat harus terlihat menakutkan dan tidak nyaman ditekan, tetapi tetap 2 tap.

### 2.9 PNS Inspektur & Kepdinas — **SEED**

```mermaid
journey
  title PNS: sidak terjadwal
  section Penugasan
    Terima tugas sidak mendadak: 3: PNS
    Lihat riwayat dan skor risiko dapur: 4: PNS
  section Di lokasi
    Rekam POV inspeksi: 3: PNS
    Catat 5 temuan dengan foto: 3: PNS
  section Tindak lanjut
    Kirim temuan ke Kepdinas: 4: PNS
    Kepdinas memutuskan status izin: 4: Kepdinas
```

### 2.10 Tenaga Medis / RS — **SEED**

```mermaid
journey
  title RS: peringatan dini
  section Alert
    Terima alert dengan batch dan jumlah terpapar: 3: Medis
    Cek komposisi menu dan alergi: 3: Medis
  section Siaga
    Siapkan IGD sesuai perkiraan: 3: Medis
  section Umpan balik
    Konfirmasi kesiapan ke sistem: 4: Medis
```

Portal medis sengaja **tanpa** data identitas siswa; hanya jumlah, gejala, batch, dan waktu.

### 2.11 Platform Admin — **SEED**

```mermaid
journey
  title Platform: kuota dan konsultasi
  section Metering
    Lihat pemakaian analisis per owner: 4: Platform
    Tetapkan paket Free Pro Max: 4: Platform
  section Konsultasi
    Hasilkan rekomendasi per dapur: 3: Platform
    Kirim laporan bulanan: 4: Platform
```

---

## 3. Navigasi dan role switcher

Juri harus bisa berpindah perspektif tanpa login ulang; pemilik produk butuh batas yang jelas bahwa hanya Owner yang interaktif.

```mermaid
flowchart LR
  RS["Role switcher<br/>6 peran"] --> O["Owner<br/>3 layar interaktif"]
  RS --> D["Dispatcher<br/>read only seed"]
  RS --> S["Sekolah & Ortu<br/>read only seed"]
  RS --> G["PNS<br/>read only seed"]
  RS --> M["Medis<br/>read only seed"]
  RS --> P["Platform<br/>read only seed"]
  O --> L1["Layar 1<br/>Audit Q1-Q4"]
  O --> L2["Layar 2<br/>Sinyal lapangan"]
  O --> L3["Layar 3<br/>Rencana menu"]
  L1 --> X["Aksi 2 tap<br/>tulis event"]
  L2 --> X
  L3 --> X
```

Aturan: peran non-Owner diberi pita `Mode simulasi — data contoh` di atas layar, tidak bisa dihilangkan.

---

## 4. UX per modalitas

### 4.1 Foto — modalitas utama, sudah jalan (LIVE)

Alur capture dengan fallback berlapis; ini memetakan langsung ke `precheck()` + `gate()` yang sudah lulus test.

```mermaid
flowchart TB
  A["Tekan kamera"] --> B{"Panduan kuadran<br/>terlihat?"}
  B -->|ya| C["Ambil foto"]
  B -->|tidak| C
  C --> D["Kompres ke maks 1024 px<br/>dan buang EXIF"]
  D --> E{"Gelap atau blur?"}
  E -->|ya| F["Tetap simpan sebagai<br/>bukti lemah"]
  E -->|tidak| G["Kirim ke analisis"]
  F --> H["Status perlu verifikasi<br/>di kartu bukti"]
  G --> I["Verdict dan confidence"]
  H --> J["Owner memutuskan<br/>dengan penanda lemah"]
  I --> J
```

| Aturan | Nilai | Alasan |
|---|---|---|
| Resolusi kirim | maks 1024 px sisi terpanjang | sama dengan `MAX_SIDE` di `m1_vision_qc.py` |
| Ukuran maks | 8 MB (`MAX_UPLOAD_MB`) | sudah ditegakkan endpoint |
| Format | jpg, jpeg, png, heic | `ALLOWED_UPLOAD_EXTS` |
| Overlay panduan | garis 4 kuadran, 2 detik lalu hilang | mengurangi foto miring |
| Pairing | before/after dipasangkan otomatis via batch + urutan | S08 |
| Sampel | penghitung `x/10 ompreng`, `x/100 foto` | mencegah klaim dari 1 foto |
| EXIF | dibuang, lokasi diambil dari GPS aplikasi | privasi + konsistensi |

### 4.2 Video — store-and-forward, bukan live (PARTIAL)

| Aturan | Nilai |
|---|---|
| Durasi klip | 10–15 detik, auto-stop |
| Resolusi | 480p cukup untuk bukti |
| Unggah | setelah klip selesai, background, resumable |
| Yang dilihat Owner | thumbnail + pemutar inline, bukan halaman terpisah |
| POV | klip pendek, bukan stream; framing vertikal |

Video live penuh sengaja tidak dipakai: tidak ada ingest RTSP di kode dan risikonya terlalu tinggi untuk demo 3 menit.

### 4.3 Audio — voice note sebagai input utama lapangan (PARTIAL)

| Aturan | Nilai |
|---|---|
| Durasi | maks 120 detik (`ALLOWED_AUDIO_EXTS` F03) |
| Format | ogg, wav, m4a |
| Setelah rekam | transkrip tampil **sebelum** dikirim, bisa diedit 1 tap |
| Urgensi | badge `rendah / sedang / darurat` dari `m3_triage.py` |
| Gagal STT | tetap kirim audio + status `transkrip menyusul` |
| Privasi | suara tidak diputar otomatis di UI; hanya setelah tap |

### 4.4 Live streaming — hanya untuk konteks, bukan keputusan (SEED)

```mermaid
flowchart LR
  C["Kamera dapur / gerbang"] --> S{"Sumber"}
  S -->|RTSP tersedia| L["Grid live 2x2<br/>snapshot 2 detik"]
  S -->|tidak tersedia| P["Snapshot terakhir<br/>+ waktu unggah"]
  L --> B["Badge LIVE<br/>hanya bila umur < 10 detik"]
  P --> B2["Badge TERAKHIR<br/>+ jam"]
  B --> A["Owner menonton<br/>tanpa aksi"]
  B2 --> A
```

Aturan keras: **live tidak pernah memicu keputusan otomatis**. Kalau stream mati, layar menampilkan snapshot terakhir + jam, bukan layar hitam. Badge `LIVE` hanya muncul bila frame terakhir < 10 detik; selebihnya `TERAKHIR`.

Untuk demo: pakai klip dari `assets/2-video-animasi-cctv-dapur-kitchen/` yang di-loop sebagai sumber kamera, dan beri label `sumber: rekaman contoh`. Jangan mengklaim kamera fisik.

### 4.5 Konektivitas — tiga keadaan, satu antrean (LIVE untuk baca, PARTIAL untuk tulis)

```mermaid
stateDiagram-v2
  [*] --> Online
  Online --> Lemah: throughput < 50 kbps atau RTT > 2 detik
  Lemah --> Online: pulih
  Lemah --> Offline: tidak ada respons 10 detik
  Online --> Offline: tidak ada jaringan
  Offline --> Antrean: pengguna menekan aksi
  Antrean --> Sinkron: jaringan kembali
  Sinkron --> Online: semua terkirim
  Sinkron --> Konflik: server menolak idempotency
  Konflik --> Antrean: pengguna memilih ulang
```

| Keadaan | Yang terlihat | Yang dilakukan sistem |
|---|---|---|
| Online | tidak ada banner | kirim langsung |
| Lemah | banner kuning `Sinyal lemah — bukti dikirim bertahap` | unggah bertahap, thumbnail dulu |
| Offline | banner abu `Offline — 3 bukti menunggu` | simpan lokal + idempotency key |
| Sinkron | banner biru dengan progres persen | kirim ulang berurutan |
| Konflik | kartu `Bukti sudah pernah terkirim` | tawarkan lihat hasil |

Aturan: **tidak ada tombol "coba lagi" manual** untuk unggahan; hanya `Lihat antrean`. Idempotency key = `batch_id + jenis_bukti + hash_gambar`, jadi unggah ganda tidak menggandakan bukti.

### 4.6 Chat app — WhatsApp masuk, thread internal untuk ACK (SEED)

```mermaid
sequenceDiagram
  autonumber
  actor O as Orang tua atau guru
  participant WA as WhatsApp Cloud API
  participant WH as Webhook meal-qc
  participant T as Triase M3
  participant UI as Layar 2 Owner
  participant L as Ledger

  O->>WA: kirim voice note atau foto keluhan
  WA->>WH: event pesan + tanda tangan
  WH->>WH: verifikasi tanda tangan dan anti-replay
  alt tanda tangan valid
    WH->>T: transkripsi dan klasifikasi urgensi
    T->>L: tulis event laporan
    T->>UI: munculkan kartu bukti
    UI-->>O: balasan otomatis berisi nomor tiket
  else tidak valid
    WH-->>WA: tolak 401
  end
```

| Aturan | Nilai |
|---|---|
| Kanal masuk | WhatsApp Cloud API (skill `whatsapp-webhooks`) |
| Verifikasi | `X-Hub-Signature-256` + anti-replay, pola sama dengan `security.verify()` |
| Balasan | maksimal 1 pesan otomatis per tiket (nomor tiket + tenggat ACK) |
| Thread internal | hanya untuk Action-to-Ack; bukan chat bebas |
| Tanpa nomor WA | fallback: form 3 field di PWA |
| Privasi | isi chat tidak pernah tampil penuh di layar Medis |

### 4.7 Analisis online — job, progres, kuota (PARTIAL)

```mermaid
stateDiagram-v2
  [*] --> Diterima
  Diterima --> Antre: kuota tersedia
  Diterima --> Ditolak: kuota habis
  Antre --> Berjalan: worker mengambil job
  Berjalan --> Selesai: confidence >= ambang
  Berjalan --> PerluVerifikasi: confidence rendah atau evidence kosong
  Berjalan --> Gagal: model error 3 kali
  Gagal --> Antre: retry berikutnya
  Selesai --> [*]
  PerluVerifikasi --> [*]
  Ditolak --> [*]
```

| Keadaan | Komponen UI | Teks |
|---|---|---|
| Antre | chip abu + posisi | `Menunggu — 2 di depan` |
| Berjalan | progress bar indeterminate | `Menganalisis 10 ompreng` |
| Selesai | badge hijau + confidence | `Selesai · keyakinan 0,82` |
| PerluVerifikasi | badge kuning + alasan | `Perlu verifikasi · bukti kurang` |
| Gagal | badge merah + retry otomatis | `Gagal sementara — dicoba lagi` |
| Kuota habis | kartu upgrade | `Kuota analisis habis (4/4)` |

Aturan: satu foto diselesaikan sinkron (< 2 detik, sudah jalan di endpoint); 100 foto menjadi job dengan progres. Kuota ditampilkan sebagai `terpakai/total`, tidak pernah sebagai angka sisa yang menakutkan.

---

## 5. Inventaris layar

| Layar | Aktor | Modalitas | Offline | Status |
|---|---|---|---|---|
| S1 Audit batch Q1–Q4 | Owner | foto, analisis | baca cache | PARTIAL |
| S2 Sinyal lapangan | Owner | audio, video POV, chat, foto | baca cache | PARTIAL |
| S3 Rencana menu | Owner | foto, tabel, analisis | baca cache | PARTIAL |
| S4 Capture cepat | Chef, Guru, Siswa, Dispatcher | foto, audio, video | tulis antre | PARTIAL |
| S5 Batch SOP | Chef | video, foto, live | tulis antre | CUT |
| S6 Dispatcher 2 fase | Dispatcher | foto, GPS | tulis antre | CUT |
| S7 Gerbang sekolah | Satpam, Kepsek | live, foto | baca cache | CUT |
| S8 Serah terima + TTD | Guru | foto, tanda tangan | tulis antre | CUT |
| S9 Portal ortu | Ortu | chat, audio | baca cache | CUT |
| S10 Sidak PNS | PNS, Kepdinas | video POV, foto, audio | tulis antre | SEED |
| S11 Portal medis | Medis | chat, tabel | baca cache | SEED |
| S12 Metering platform | Platform | tabel, analisis | – | SEED |

---

## 6. Pola keadaan yang wajib ada di setiap layar

| Keadaan | Wajib tampil | Dilarang |
|---|---|---|
| Kosong | alasan kosong + 1 aksi | ilustrasi tanpa penjelasan |
| Memuat | skeleton 3 baris | spinner penuh layar |
| Confidence rendah | badge + alasan + tombol verifikasi | menyembunyikan angka |
| Offline | banner + jumlah antrean | toast "gagal" |
| Error model | kartu `Perlu verifikasi` + retry otomatis | layar error kosong |
| Data simulasi | pita `Mode simulasi` | menyamarkan sebagai data nyata |
| Aksi destruktif | 2 tap + konsekuensi tertulis | konfirmasi 1 tap |

---

## 7. Batasan lapangan & aksesibilitas

| Batasan | Keputusan desain |
|---|---|
| Sinar matahari | kontras minimum 4,5:1; teks 16 px minimum |
| Tangan basah/sarung | target sentuh 56 px; tanpa swipe-wajib |
| Satu tangan | aksi utama di 40% bawah layar |
| Sinyal buruk | tanpa font/ikon eksternal; aset < 200 KB |
| Bahasa | label Bahasa Indonesia, tanpa istilah teknis (`confidence` → `keyakinan`) |
| Buta warna | status memakai ikon + teks, bukan warna saja |
| Perangkat lama | tanpa WebGL; kamera via `<input capture>` |

---

## 8. Wireframe terstruktur (bukan gambar)

### S1 — Audit batch Q1–Q4

| Urutan | Region | Isi | Aksi |
|---|---|---|---|
| 1 | Header | nama batch, waktu masak, jumlah ompreng | – |
| 2 | Strip keyakinan | `keyakinan 0,82` + `10/10 ompreng` | tap → penjelasan singkat |
| 3 | Grid kuadran | 4 kartu Q1–Q4: persentase sisa + foto after | tap → foto before/after |
| 4 | Baris anomali | `sayur layu terdeteksi di 2 ompreng` (label `Tafsiran`) | tap → buka bukti |
| 5 | Ringkasan sisa | total sisa + ambang keputusan | – |
| 6 | Aksi utama | tombol `Tandai Menu Perlu Revisi` | 2 tap |

### S2 — Sinyal lapangan

| Urutan | Region | Isi | Aksi |
|---|---|---|---|
| 1 | Header | jumlah sinyal baru + tenggat ACK | – |
| 2 | Kartu audio | waveform, transkrip, badge urgensi | putar / edit transkrip |
| 3 | Kartu video | thumbnail POV + durasi + batch | putar inline |
| 4 | Kartu chat | kutipan WhatsApp + nomor tiket | buka thread |
| 5 | Aksi utama | `Konfirmasi Tindak Lanjut` | 2 tap → tulis event ACK |

### S3 — Rencana menu

| Urutan | Region | Isi | Aksi |
|---|---|---|---|
| 1 | Header | dapur terpilih + periode | ganti dapur |
| 2 | Faktor | jarak supplier, musim, tren sisa | – |
| 3 | Usulan | 3 opsi menu + alasan singkat | pilih satu |
| 4 | Panel konteks | status izin + sisa kuota | – |
| 5 | Aksi utama | `Tetapkan Rencana Berikutnya` | 2 tap |

### S4 — Capture cepat (dipakai 4 aktor)

| Urutan | Region | Isi | Aksi |
|---|---|---|---|
| 1 | Viewfinder | overlay kuadran, auto-fokus | tap = ambil |
| 2 | Mode | `Foto` / `Suara` / `Video 10 dtk` | ganti mode |
| 3 | Konteks otomatis | batch dari QR, waktu, lokasi | koreksi manual (opsional) |
| 4 | Kirim | status antrean + jumlah menunggu | kirim (1 tap) |

---

## 9. Traceability journey → kode

| Journey | Kode/pendukung | Status nyata |
|---|---|---|
| S1 audit foto | `POST /v1/qc/photos`, `m1_vision_qc.precheck`, `ai_contract.gate` | 69 test lulus; kuadran Q1–Q4 belum ada |
| S2 audio | `m3_triage.py` (logika), skill `vultr-inference-media` (STT) | belum ada endpoint |
| S2 video POV | tidak ada | hanya tampilan |
| S3 menu | `m4_menu.py` + AKG di `config.py` | AKG masih asumsi (D11) |
| S4 capture online | `precheck` + `gate` + `store.py` | jalan untuk foto |
| S4 offline | tidak ada | butuh service worker |
| Chat WhatsApp | `security.verify` + skill `whatsapp-webhooks` | belum ada route |
| Analisis job | tidak ada | sinkron saja |

---

## 10. Yang sengaja tidak dibuat, dan yang belum diputuskan

Tidak dibuat di demo: portal terpisah per aktor, chat bebas, live streaming dua arah, opt-out ortu, Kitchen Cup, pencairan dana, fraud price-to-portion (semua CUT di `MEAL-QC-SEQUENCES.md`).

OPEN-QUESTION (jangan diisi karangan):

1. Ambang confidence untuk badge hijau vs kuning.
2. Batas sampel minimum per keputusan (10 ompreng / 100 foto masih asumsi).
3. Apakah live streaming masuk demo sebagai rekaman berlabel, atau dilepas sama sekali.
4. Sumber CCTV: RTSP milik siapa, dan siapa yang boleh melihat.
5. Retensi bukti (foto/audio/video) dan hak hapus untuk ortu.
6. Nomor WhatsApp resmi untuk kanal masuk.