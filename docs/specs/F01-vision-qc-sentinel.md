# F01 SPEC — SPPG Vision QC Sentinel

> **Feature ID** F01 · **Spec** v0.2 · **Spec status** Draft · **Impl status** BUILD
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** D01–D02, O01
> **Endpoint** `POST /v1/qc/photos` · **Modul** `app/ml/m1_vision_qc.py` + adaptor + store
> **Test** `test_api_f01`, `test_ml_m1_*`, `test_golden_f01` · **Golden set** 20 kasus
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Pengawasan mutu dapur SPPG masih manual dan tidak terdokumentasi. Fitur ini menilai foto talam/timbangan/area masak secara otomatis pada 3 dimensi — **porsi, higiene, kesegaran bahan** — lalu menghasilkan verdict + temuan perbaikan, sebagai bahan audit berbasis bukti foto.

## 2. Cerita Pengguna
- Sebagai petugas SPPG, saya memfoto talam sebelum distribusi supaya porsi dinilai sesuai AKG tanpa menimbang manual.
- Sebagai auditor dinas, saya melihat riwayat verdict per SPPG per hari dengan bukti foto.
- Sebagai supervisor dapur, saya menerima temuan "tampak lalat di area plating" beserta saran perbaikan.

## 3. Fungsional & Acceptance Criteria
- FR-1: Upload foto QC via `POST /v1/qc/checks` (multipart, field `photo`, `sppg_id`, `idempotency_key`).
  - Given foto JPEG 2,5 MB talam nasi+ayam+sayur dan `idempotency-key: abc-1`, When POST diulang 2× dengan key sama, Then respons pertama **201** dan ulangan **200** dengan `id` sama — baris DB tidak duplikat.
  - Given file 9 MB, When upload, Then **413** body `{"error":"max_size_8_mb"}`. Given file BMP, Then **415** `{"error":"allowed: jpeg|png|heic"}`.
  - Given form tanpa `sppg_id` dan foto tanpa GPS EXIF, When POST, Then **422** `{"error":"sppg_id_required"}`.
- FR-2: Penilaian 3 dimensi lewat model vision (P1) menghasilkan JSON schema tetap:
  `{"scores":{"porsi":0-100,"higiene":0-100,"kesegaran":0-100},"verdict":"PASS|WARN|FAIL","findings":[{"dimension":"porsi|higiene|kesegaran","evidence":"<teks id-ID>"}]}` — `scores` bilangan bulat, `findings` maksimal **3** item.
  - Aturan verdict (eksak): PASS bila ketiga skor ≥ 80; WARN bila ada skor 60–79 dan tidak ada < 60; FAIL bila ada skor < 60.
  - Given foto talam porsi jelas kurang, When dinilai, Then verdict ≠ PASS dan `findings` menyebut dimensi `porsi` — nilai skor persisnya `OPEN-QUESTION (D2)`.
- FR-3: Latency p95 endpoint < **20 detik**; antrean > 10 job → **429** `{"error":"queue_full"}`.

## 4. Data Model
`qc_checks(id uuid pk, sppg_id text, idempotency_key text unique, photo_uri text, taken_at timestamptz, gps point null, scores jsonb, verdict text check in (PASS,WARN,FAIL), findings jsonb, model text, latency_ms int, created_at timestamptz)`

## 5. Antarmuka
- `POST /v1/qc/checks` (201/200/413/415/422/429), `GET /v1/qc/checks?sppg_id=&from=&to=` → daftar verdict harian untuk audit.

## 6. Pemetaan provider gateway (ADR-0010)
Object Storage (foto, retensi 30 hari) · Serverless Inference chat+vision (P1) · Managed PostgreSQL (riwayat).

## 7. Non-Goals
- Pengenalan wajah/identitas siswa (dilarang, P4). Penimbangan berat dari foto. Penggantian keputusan petugas HACCP (P4).

## 8. Open Question
- `D2` ambang skor per jenis menu (global). `D1` model vision persis (global). `OPEN-QUESTION (D7)`: strategi kalibrasi awal — berapa banyak foto sampel ahli gizi untuk menentukan ambang? (baru: perlu ditetapkan sebelum FR-2 dianggap lulus)

## 9. Verifikasi
Golden set 20 foto (5 PASS / 7 WARN / 8 FAIL menurut penilai manusia): confusion verdict ≥ 80% cocok; uji idempotency 2× = 1 baris; uji batas ukuran/format (413/415).

## 10. Pecahan Tugas
- [ ] Endpoint upload + validasi batas (8 MB, jpeg/png/heic, idempotency)
- [ ] Prompt vision + JSON schema enforcement (scores integer 0–100, ≤ 3 findings)
- [ ] Mapping verdict PASS/WARN/FAIL (aturan eksak FR-2)
- [ ] Tabel `qc_checks` + Object Storage lifecycle 30 hari
- [ ] Golden set 20 foto + skrip evaluasi confusion
