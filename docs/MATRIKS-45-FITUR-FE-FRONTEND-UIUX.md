# MATRIKS 45 LAYAR + FRONTEND + REFERENSI UI/UX — Penjelasan Level SMA

> Aturan induk: fitur backend tetap F01–F11 (`docs/specs/F01..F11`, `docs/05-TRACEABILITY.md` §2). Setiap layar 00–45 menginduk ke satu Fitur via `Feature ID` di `docs/fitur-layar/NN-*/spec.md`; layar tanpa induk mendapat F12–F45 (`docs/specs/F12..F45`). Layar bukan fitur baru yang berdiri sendiri.

Tanggal: 2026-11-28 · Bahasa: Indonesia sederhana
Sumber: `docs/05-TRACEABILITY.md`, `docs/TECH-STACK-TERPASANG.md`, `mockup/app.js`

## Petunjuk baca (bayangkan seperti rapor sekolah)

Bayangkan Meal QC seperti **laporan rapor** untuk program makan gratis di sekolah.
Proyek ini adalah aplikasi yang membantu dapur-dapur (SPPG) dan sekolah memutuskan
apa yang harus dilakukan. Setiap fitur di bawah dinilai dengan tiga label:

| Label | Artinya | Contoh sehari-hari |
|---|---|---|
| **BUILD** | Sudah jadi dan sudah diuji | Ada makanan, sudah dimasak, sudah dicicipi |
| **PARTIAL** | Setengah jadi | Bahan sudah disiapkan, tinggal dimasak |
| **SPEC_ONLY** | Baru ditulis di kertas, belum ada kode | Rencana di buku tulis, belum beli bahan |
| **FAKE/SIMULASI** | Pura-pura (data contoh, bukan nyata) | Contoh soal di buku, bukan ujian beneran |

"Test lulus" berarti ada pemeriksaan otomatis yang sudah dijalankan dan hasilnya
benar. Semua angka test di file ini diambil dari `docs/05-TRACEABILITY.md`.

## Belakang aplikasi ini (tech stack)

| Barang | Apa itu? | Status |
|---|---|---|
| Python + FastAPI | Bahasa pemrograman + alat membuat web server | **Dipakai** |
| SQLite | Buku catatan digital kecil | **Dipakai** |
| httpx ke provider gateway | Alat telepon ke "otak AI" (penyedia model) | **Dipakai** |
| Pillow + HEIC | Alat melihat foto, termasuk foto iPhone | **Dipakai** |
| pytest | Alat memeriksa otomatis | **98 lulus** (lihat alasan di bawah) |
| React, Vite, Next, Tailwind | Alat membuat tampilan web modern | Terpasang, **belum dipakai** |
| Postgres, Celery, Redis, dll | Alat untuk skala besar | Terpasang, **belum dipakai** |
| Docker compose | Mesin virtual untuk jalanin server | File ada, **belum pernah jalan** |

Total terpasang 30 alat, yang dipakai hanya 7. Yang 23 sisanya seperti alat masak
yang masih di kardus — sudah beli, belum dipakai.

## Matriks backend (F01–F11)

| Fitur | Cerita 1 kalimat | Status | Keterangan |
|---|---|---|---|
| F01 Vision QC | Foto makanan dilihat AI, nilainya PASS/WARN/FAIL | **BUILD** | Satu-satunya yang selesai penuh. Ada endpoint `POST /v1/qc/photos` + 20 contoh uji lulus |
| F02 SOP Halal RAG | Tanya aturan halal dari dokumen | **PARTIAL** | Logikanya ada, belum ada API/UI; juga **terblokir**: provider gateway tidak punya embedding/rerank |
| F03 Voice log | Dapur kirim catatan suara, jadi teks + log | **PARTIAL** | Bagian suara (FR-1) sudah ada endpoint; TTS (FR-2) **terblokir**; triase/webhook belum |
| F04 Invoice OCR | Foto nota dihitung otomatis | **SPEC_ONLY** | Baru di kertas, belum ada kode |
| F05 Menu planner | Buat menu 2 mingguan | **PARTIAL** | Logika ada, belum ada endpoint |
| F06 Cold chain | Jaga suhu rantai dingin | **PARTIAL** | Logika m7 ada, belum ada endpoint webhook |
| F07 NL-to-SQL | Tanya data dengan bahasa manusia | **SPEC_ONLY** | Baru di kertas |
| F08 Complaint triage | Keluhan disortir otomatis | **PARTIAL** | Logika m3 ada, belum ada endpoint |
| F09 Training media | Buat materi pelatihan dapur | **SPEC_ONLY** | Baru di kertas |
| F10 Platform cache/router/eval | Router pintar + cache | **PARTIAL** | Logika m8 ada; router **terblokir** (penyedia tidak punya) |
| F11 Live pantau dapur | Pantau dapur lewat kamera | **SPEC_ONLY** | Baru di kertas; golden verdict **gagal** (6/15 sama), verdict dari frame belum boleh |

Ringkasan: **1 BUILD · 6 PARTIAL · 4 SPEC_ONLY** (dari 11 fitur).

Kenapa provider gateway terblokir di 3 tempat? Karena ia adalah satu-satunya "otak AI"
yang diizinkan (aturan P1): semua AI wajib lewat provider gateway. Tapi provider gateway tidak
punya kemampuan embedding, rerank, TTS, dan decision router. Jadi fitur yang
butuh itu tidak boleh diam-diam pakai AI lain. Mereka harus menunggu.

## Matriks layar (45 layar di `mockup/`, menginduk ke F01–F45)

Semua 45 layar ini **semuanya FAKE/SIMULASI**: data contoh, kamera tidak nyata,
tidak ada yang benar-benar terkirim ke server. Hanya layar 09 yang punya jalur
nyata di folder lain (`docs/inspiration/`, lihat bagian bawah).

| # | Layar (nama SMA) | Status |
|---|---|---|
| 00 | Peta fitur (peta semua fitur F01–F11 + Labs) | SIMULASI |
| 01 | Audit sisa Q1–Q4 | SIMULASI |
| 02 | Triase sinyal | SIMULASI |
| 03 | Keputusan menu | SIMULASI |
| 04 | Terima ompreng | SIMULASI |
| 05 | Hitung sisa | SIMULASI |
| 06 | Balikin ompreng | SIMULASI |
| 07 | Antrean sinkron | SIMULASI |
| 08 | Pantangan siswa | SIMULASI |
| 09 | QC foto | SIMULASI (jalur nyata hanya di `docs/inspiration/`) |
| 10 | Retake | SIMULASI |
| 11 | Nota supplier | SIMULASI |
| 12 | Sidak | SIMULASI |
| 13 | Verifikasi rantai | SIMULASI |
| 14 | Alert + eskalasi | SIMULASI |
| 15 | Onboarding sekolah | SIMULASI |
| 16 | Pendaftaran SPPG | SIMULASI |
| 17 | Pendaftaran sekolah | SIMULASI |
| 18 | Rute pasok | SIMULASI |
| 19 | Jadwal mingguan | SIMULASI |
| 20 | Pemberangkatan batch | SIMULASI |
| 21 | Dasar keputusan | SIMULASI |
| 22 | Pengalihan berlebih | SIMULASI |
| 23 | Supplier | SIMULASI |
| 24 | Nota tercatat | SIMULASI |
| 25 | Rekap & pembayaran | SIMULASI |
| 26 | SOP & Halal | SIMULASI — tetap SPEC_ONLY (belum boleh "berfungsi") |
| 27 | NL-to-SQL | SIMULASI — tetap SPEC_ONLY |
| 28 | Pelatihan | SIMULASI — tetap SPEC_ONLY |
| 29 | Platform | SIMULASI — tetap SPEC_ONLY |
| 30 | Labs & flag (kotak eksperimen) | SIMULASI |
| 31 | Labs Kitchen Cup | SIMULASI |
| 32 | Labs Opt-out & realokasi | SIMULASI |
| 33 | Labs Pencairan supplier | SIMULASI |
| 34 | Labs Kuota | SIMULASI |
| 35 | Labs Fraud | SIMULASI |
| 36 | Labs Portal medis | SIMULASI |
| 37 | Labs CCTV analytics | SIMULASI |
| 38 | Labs Aplikasi native | SIMULASI |
| 39 | Labs Dapur 3D | SIMULASI |
| 40 | Labs Live pantau dapur | SIMULASI |
| 41 | Labs Voice note | SIMULASI |
| 42 | Labs Klip insiden | SIMULASI |
| 43 | Labs Login passkey | SIMULASI |
| 44 | Labs Face recognition server | **LOCKED** (dilarang — aturan privasi P4) |
| 45 | Labs Provider alternatif | **LOCKED** (dilarang — aturan satu otak AI P1) |

## Referensi UI/UX yang dipakai

| Dokumen | Apa itu? | Peran |
|---|---|---|
| `docs/design-system/00-MASTER.md` | Buku warna, huruf, dan tombol resmi | **Kanonik: token + komponen** |
| `docs/04-UX-SPEC.md` | Aturan cara pakai setiap layar | **Kanonik: kontrak UX** |
| `docs/design-system/01-FITUR-DAN-LAYAR.md` | Daftar 17 layar resmi (O01–O03, SC01–SC06, D01–D05, A01–A02, X01) | Daftar layar resmi |
| `docs/inspiration/` | Prototipe demo 3 peran: Web, Dapur, Lapangan | Prototipe yang bisa dibuka di browser |
| `docs/inspiration/screenshots/` | 17 foto contoh hasil lembar | Buktinya layarnya seperti itu |
| `docs/inspiration/assets/` | Gambar + huruf yang disimpan lokal | Tidak ambil dari internet |
| `mockup/` | Prototipe klik-penuh 45 layar tanpa internet | Latihan alur, bukan aplikasi nyata |

## Apa itu "45 layar" dan "17 layar"?

- **17 layar resmi** (O/SC/D/A/X) adalah daftar dari buku desain — yang disebut
  "layar resmi" di tabel di atas.
- **45 layar di `mockup/`** adalah versi klik-penuhnya (00–45), termasuk 15 layar
  tambahan hasil grill (layar 16–25), plus 16 layar Labs (30–45). Semuanya
  simulasi, tapi semuanya bisa diklik dan punya state sendiri.
- Di `docs/inspiration/` ada 3 view: **Web** (owner), **Dapur** (dapur),
  **Lapangan** (sekolah). Plus layar **Labs** untuk eksperimen.

## Kesimpulan

Singkatnya: mesinnya baru berjalan 1 dari 11 fitur secara penuh (F01). Sisanya
setengah jadi atau baru di kertas. Tampilannya sudah dibikin dua kali — dua-duanya
masih simulasi, satu di antaranya sudah nyambung ke F01. Alat-alat modern
(React/dll) sudah dibeli tapi belum dipakai. Itu sebabnya dua dokumen ini penting:
`05-TRACEABILITY.md` (siapa yang sudah jadi) dan `REFERENCE-UTAMA.md`
(buku pegangan resmi).
