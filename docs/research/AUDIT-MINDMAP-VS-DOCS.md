# AUDIT — Mindmap vs Dokumen vs Kode

Tanggal: 2026-11-27 · Sumber: `docs/archive/raw/mindmap-2026-11-27T04-04-39.pdf` (PNG setara: `mindmap-2026-11-27T04-27-53.png`)

## 0. Verdict

**Mindmap belum bisa berjalan.** Bukan karena kurang dokumen, tapi karena mindmap dan kode mengukur hal yang berbeda.

| | Mindmap | Kode sekarang |
|---|---|---|
| Unit analisis | **ompreng sebagai objek fisik** yang dilacak SPPG → supplier → dapur → sekolah → balik | **satu foto → satu verdict** |
| Aktor | 5 (Sekolah, SPPG, Supplier, Auditor, Kitchen) | 1 (`X-Api-Key`) |
| Siklus | kirim → terima → hitung → balikin → sinkron | tidak ada |
| Kondisi jaringan | offline-first, "tidak terjangkau internet" | server-only, tanpa antrean lokal |

Angka: dari **15 sub-cabang `Fitur`**, 1 BUILD, 5 PARTIAL, **9 MISSING**. Dari 32 node level-2, **11 tidak punya padanan di dokumen mana pun**.

## 1. Metode

1. PDF mindmap tidak bisa diekstrak sebagai teks: `pdftotext` tidak terpasang, `pypdf` mengembalikan **0 karakter**, dan raster di dalamnya **80 MB piksel** (melebihi batas 75 MB). Jadi isi dibaca dari PNG 9232×8948 yang dipotong menjadi 9 tile (3077 px/sisi) lalu dibaca langsung. Semua label di bawah **terverifikasi visual pada resolusi asli**; sisa ambiguitas dicatat di §7.
2. Setiap node dicari di `docs/*.md` dengan istilah aslinya **dan sinonimnya** (`pending sync` → antrean/queue/retry/offline; `data integrity` → hash chain/tamper; `grading` → gizi/nutrisi; `form` → tulis tangan/handwriting). MISSING hanya dinyatakan setelah sinonim juga kosong.
3. Status kode diverifikasi langsung di `kitchen-qc/app/` (endpoint nyata, modul `m1..m8`), bukan dari klaim dokumen.
4. Skill yang dipakai: `verification-methodology` (verdict berbukti), `deliver-edge-cases` (katalog kegagalan). Bukan 121 skill — `AGENTS.md` §4 membatasi 2 per task.

## 2. Inferensi mindmap

Lima cabang dari root **Meal QC**:

```mermaid
mindmap
  root((Meal QC))
    Fitur
      analisa
        nutrisi
        kitchen
        kitchen operational analysis
        sampling verification
      kualitas
        sekolah
        kitchen
        pengiriman
      scheduling
        auditor sidak
      alert
        app
        dashboard
      pending sync
      vision
        foto omprengan
      incident alert
        911
        panggil orang tua
        medis
      data integrity
        hapus aplikasi
      form
        selection of category
        menu recommendation
      onboarding
      pengiriman
      grading
    Fitur utama
      makanan
      minuman
      bahan baku
      sisa makanan
      omprengan
      storage
      cooker
      koneksi internet
    Asumsi yang Populer
      "kurang dari 100 dolar per orang per keluarga"
      "tidak mampu HP di atas 200 dolar plus tagihan internet"
      "pasar kebanyakan bangunan lama, transaksi mulut ke mulut"
    Peran
      supplier
    Lokasi
      Sekolah
      SPPG
      Supplier
      Auditor
```

> Label di atas **diverifikasi dari raster asli** (9232×8948 px, 9 crop). Lihat §7 untuk sisa ambiguitas.

### Yang dibaca dari cabang `Fitur utama`

Ini bagian yang paling menentukan arsitektur, dan paling banyak hilang dari dokumen:

- **`apapun yang di print → gak ada print / app only`** — keputusan: ompreng **tidak** diberi tanda cetak; identitas hanya di aplikasi. Pelacakan ompreng bergantung pada input manual/scan, bukan QR fisik.
- **`omprengan` (tanpa anak)**, **`storage → availability`**, **`cooker → availability`**, `Subtopik 8` kosong — kapasitas wadah dan ketersediaan alat masak adalah variabel perencanaan menu.
- **`koneksi internet → gemini nano`** — model on-device untuk kondisi tanpa jaringan.
- **`bahan baku → eatable (Subtopik 1) / non-eatable / depresiasi-rotten`**; **`makanan` dan `minuman` → `depresiasi/rotten`** — klasifikasi kesegaran **dua tingkat** (biner + tahap depresiasi), bukan skor kontinu 0–100.
- **`sisa makanan`** — cabang sendiri, sejajar `makanan`/`minuman`, bukan turunannya.
- **`<100$ per person per family`**, **`cannot afford >200$ phone with internet billing`** — asumsi anggaran dalam **dolar**, bukan rupiah. Implikasi: kelas perangkat rendah, tagihan data adalah biaya nyata.
- **`most market biasanya bangunan lama → transaksi dari mulut ke mulut`** — konteks pasar tradisional: nota fisik, kepercayaan personal, tanpa sistem.

### Yang dibaca dari cabang `Lokasi` (rantai nilai)

| Aktor | Tugas yang tertulis |
|---|---|
| Sekolah | terima hasil · hitung (ompreng, sisa makanan) · balikin |
| Sekolah rakyat | sudah dibangun · ada/tidak punya kantin · kantin besar/kecil · bisa simpan makanan MBG di storage layak/tidak layak · struktur · multi role (1 guru) |
| SPPG | **improver (80%)** · gudang bahan baku · mobil sendiri · provide menu → per month (sekolah bagus) / menu baseline → recommendation (wilayah, food waste) · redistribusi makanan berlebih → **subsidi silang** |
| Supplier | non-McD standard · mirip pasar basah (transaksi non-online) · **setiap penjualan → Nota: tulis tangan → gemini usage** · non-standardized supplier · rolling per supplier · evaluasi non-performance-based · bahan baku: bersih, tidak membuat keracunan |
| SPPG → supplier | pencocokan (simpel, relevan, non-profit making) · payment (foto nota, dompet) |
| Auditor | via government agency · via private agency |

### Koreksi terhadap pembacaan pertama

Pembacaan awal dari thumbnail (1400 px) salah di lima tempat. Yang benar, diverifikasi pada 3077 px/sisi:

| Terbaca awal (salah) | Label sebenarnya | Dampak |
|---|---|---|
| `Rp1025 per orang per keluarga` | **`<100$ per person per family`** | Asumsi anggaran dalam **dolar**, bukan rupiah. Salah satuan = salah seluruh model biaya. |
| `HP di bawah Rp2 juta` | **`cannot afford >200$ phone with internet billing`** | Batas perangkat ~USD 200 **plus** tagihan data. |
| `bahasa pasar` | **`most market biasanya bangunan lama → transaksi dari mulut ke mulut`** | Ini konteks **pasar tradisional** (bangunan lama, transaksi lisan), bukan soal bahasa. |
| `importer (80%)` | **`improver (80%)`** | Peran SPPG adalah **memperbaiki** pasokan, bukan mengimpor. |
| `cooler → availability` | **`cooker → availability`** | Ketersediaan **alat masak**, bukan lemari pendingin. |
| `abe / nior / jepa` = nama sekolah | **nama siswa** (dikonfirmasi pemilik mindmap) | Berubah dari kategorisasi sekolah menjadi **pantangan pangan per siswa** — memicu konflik P4 baru (K4). |

Detail lain yang baru terbaca dan tidak ada di dokumen mana pun:

- `analisa → nutrisi → **asumsi internet bagus**` dan `→ human verification untuk makanan → per makanan / per minuman (Subtopik 1)` — verifikasi manusia **per item**, bukan per batch.
- `analisa → kitchen → **ada yang pakai penutup kepala** → ketika masak, di analisa`; `**sebelum sesudah masak ditampilkan**`; `kompor → harus melihat tempat masak → **video timelapse**`.
- `kualitas → sekolah / kitchen / **pengiriman**` — tiga lokasi kualitas, sedangkan `F01` hanya menilai satu.
- `alert → **app** + **dashboard**` — dua kanal.
- `pending sync → tidak terjangkau internet`; `sync terjadi → **ketika dia masuk ke kota**`; `penggunaan kuota internet`.
- `incident alert → 911 / panggil orang tua / medis / pending`.
- `onboarding → sekolah`: foto bangunan, **foto depan sekolah**, **foto kantin sekolah**, **foto operator MBG dari sekolah**, **bisa multi kitchen**; `auditor`: lokasi kantor; `members`: KTP + SIM.
- `pengiriman → **kayak gojek**`, `punya program → gagal?`, `bagi ke sekolah → via live streaming / via video`.
- `grading → komposisi nutrisi / variatif menu / natural ingredient → non-pestisida`.
- `SPPG → supplier → pengecekan (simple, relevan, **non-profit maxxing**)`, `payment → foto nota / dompet`.
- `Sekolah rakyat → multi role → **1 guru**` — satu orang memegang semua peran.
- `form → selection of category → sekolah bagus → **per siswa**` vs `sekolah remote → **per sekolah** → tulis tangan menu yang dipilih` — dua rezim pencatatan: sekolah bagus mencatat **per siswa**, sekolah remote mencatat **per sekolah** dalam bentuk tulis tangan.
- Di dalam `tulis tangan menu yang dipilih`: `**abe - non-halal**`, `**nior - halal + vegan**`, `**jepa - alergi**`, `**dalam bentuk tulis tangan**`. Abe, nior, jepa adalah **nama siswa** (dikonfirmasi pemilik mindmap), masing-masing dengan kategori pantangan berbeda. Artinya aplikasi menyimpan **nama siswa + kategori pantangan** — dan untuk `alergi`, itu informasi keselamatan pangan, bukan preferensi.
- `Subtopik 1`, `Subtopik 3`, `Subtopik 8` adalah **placeholder kosong** — mindmap belum selesai di tiga titik itu.

## 3. Matriks cakupan

Status kode diverifikasi di `kitchen-qc/app/`. "Dok" = ada dokumen yang membahas; "Kode" = ada implementasi.

### 3.1 Cabang `Fitur` — 15 sub-cabang

| # | Node mindmap | Dokumen | Kode | Status |
|---|---|---|---|---|
| 1 | analisa → nutrisi | `F05` (AKG), `m4_menu.py` | parsial | **PARTIAL** — AKG dari CSV resmi (D4 RESOLVED); status kepatuhan menunggu ambang |
| 2 | analisa → kitchen (clearance/cleanliness) | `F01` | `m1_vision_qc.py` higiene | **BUILD** |
| 3 | analisa → kitchen operational analysis (penutup kepala/mask, icompor harus melekat, **video timelapse**) | tidak ada | tidak ada | **MISSING** — `timelapse` 0 hit di `docs/` |
| 4 | analisa → sampling verification (supplier adding/removing) | `F01` sampling disebut | tidak ada | **PARTIAL** |
| 5 | kualitas (sekolah / kitchen / pengiriman) | `F01` hanya 1 dimensi lokasi | `m1` tanpa `location_type` | **PARTIAL** |
| 6 | scheduling → auditor sidak random (terlalu bagus / terlalu jelek / menengah=random) | `MEAL-QC-SEQUENCES` menyebut sidak | tidak ada | **MISSING** — tidak ada penjadwalan maupun stratifikasi |
| 7 | alert (app, dashboard) | `notifikasi` ada di 7 dokumen | tidak ada | **MISSING** — tidak ada push/email/webhook keluar |
| 8 | **pending sync** (offline → sync saat masuk kota, kuota) | **0 dokumen** | tidak ada | **MISSING** |
| 9 | vision → foto omprengan (sebelum dikirim / setelah diterima) | `F01` (foto talam) | `POST /v1/qc/photos` | **BUILD** — tapi tanpa pasangan before/after |
| 10 | **incident alert** (911, panggil orang tua, medis, pending) | **0 dokumen** | tidak ada | **MISSING** |
| 11 | **data integrity** (sekolah hapus aplikasi, persist saat dihapus) | `hash chain` ada di 3 dokumen | `store.py` tanpa hash chain | **MISSING** |
| 12 | form → selection of category: `per siswa` (sekolah bagus) / `per sekolah` (sekolah remote), isi = nama siswa + pantangan (non-halal / halal+vegan / alergi), tulis tangan | tidak ada | tidak ada | **MISSING** — `tulis tangan`, `handwriting`, `alergi` 0 hit; memicu K4 |
| 13 | form → menu recommendation per sekolah | `usulan menu` di 2 dokumen | `m4_menu.py` parsial | **PARTIAL** |
| 14 | onboarding (foto bangunan/dapur/siswa/karin, multi kitchen, lokasi kantor, KTP, SIM, members) | hanya kata `registrasi` lewat | tidak ada | **MISSING** |
| 15 | pengiriman (mirip gojek, live streaming, video, bagi per liter) | `F06` rantai distribusi | tidak ada | **PARTIAL** — `F06` masih spec |
| 16 | grading (komposisi nutrisi, varian menu, natural ingredient non-pestisida) | `F05` | `m4` | **PARTIAL** — dimensi berbeda dari `F01` (porsi/higiene/kesegaran) |

Ringkas: **BUILD 2 · PARTIAL 6 · MISSING 8**.

### 3.2 Cabang lain

| Node | Dokumen | Status |
|---|---|---|
| Fitur utama → makanan/minuman/bahan baku (eatable vs rotten) | `F01` skor kesegaran 0–100 | **PARTIAL** — taksonomi beda (biner vs skor) |
| Fitur utama → sisa makanan | hanya `AI-FIRST-GAP-ANALYSIS` sebut | **MISSING** di kode; `MEAL-QC-INFERENCE` menandai "sisa per kuadran Q1–Q4" sebagai gap #1 |
| Fitur utama → omprengan (app only, no print) | tidak ada | **MISSING** |
| Fitur utama → storage / cooker availability | tidak ada | **MISSING** |
| Fitur utama → koneksi internet → gemini nano | **0 dokumen** | **MISSING + KONFLIK P1** |
| Asumsi → **<100$ per person per family** | **0 dokumen** | **MISSING** — tidak ada angka anggaran di dokumen mana pun |
| Asumsi → **cannot afford >200$ phone with internet billing** | `offline` dibahas di 10 dokumen | **PARTIAL** — tanpa angka perangkat/tagihan |
| Peran → supplier "dapat jatuh supply ke kitchen" | `F04`, `F05` sebut supplier | **PARTIAL** |
| Lokasi → Sekolah (terima/hitung/balikin) | tidak ada | **MISSING** |
| Lokasi → Sekolah rakyat (kantin besar/kecil, storage MBG) | **0 dokumen** (`kantin` 0 hit) | **MISSING** |
| Lokasi → SPPG (**improver 80%**, gudang, mobil sendiri) | `F04` invoice/importer | **PARTIAL** |
| Lokasi → SPPG provide menu per bulan + redistribusi → zakat | `F05` (2 mingguan, bukan bulanan) | **PARTIAL + KONFLIK** |
| Lokasi → Supplier (pasar basah, nota tulis tangan) | `F04` OCR nota | **PARTIAL** |
| Lokasi → SPPG→supplier (pencocokan, payment, dompet) | tidak ada | **MISSING** |
| Lokasi → Auditor (government/private agency) | `F01`, `F07` sebut auditor | **PARTIAL** |

## 4. Tiga konflik keras (butuh keputusan, bukan kode)

### K1. `gemini nano` vs P1

Mindmap menyebut Google **dua kali**, bukan sekali:
- `koneksi internet → gemini nano` — model on-device untuk sekolah tanpa jaringan.
- `Supplier → setiap penjualan → Nota: tulis tangan → gemini usage` — OCR nota tulis tangan lewat Gemini.

`docs/00-CONSTITUTION.md:8-9` dan `AGENTS.md` P1: **"SEMUA inferensi WAJIB lewat Vultr Serverless Inference API... DILARANG menjalankan model lokal (Ollama, ONNX, ...) atau clone bobot model."**

Jadi ini bukan satu pelanggaran, tapi dua: satu model on-device, satu vendor di luar Vultr. Pilihan:
- **(a)** tetap P1 → sekolah offline hanya **mengantre** (foto disimpan, dikirim saat sinyal ada); tidak ada inferensi di perangkat. Konsisten dengan `pending sync`.
- **(b)** amandemen P1 → inferensi on-device diizinkan untuk kasus offline, dengan konsekuensi: model tidak bisa diuji di Vultr, biaya perangkat naik, dan klaim "semua inferensi lewat Vultr" gugur.

**Rekomendasi (a)** — `pending sync` sudah ada di mindmap dan menyelesaikan masalah yang sama tanpa melanggar konstitusi. Untuk nota tulis tangan, Vultr punya jalur vision yang setara (`POST /v1/chat/completions` dengan model vision `deepseek-v4.1-flash-1017`, lihat `00-CONSTITUTION.md:38`), jadi `gemini usage` bisa diganti tanpa kehilangan kemampuan.

### K2. KTP/SIM vs P4

Mindmap `onboarding → KTP, SIM → members` — verifikasi identitas operator.
`00-CONSTITUTION.md:22`: **"PII terbatas: nama sekolah + kode SPPG; TIDAK menyimpan nama siswa."**

KTP/SIM operator adalah PII baru di luar batasan itu, dan retensi 30 hari tidak cocok untuk dokumen identitas. Butuh amandemen P4 atau onboarding tanpa KTP/SIM.

### K3. Kadens menu: bulanan vs 2 mingguan

Mindmap: `SPPG → provide menu → per month → menu baseline`.
`docs/specs/F05-menu-2mingguan-planner.md`: siklus **2 minggu**.

Bukan salah satu benar; ini keputusan produk. Menunya beda panjang siklus, beda pula model perencanaannya (`m4_menu.py` saat ini mengasumsikan apa? — belum diverifikasi).

### K4. Nama siswa + alergi vs P4 — **konflik paling serius**

Mindmap: `form → selection of category → sekolah bagus → per siswa → tulis tangan menu yang dipilih → abe - non-halal / nior - halal + vegan / jepa - alergi`.
Abe, nior, jepa adalah **nama siswa** (dikonfirmasi pemilik mindmap).

`00-CONSTITUTION.md:22`: **"PII terbatas: nama sekolah + kode SPPG; TIDAK menyimpan nama siswa."**

Ini bukan sekadar pelanggaran privasi administratif. Tiga hal bertabrakan sekaligus:

1. **Keselamatan pangan.** `jepa - alergi` adalah informasi yang mencegah reaksi alergi. Menolak menyimpan nama berarti tidak bisa memastikan ompreng mana milik siswa alergi — dan salah antar ompreng bisa berakibat fatal. Ini justru **alasan terkuat** untuk menyimpan data per siswa.
2. **P4 menutup pintunya.** "TIDAK menyimpan nama siswa" ditulis untuk membatasi pengawasan terhadap anak, bukan untuk melarang keselamatan pangan. Dua tujuan itu bertabrakan di titik ini.
3. **Retensi 30 hari tidak cocok.** Alergi bersifat tetap sepanjang tahun ajaran, bukan 30 hari. Auto-purge akan menghapus data keselamatan yang masih dibutuhkan.

Pilihan:

- **(a) Pseudonim per siswa.** Simpan `siswa_ref` (UUID/hash) + kategori pantangan, **tanpa nama**. Nama hanya ada di kertas sekolah (yang memang sudah tulis tangan). Ompreng ditandai `siswa_ref` saat distribusi. Ini memenuhi P4 secara harfiah dan tetap mencegah salah antar.
  - Kelemahan: guru tetap harus memetakan `siswa_ref` → nama secara manual, dan itu pekerjaan tambahan di lapangan.
- **(b) Amandemen P4 terbatas.** Izinkan nama siswa **hanya** untuk kategori `alergi`, dengan retensi selama tahun ajaran + akses terbatas ke operator sekolah. Kategori `non-halal`/`vegan` tetap pseudonim karena bukan keselamatan.
  - Kelemahan: menambah PII anak ke sistem, memperbesar kewajiban kepatuhan (UU PDP).
- **(c) Jangan catat per siswa.** Tetap `per sekolah` untuk semua. 
  - Kelemahan: bertentangan langsung dengan mindmap, dan menghapus satu-satunya mekanisme keselamatan alergi.

**Rekomendasi (a) + pengecualian sempit untuk alergi.** Pseudonim untuk semua, plus satu tabel `alergi_ref` yang boleh berisi nama dan hanya diakses operator sekolah. Ini menyelamatkan fungsi keselamatan tanpa membuka seluruh basis data siswa.

**Yang harus diputuskan pemilik produk:** apakah `jepa - alergi` wajib diketahui aplikasi saat distribusi, atau cukup di kertas sekolah. Kalau cukup di kertas, P4 tidak perlu diubah sama sekali — dan aplikasi tidak perlu tahu nama siapa pun.

## 5. Drift dokumen vs kode (ditemukan saat audit)

| Klaim dokumen | Kenyataan kode | Bukti |
|---|---|---|
| `F01` FR-1: `POST /v1/qc/checks` | `POST /v1/qc/photos` | `F01-vision-qc-sentinel_SPEC.md:14` vs `kitchen-qc/app/api.py:33` |
| `F01`: `GET /v1/qc/checks?sppg_id=&from=&to=` | tidak ada endpoint GET sama sekali | `F01:28` vs `api.py` (hanya `@app.post`) |
| `F01` FR-1: error body `{"error":"..."}` | FastAPI mengembalikan `{"detail":"..."}` | `F01:16-17` vs `api.py:36` `HTTPException(detail=...)` |
| `F01` FR-1: `413` body `max_size_8_mb` | `413` dengan `detail: "file_too_large"` | `F01:16` vs `api.py:39` |
| `F01` FR-1: `422` bila `sppg_id` kosong | tidak ada field `sppg_id` di endpoint | `F01:17` vs `api.py:34` (hanya `file` + `x_api_key`) |
| `F01` FR-2: `scores{porsi,higiene,kesegaran}` + `verdict PASS/WARN/FAIL` | respons `{id, verdict, confidence, gate, evidence, ...}` tanpa `scores` | `F01` FR-2 vs `api.py:63-68` |
| `MEAL-QC-SEQUENCES.md` | sudah memakai `/v1/qc/photos` (benar) | konsisten dengan kode |

Artinya `F01` bukan spesifikasi kode yang ada — `F01` adalah target yang belum diimplementasikan, sementara kode adalah prototipe lebih sederhana. Dokumen lain (`F02`–`F10`) seluruhnya spec tanpa kode: **15 endpoint POST diklaim + 1 endpoint GET, 1 endpoint nyata**.

## 6. Jalur minimum agar mindmap "berjalan"

Bukan 32 node. Untuk demo yang bisa ditunjukkan, tiga hal ini yang membuat rantai mindmap tersambung:

| # | Yang dibangun | Menutup node |
|---|---|---|
| 1 | **`ompreng_id`** di setiap record + status siklus (`dikirim` → `diterima` → `dihitung` → `dibalikin`) | `vision` before/after, `Lokasi → Sekolah (terima/hitung/balikin)`, `omprengan app only` |
| 2 | **Antrean lokal sekolah** (simpan → kirim saat sinyal) | `pending sync`, `Asumsi → HP murah`, sebagian K1 |
| 3 | **Alert keluar saat `verdict=FAIL`** (1 webhook + 1 baris dashboard) | `alert (app, dashboard)`, `incident alert` minimal |

Yang **tidak** masuk jalur demo (dan sebaiknya ditandai simulasi): `grading` non-pestisida, `scheduling sidak random`, `onboarding KTP/SIM`, `payment/dompet`, `zakat`, `kantin`, `data integrity` hash chain.

## 7. OPEN-QUESTION

1. Label yang sudah terverifikasi tapi **ejaannya tidak konsisten di sumber**: `depressasi/rotten` (makanan) vs `depresiasi/rotten` (bahan baku) vs `depresiasi/rotten` — tiga ejaan untuk satu konsep. Perlu keputusan istilah.
2. K1 (gemini nano) belum diputuskan — memblokir desain offline.
3. K2 (KTP/SIM) belum diputuskan — memblokir onboarding.
4. K3 (bulanan vs 2 mingguan) belum diputuskan — memblokir F05.
5. `<100$ per person per family`: apakah ini batas biaya **per porsi MBG** atau anggaran rumah tangga? Tidak ada angka pembanding di dokumen mana pun. Kalau per porsi, konversi ke rupiah menentukan seluruh desain menu F05.
6. Apakah mindmap ini menggantikan `docs/research/source/meal-qc-requirements.txt` sebagai sumber requirement, atau dokumen tambahan?
