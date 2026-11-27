# MEAL-QC REQUIREMENTS — INFERENSI PER 300 BARIS

> **Catatan historis (2026-11-27).** Dokumen ini ditulis saat penyedia inferensi masih Vultr.
> Penyedia kini **aivokey** (`https://api.aivokey.dev/v1`, ADR-0008). Angka, model, dan harga
> di bawah adalah catatan pengukuran pada tanggalnya — **jangan dipakai sebagai rencana berjalan**.
> aivokey tidak punya embedding/rerank/TTS/decision router.

Sumber: `docs/research/source/meal-qc-requirements.txt` (1.136 baris, 120.294 byte, disalin dari `/mnt/d/Downloads/`).
Metode: dibaca 4 potongan (1–300, 301–600, 601–900, 901–1136), tiap potongan diinferensi terpisah, lalu disatukan.
Alur lengkap per use case ada di `MEAL-QC-SEQUENCES.md` (25 sequence diagram). SVG hasil render ada di `diagrams/`.

**Temuan utama sebelum detail:** berkas ini **bukan dokumen requirement**, melainkan transkrip percakapan. Isinya 4 lapis yang saling menimpa:

1. Braindump MBG/SPPG + strategi hackathon (baris 1–103).
2. Rangkaian prompt "Google-grade" yang diiterasi 5× + kritik atas output model (105–524).
3. Spesifikasi fitur 9 modul + lanskap repo OSS + gap analysis (526–701).
4. **Ekor yang tidak nyambung**: engine 3D `codepawl/crucible`, keyword Instagram, prompt "Creative Tech Scout" 100 entri (702–1136). Tidak ada hubungan dengan meal QC.

## Peta potongan

| Potongan | Baris | Isi dominan | Nilai untuk hackathon |
|---|---|---|---|
| C1 | 1–300 | Visi produk, 11 aktor, matriks modalitas, 2 kandidat hero flow, prompt v1–v3 | **Tinggi** — sumber requirement produk |
| C2 | 301–600 | Jawaban layout 3 layar, prompt v4–v5 (aturan keras), braindump v2/v3, spesifikasi 9 modul | **Tinggi** — definisi fitur & aturan klaim |
| C3 | 601–900 | Sisa 9 modul, matriks peran, 20 repo OSS, arsitektur 4 repo, gap analysis, lalu drift ke Crucible 3D | **Sedang** — referensi arsitektur; 200 baris terakhir sampah |
| C4 | 901–1136 | Prompt scout 3D/camera app (duplikat), mekanisme pengunci prompt | **Nol** untuk meal QC |

---

## C1 — Baris 1–300: visi, aktor, dan pilihan hero flow

### Yang tertulis

- **Prinsip 1 — ledger mirip blockchain**: append-only + hash chain + bukti media + geotag per `batch_id` dan `cartridge_id`; tujuan: trace backward dari piring → ompreng → batch → bahan → supplier → izin lokasi (baris 9–11).
- **Prinsip 2 — zero-friction capture**: sistem dinyatakan gagal kalau butuh form panjang atau lab mahal di lapangan; wajib foto/voice note/QR + confidence + fallback (baris 12, 120).
- **Matriks modalitas** (baris 20–25): foto → CV sisa per kuadran Q1–Q4; video → analisis SOP/temporal; audio → ASR + urgensi; tabular/spasial → rute, forecast, anomali.
- **Enam klaster aktor** (baris 31–79): cartridge/waste, dispatcher (Gojek-style 2 fase), kitchen (multi-kitchen, 3 zona gudang, batch SOP, bayar supplier UMKM), sekolah+ortu (TTD digital, 100 foto/tingkat, opt-out, tombol keracunan), government (pencairan, subsidi silang 3T, izin, sidak PNS, Kitchen Cup), platform+medis (konsultasi berbayar, kuota analisis, portal RS).
- **Dua kandidat hero flow** (baris 102): (A) Food Waste Q1–Q4 + rekomendasi menu/rute, atau (B) Food Safety alert keracunan → Medis → Gov → traceability.

### Inferensi

Dokumen memaksa satu keputusan yang tidak pernah diambil di berkas ini: **A atau B**. Semua bagian sesudahnya (C2) menjawab dengan memilih **A sebagai hero**, B diturunkan jadi panel konteks. Itu keputusan paling penting di seluruh berkas, dan dibuat oleh model, bukan oleh pemilik produk.

```mermaid
flowchart TB
  subgraph Aktor["6 klaster aktor (baris 31-79)"]
    A1["Cartridge & Waste<br/>Q1-Q4, food bank"]
    A2["Dispatcher<br/>2 fase, Gojek-style"]
    A3["Kitchen Owner<br/>multi-dapur, gudang 3 zona"]
    A4["Sekolah & Ortu<br/>TTD, 100 foto, opt-out"]
    A5["Government<br/>pencairan, izin, sidak"]
    A6["Platform & Medis<br/>kuota, portal RS"]
  end
  L[("Ledger append-only<br/>hash chain per batch/cartridge")]
  A1 --> L
  A2 --> L
  A3 --> L
  A4 --> L
  A5 --> L
  A6 --> L
  L --> D1{"Keputusan owner"}
  D1 -->|"A: sisa tinggi"| R1["Revisi menu batch berikutnya"]
  D1 -->|"A: sisa layak"| R2["Food Bank / Employee Benefit"]
  D1 -->|"B: gejala keracunan"| R3["Alert RS + trace backward + suspensi izin"]
```

Gate mutu capture (baris 12, 34, 96) adalah satu-satunya mekanisme yang berulang di semua potongan — layak jadi state machine eksplisit:

```mermaid
stateDiagram-v2
  [*] --> Diterima
  Diterima --> Dinilai: foto/audio/video masuk
  Dinilai --> Lolos: confidence >= ambang DAN sampel cukup
  Dinilai --> PerluVerifikasi: confidence rendah ATAU sampel < 10 ompreng
  Dinilai --> Ditolak: bukan bukti valid (bukan foto ompreng)
  Lolos --> TindakanOwner
  PerluVerifikasi --> TindakanOwner: tetap tercatat di ledger
  Ditolak --> [*]
  TindakanOwner --> [*]
```

Catatan: ambang confidence **tidak pernah diberi angka** di berkas ini. Itu OPEN-QUESTION yang harus dijawab, bukan diasumsikan.

---

## C2 — Baris 301–600: dari prompt ke spesifikasi fitur

### Yang tertulis

- Baris 318–393 & 397–524: dua prompt dengan "konteks terkunci" — tim 2 orang, pengguna utama Kitchen Owner, bukti demo (foto Q1–Q4, voice note, klip POV, data simulasi), larangan menjawab "perlu konfirmasi domain"/"referensi belum diverifikasi", maksimal 3 layar + 2 panel konteks, dan **larangan membahas stack/model/API/schema**.
- Baris 361–391 dan 455–522: braindump asli (versi 2 dan 3) — inilah sumber primer; semua paragraf lain adalah turunannya.
- Baris 271–316: jawaban layout versi pertama (3 fitur: evaluasi batch, triase sinyal lapangan, keputusan menu) + 3 keputusan domain + referensi yang ditandai "belum diverifikasi".
- Baris 526–600: **spesifikasi 9 modul** (QC/waste/menu, dapur & SOP, traceability, dispatcher, sekolah & ortu, government & agen AI, fraud & portal medis, monetisasi).

### Inferensi

Perhatikan pergeseran yang terjadi di C2, karena ini menentukan arsitektur:

| Sumbu | Awal (C1) | Akhir (C2) |
|---|---|---|
| Cakupan | 11 aktor, 6 portal | 1 pengguna (Owner), 3 layar, aktor lain jadi sumber bukti |
| Modalitas | audio+visual+video+ML+LLM semuanya | foto, audio, video POV (3 modalitas, bukan 5 pipeline) |
| Traceability | fitur utama | panel konteks (ledger tetap dicatat, tidak di-UI-kan penuh) |
| Keracunan | hero flow kandidat B | 1 baris di matriks aturan |
| Monetisasi | modul | panel konteks kuota |

Ini pemangkasan yang benar, dan hasilnya konsisten dengan `AI-FIRST-GAP-ANALYSIS-SELLABLE.md` di repo (fitur AI hanya dijual setelah ada gate + kalibrasi).

```mermaid
flowchart LR
  B["Braindump v1<br/>baris 1-103"] --> P1["Prompt Google-grade<br/>baris 115-158"]
  P1 --> O1["Output arsitektur raksasa<br/>ditolak: scope creep"]
  O1 --> P2["Prompt layout<br/>baris 215-265"]
  P2 --> O2["3 layar + referensi<br/>belum diverifikasi"]
  O2 --> P3["Prompt konteks terkunci<br/>baris 318-393"]
  P3 --> P4["Prompt aturan keras<br/>baris 397-524"]
  P4 --> O3["Spesifikasi 9 modul<br/>baris 526-630"]
  O3 --> CUT["CUT: portal per aktor,<br/>Kitchen Cup, opt-out,<br/>pencairan dana"]
```

Tiga layar yang akhirnya dikunci (baris 428–435) — ini kandidat langsung untuk UI hackathon:

```mermaid
sequenceDiagram
  autonumber
  actor O as Kitchen Owner
  participant L1 as Layar 1 Audit Q1-Q4
  participant L2 as Layar 2 Triase Sinyal
  participant L3 as Layar 3 Keputusan Menu
  participant L as Ledger
  O->>L1: buka batch, lihat foto before-after + sisa per kuadran
  L1-->>O: confidence + status kecukupan sampel
  O->>L1: "Tandai Menu Perlu Revisi"
  L1->>L: tulis event evaluasi menu
  O->>L2: buka voice note + klip POV + laporan sekolah
  L2-->>O: transkrip, urgensi, batch terkait
  O->>L2: "Konfirmasi Tindak Lanjut" (Action-to-Ack)
  L2->>L: tulis event ACK
  O->>L3: bandingkan jarak supplier, musim, sisa tercatat
  L3-->>O: usulan menu + opsi Food Bank
  O->>L3: "Tetapkan Rencana Berikutnya"
  L3->>L: tulis event rencana
```

---

## C3 — Baris 601–900: model data, lanskap OSS, dan titik drift

### Yang tertulis

- Baris 604–629: sisa modul 8 (kuota Free 4 / Pro 200/hari / Max >200, 1 analisis = 1.000 unit) dan modul 9 (matriks 10 peran).
- Baris 632–661: klaim "65% fondasi teknis sudah ada di GitHub" + tabel 20 repo (Ultralytics, ERPNext, InvenTree, Fleetbase, VROOM, Lago, Logto, Fineract, Ushahidi, Documenso, Gibbon, dll).
- Baris 665–675: arsitektur 4 repo — ERPNext (inti) + Ultralytics (vision) + VROOM (rute) + Lago (kuota).
- Baris 678–700: **gap analysis 6 fitur yang tidak ada di OSS** — CV ompreng Q1–Q4, siklus ompreng bersih–kotor 2 arah, opt-out H-1 + realokasi, early warning keracunan lintas sekolah per batch, fraud price-to-portion, tata kelola SPPG + Kitchen Cup.
- Baris 702–900: **drift total** — README Crucible (engine 3D), keyword Instagram Three.js/Rapier/camera app.

### Inferensi

Dua hal yang layak dipakai, satu yang harus dibuang:

1. **Gap analysis (678–687) adalah bagian paling bernilai di seluruh berkas.** Enam item itu persis yang tidak bisa dibeli/di-fork, jadi di situlah nilai submission. Empat di antaranya sudah punya benih di `kitchen-qc/` (lihat traceability di bawah).
2. **Arsitektur 4 repo ditolak oleh konteks repo ini.** ERPNext + VROOM + Lago butuh VPS + Node + Java + Ruby; tim 2 orang, sisa waktu hari-H, dan kode yang ada adalah FastAPI 958 baris. Memaksakan ERPNext = membuang 69 test yang sudah lulus.
3. **Baris 702–900 harus dianggap kontaminasi.** Rekomendasi "Crucible" dan keyword Instagram tidak berhubungan dengan meal QC; kalau ikut masuk pitch, juri akan melihat dokumen yang tidak fokus.

Model data yang bisa disimpulkan dari modul 1–9 + ledger (tidak pernah ditulis eksplisit di berkas — ini hasil inferensi):

```mermaid
erDiagram
  OWNER ||--o{ KITCHEN : memiliki
  KITCHEN ||--o{ LICENSE : punya status
  KITCHEN ||--o{ BATCH : memasak
  SUPPLIER ||--o{ BATCH : memasok bahan
  SUPPLIER ||--|| WALLET : saldo UMKM
  BATCH ||--o{ CARTRIDGE : diisi ke
  CARTRIDGE ||--o{ HANDOVER : diserahterimakan
  SCHOOL ||--o{ HANDOVER : menerima
  HANDOVER ||--o{ QC_SAMPLE : foto siswa
  CARTRIDGE ||--o{ WASTE_LOG : sisa per kuadran
  BATCH ||--o{ INCIDENT : memicu
  INCIDENT ||--o{ ALERT : eskalasi
  ALERT }o--|| HOSPITAL : dikirim ke
  KITCHEN ||--o{ TICKET : Action-to-Ack
  OWNER ||--|| QUOTA : pemakaian analisis

  BATCH {
    string batch_id PK
    string kitchen_id FK
    datetime cooked_at
    string sop_version
  }
  CARTRIDGE {
    string cartridge_id PK
    string batch_id FK
    string state "bersih|terisi|kotor"
  }
  WASTE_LOG {
    string id PK
    string cartridge_id FK
    float q1_sisa
    float q2_sisa
    float q3_sisa
    float q4_sisa
    float confidence
  }
  EVENT {
    string event_id PK
    string prev_hash
    string payload_hash
    string actor_role
    string media_ref
    float confidence
  }
```

Ledger tidak muncul sebagai entitas berelasi di ERD karena ia menampung semua event (polymorphic) — pola yang sama dengan `store.py` sekarang: satu tabel hasil + log JSON per request.

Urutan pencairan dana (baris 583, 440) — satu-satunya alur finansial yang definisinya cukup jelas untuk diimplementasi:

```mermaid
sequenceDiagram
  autonumber
  participant D as Dispatcher
  participant S as Sekolah
  participant L as Ledger
  participant O as Owner
  participant G as PNS/Kepdinas
  participant W as Wallet Supplier
  D->>L: foto load + unload + jumlah ompreng
  S->>L: TTD digital + absensi penerima
  L->>O: bukti lengkap, cek tahanan insiden
  alt ada insiden aktif pada batch
    O->>G: tahan pencairan, eskalasi
    G-->>W: tidak ada pencairan
  else bersih
    O->>G: ajukan verifikasi
    G-->>W: cairkan saldo UMKM
  end
```

---

## C4 — Baris 901–1136: prompt scout dan duplikasi

### Yang tertulis

- 905–965: prompt scout "Creative Technology" (3 domain: AI 3D tooling, Three.js/Rapier, camera apps).
- 967–1045: prompt scout versi 100 entri + kuota domain + tag "2026–2027 Proven" + anti-truncation.
- 1053–1131: **salinan identik** dari 967–1045 (diverifikasi `diff` → `IDENTICAL`).
- 1133–1137: penjelasan mekanisme pengunci (kuota nomor, anti-terpotong, standar bukti).

### Inferensi

Tidak ada satu pun requirement meal QC di potongan ini. Yang bisa dipanen hanya **tiga teknik prompt** yang bisa dipakai ulang untuk riset hackathon (mis. menyuruh agen memverifikasi 20 repo OSS dengan bukti 2026, bukan mengarang):

```mermaid
stateDiagram-v2
  [*] --> Kuota
  Kuota --> Nomor1: tulis #001 penuh
  Nomor1 --> Nomor1: lanjut sampai batas token
  Nomor1 --> Jeda: mendekati limit
  Jeda --> Nomor1: user ketik "continue"
  Nomor1 --> Audit: #100 tercapai
  Audit --> [*]: "Total Verified Entries"
```

Teknik itu sah. Tapi memasukkannya ke dokumen requirement membuat berkas ini 38% lebih panjang tanpa menambah satu fitur pun.

---

## Traceability: requirement → kode yang sudah ada

Ini bagian yang menentukan apa yang bisa didemokan, bukan yang bisa diceritakan.

| Requirement (baris) | Sudah ada di `kitchen-qc/` | Status |
|---|---|---|
| Foto → verdict + confidence + evidence (22, 281) | `api.py` `/v1/qc/photos`, `m1_vision_qc.py`, `vultr_vision.py`, `ai_contract.py` | **BUILD** — jalan, 69 test |
| Gate confidence + fallback "perlu verifikasi" (12, 143, 408) | `ai_contract.gate()`: tanpa evidence → `needs_review` | **BUILD** |
| Pre-gate foto buruk sebelum kirim ke model (96, 408) | `precheck()` blur/gelap, ambang terkalibrasi 36 foto | **BUILD** — lebih matang dari yang diminta |
| Ledger append-only per batch (9–11, 121) | `store.py` + `record_id` + log JSON | **PARTIAL** — belum hash chain, belum per `batch_id` |
| Voice note → transkrip + urgensi (24, 282) | belum ada | **BUILD** (skill Vultr STT tersedia) |
| SOP/halal copilot bersitasi (F02) | `m2_rag.py` chunk+retrieve+`NOT_FOUND` | **PARTIAL** — korpus SOP belum ada |
| Triage keluhan (24, 282) | `m3_triage.py` | **PARTIAL** — belum ada endpoint |
| Menu/gizi (36–41, 430) | `m4_menu.py` + AKG di `config.py` | **PARTIAL** — AKG masih asumsi |
| Suhu/rantai dingin (modul 2) | `m7_coldchain.py` | **PARTIAL** |
| Sisa per kuadran Q1–Q4 (33, 428) | **tidak ada** — `m1` hanya menilai foto tunggal | **BUILD** — ini gap #1 di C3 |
| Siklus ompreng bersih–kotor (683) | tidak ada | **CUT** untuk demo |
| Fraud price-to-portion (595, 686) | tidak ada | **CUT** |
| Opt-out + realokasi (575, 684) | tidak ada | **CUT** |
| Portal medis + alert RS (598, 685) | tidak ada | **FAKE** (data seeded) |
| Pencairan/saldo UMKM (583) | `security.send_webhook()` bisa jadi kanal | **FAKE** |
| Kuota Free/Pro/Max (606) | tidak ada | **FAKE** |

Ringkas: **4 BUILD, 5 PARTIAL, 5 FAKE/CUT.** Hero flow "A" (waste + menu) hanya butuh satu komponen baru yang benar-benar AI — estimasi sisa per kuadran — sisanya memakai yang sudah lulus test.

---

## Cacat berkas sumber (jangan diwarisi)

1. **Duplikasi 79 baris** (967–1045 ≡ 1053–1131, `diff` → identik).
2. **Drift 430 baris** (702–1131) ke topik 3D/camera app yang tidak terkait.
3. **Fragmen terpotong** yang ditandai sendiri oleh berkas: `MINUS KALAU DIA BUTUH` (388, 519) dan `APAPUN ANALISA (` (519) — diparkir, jangan diisi karangan.
4. **Ambigu "2 ORANG"** (390, 521): berkas akhirnya menafsirkan sebagai ukuran tim 2 orang, padahal posisinya di daftar aktor (di antara Yayasan dan daftar peran). Belum terkonfirmasi.
5. **Angka tanpa sumber**: ambang confidence, "min. 100 foto/tingkat", "1 analisis = 1.000 unit", batas 10 ompreng. Semua asumsi produk, bukan regulasi.
6. **Klaim "65% fondasi teknis sudah ada"** (632) tidak punya metode hitung. Jangan diulang ke juri.

## Langkah berikutnya (kalau dokumen ini dipakai untuk submission)

1. Pilih hero flow A secara eksplisit dan tulis di 1 paragraf — berkas ini tidak pernah memutuskan.
2. Bangun satu-satunya gap AI: segmentasi 4 kuadran + estimasi sisa, dengan confidence + fallback ke foto bebas.
3. Pakai ulang `precheck` + `gate` yang sudah ada sebagai "confidence & fallback" — jangan bikin jalur kedua.
4. Tandai 5 item FAKE di UI sebagai "data simulasi"; jangan sembunyikan.
5. Buang C4 dan baris 702–1131 dari dokumen yang diserahkan.

---

Terverifikasi 2026-11-25: 7 diagram di dokumen ini dirender dengan `@mermaid-js/mermaid-cli@12.2.0`, **0 gagal**; SVG di `diagrams/meal-qc-inference-*.svg`. Total 64 blok mermaid di `docs/` (7 di sini + 25 di `MEAL-QC-SEQUENCES.md` + 17 di `USER-JOURNEY-AND-UX.md` + 15 di dokumen SDD lama) dirender lewat `./render-diagrams.sh`, 0 gagal. Verifikasi isi: pembacaan 4 potongan penuh, `diff` duplikasi (967–1045 ≡ 1053–1131), silang-cek ke kode `kitchen-qc/` (69 test lulus).
