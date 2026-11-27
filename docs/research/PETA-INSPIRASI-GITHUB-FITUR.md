# PETA INSPIRASI GITHUB → FITUR MEAL QC

Tanggal: 2026-11-27 · Sumber: `docs/research/RESEARCH-GITHUB-200.md` (180 repo) + `docs/research/AUDIT-MINDMAP-VS-DOCS.md`

## 0. Ringkasan yang harus dibaca lebih dulu

Dari **180 repo**, hanya **9 yang layak dibuka**. Sisanya bukan sampah — tapi juga bukan inspirasi: 171 repo itu adalah pustaka RBAC generik, framework YOLO, atau proyek skripsi 1 bintang. Memetakan semuanya ke fitur akan menghasilkan rencana yang tidak bisa dikerjakan.

| Ukuran | Nilai |
|---|---|
| 180 repo, full clone | **21,1 GiB** |
| 9 repo yang benar-benar dibuka | **286 MB** |
| Rasio | 1,3% |

```mermaid
flowchart LR
  subgraph DIBACA["9 repo dibuka (286 MB)"]
    A1["target/goalert<br/>eskalasi insiden"]
    A2["bkuan001/halo-record<br/>hash chain"]
    A3["indyka/blur-detection<br/>precheck blur"]
    A4["fastapi/full-stack-fastapi-template<br/>struktur proyek"]
    A5["openprocurement.api<br/>siklus status publik"]
    A6["china-food-composition-data<br/>tabel gizi terstruktur"]
    A7["Handwriting-OCR-ScriptReader<br/>field nota"]
    A8["mcp-opennutrition<br/>skema data gizi"]
    A9["zhanymkanov/fastapi-best-practices<br/>pola endpoint"]
  end
  subgraph ABAIKAN["171 repo diabaikan"]
    X1["RBAC generik<br/>Casbin, teleport"]
    X2["framework YOLO<br/>ultralytics, supervision"]
    X3["repo 0-2 bintang<br/>tanpa deskripsi"]
  end
  A1 --> F4["Fitur 4: alert + eskalasi"]
  A2 --> F12["Fitur 12: audit hash chain"]
  A3 --> F5["Fitur 5: precheck foto"]
  A4 --> F0["Struktur proyek"]
  A5 --> F1["Fitur 1: siklus ompreng"]
  A6 --> F14["Fitur 14: DB gizi"]
  A7 --> F9["Fitur 9: OCR nota"]
  A8 --> F14
  A9 --> F0
  X1 -.->|"tidak dipakai"| CUT["CUT: RBAC"]
  X2 -.->|"P1-KONFLIK"| CUT
```

## 1. Peta fitur → inspirasi → keputusan

Kolom **Ambil** = pola yang dipakai. Kolom **Jangan ambil** = alasan konkret kenapa repo itu tidak bisa dicopy.

### Tier A — jalur demo (wajib, 3 fitur)

| # | Fitur | Repo inspirasi | Ambil | Jangan ambil | Effort |
|---|---|---|---|---|---|
| 1 | **Siklus ompreng** `dikirim → diterima → dihitung → dibalikin` | `openprocurement/openprocurement.api` (117★) | Mesin status eksplisit: satu field `status` + tabel transisi yang valid, tiap transisi menulis event. API publik sektor pemerintah, jadi kosakatanya dekat. | Stack (Python 2-era Pyramid), skema tender. Ambil polanya, bukan kodenya. | 1 hari |
| 2 | **Antrean offline** foto disimpan, sync saat masuk kota | `JaiAakash21/Offline-First-App` (2★), `arif891/nlpwa` (1★) | Alur: simpan blob di IndexedDB → antrean dengan status → retry idempoten pakai `idempotency_key` | Service Worker penuh. Proyek ini HTML+HTMX tanpa build; SW menambah kompleksitas deploy. **IndexedDB** + antrean di JS (±80 baris) — `localStorage` tidak muat (terukur: 0,75 foto JPEG, lihat OPEN-QUESTION #2). | 1 hari |
| 4 | **Alert + eskalasi** saat `verdict=FAIL` | `target/goalert` (2.888★) | **Escalation policy**: level 1 notif → belum di-ack dalam N menit → level 2. Ini yang membedakan alert berguna dari alert yang diabaikan. | Go, PostgreSQL, sistem on-call IT. Tidak ada yang bisa dicopy ke FastAPI. | 0,5 hari |

> Catatan jujur untuk #1: **tidak ada repo yang benar-benar melacak wadah berpindah pemilik.** Cluster 7 isinya repo 1 bintang berspesifikasi satu baris (`virbahu/*`). `openprocurement` adalah analogi struktural, bukan solusi domain.

### Tier B — menutup status PARTIAL (4 fitur)

| # | Fitur | Repo inspirasi | Ambil | Jangan ambil | Effort |
|---|---|---|---|---|---|
| 5 | **Precheck foto** (sudah BUILD, kalibrasi 36 foto) | `indyka/blur-detection` (91★) | Metrik varians Laplacian sebagai pembanding independen untuk ambang yang sudah ada | Jangan ganti `precheck()` — ambang sudah terkalibrasi. Pakai repo ini hanya untuk memvalidasi ambang, bukan mengganti. | 2 jam |
| 12 | **Audit hash chain** | `bkuan001/halo-record` (86★), `codenotary/immudb` (9k★) | Bentuk baris: `prev_hash` + `hash(payload, actor, ts)`, plus endpoint verifikasi rantai | immudb (server terpisah, Go). `store.py` SQLite sudah cukup untuk satu tabel ber-hash. | 1 hari |
| 3 | **Sisa makanan Q1–Q4** | `joaopferreira19/Food-Waste-Detection-using-YOLOv11` (6★) | Gagasan **before/after plate**: dua foto, selisihnya = sisa | **YOLOv11 lokal = melanggar P1.** Hitung sisa lewat Vultr vision dengan dua prompt, bukan model lokal. | 1,5 hari |
| 9 | **OCR nota tulis tangan** | `LPBeaulieu/Handwriting-OCR-ScriptReader` (102★) | Skema keluaran per baris: `{nama_bahan, qty, satuan, harga, total}` + confidence per field | Mesin OCR-nya (Tesseract/ONNX lokal). **P1**: pakai Vultr VLM `deepseek-v4.1-flash-1017`. | 2 hari |

### Tier C — spesifikasi saja, jangan dibangun untuk demo (2 fitur)

| # | Fitur | Repo inspirasi | Kenapa ditunda |
|---|---|---|---|
| 14 | **Database gizi** | `Sanotsu/china-food-composition-data` (409★), `deadletterq/mcp-opennutrition` (216★) | Polanya jelas (JSON/CSV per 100 g + faktor BDD), tapi **datanya belum ada**: TKPI/AKG Indonesia belum diunduh (OPEN-QUESTION D4). Membangun skema tanpa data = kerja kosong. |
| 5b | **Kontrol operasional dapur** (penutup kepala, masker, timelapse) | `rajesh5792/SmartVision` (2★), `mh-masum6875/food-hygiene-vision` (1★) | Semua berbasis YOLO lokal → **P1-KONFLIK**. Yang bisa diambil hanya taksonomi label (hairnet/mask/gloves). Prompt vision Vultr bisa menilainya tanpa model baru, tapi belum ada foto uji berlabel. |

### Tier D — CUT (jangan dipetakan ke fitur)

| Kebutuhan mindmap | Repo yang muncul | Keputusan |
|---|---|---|
| Multi-role, 1 guru banyak peran | Casbin, teleport, logto, spicedb | **CUT.** Semua pustaka otorisasi generik. Masalah aslinya beban peran, bukan model izin. 1 API key cukup untuk demo. |
| Rute & geofence | `googlemaps/js-route-optimization-app` (138★) | **CUT.** Butuh Google Maps berbayar; mindmap sendiri menandai `pengiriman → gagal?`. |
| Pembayaran SPPG↔supplier | — | **CUT.** Tidak ada repo yang cocok; domainnya akuntansi, bukan QC. |
| Onboarding KTP/SIM | — | **CUT.** Bertabrakan dengan P4 (lihat K2/K4 di audit mindmap). |
| Program makan sekolah (pembanding) | `openmensa/openmensa` (88★) | **Referensi saja**, bukan fitur. Berguna untuk melihat model data "menu ↔ sekolah ↔ hari". |

## 2. Yang TIDAK boleh diambil dari repo mana pun

| Aturan | Repo yang melanggar | Konsekuensi |
|---|---|---|
| **P1** — semua inferensi lewat Vultr | semua repo YOLO/PPE/waste lokal; `german-ocr`, `PaddleOCR` | Membangun ini berarti meninggalkan Vultr → amandemen konstitusi |
| **P2** — secret dari env | `fastapi/full-stack-fastapi-template` (punya `.env` + Docker) | Jangan copy struktur config-nya; `config.py` proyek ini sudah fail-closed |
| **Jangan tambah framework** | template Next.js/React, `django-vue3-admin` | 69 test bergantung pada FastAPI murni |
| **Lisensi** | 70 dari 180 repo `NO-LICENSE` | **Jangan copy kode** dari repo tanpa lisensi. Baca polanya, tulis sendiri. |

## 3. Urutan kerja yang disarankan

```mermaid
flowchart TD
  S["Mulai: 69 test hijau"] --> A1["1. ompreng_id + status<br/>1 hari"]
  A1 --> A2["2. antrean offline<br/>1 hari"]
  A2 --> A3["3. alert FAIL + eskalasi<br/>0,5 hari"]
  A3 --> D{"Demo 3 menit<br/>sudah utuh?"}
  D -->|"ya"| B1["4. hash chain<br/>1 hari"]
  D -->|"belum"| A1
  B1 --> B2["5. sisa Q1-Q4<br/>1,5 hari"]
  B2 --> B3["6. OCR nota<br/>2 hari"]
  B3 --> STOP["Stop. Tier C/D<br/>tandai simulasi"]
```

Total Tier A: **2,5 hari**. Tier A+B: **7 hari**. Itu realistis untuk hackathon; Tier C/D tidak.

## 4. Klaim yang harus dihindari saat demo

- Jangan bilang "terinspirasi 180 repo" — 9 yang benar-benar dibuka.
- Jangan bilang hash chain "tamper-proof" — hash chain mendeteksi perubahan, tidak mencegahnya.
- Jangan tampilkan sisa Q1–Q4 sebagai pengukuran — itu estimasi vision, bukan timbangan.
- Jangan klaim integrasi `openmensa`/`openprocurement` — hanya pola yang diambil.

## OPEN-QUESTION

1. Apakah `ompreng_id` diisi manual oleh guru, atau diturunkan dari `(sekolah, tanggal, nomor_urut)`? Menentukan apakah butuh input tambahan di lapangan.
2. ~~Antrean offline di `localStorage` cukup untuk berapa foto?~~ **TERJAWAB 2026-11-27:** tidak cukup. `localStorage` 5 MB menyimpan string UTF-16, jadi base64 menggembungkan 4/3 lalu 2 byte/karakter → JPEG 2,5 MB butuh 6,67 MB. Muat **0,75 foto**. Wajib **IndexedDB** (Blob biner, kuota ~50% disk): 24 foto per 60 MB.
3. Ambang "belum di-ack dalam N menit" untuk eskalasi alert — belum ada angka.
4. Apakah ada anggaran untuk Google Maps kalau rute dibuka lagi?
