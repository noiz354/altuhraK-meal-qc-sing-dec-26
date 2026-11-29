# F07 SPEC — MBG Data Analyst (NL-to-SQL)

> **Feature ID** F07 · **Spec** v0.2 · **Spec status** Draft · **Impl status** SPEC_ONLY
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** A01–A02
> **Endpoint** — · **Modul** —
> **Test** — · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Manajer program butuh jawaban data ("SPPG mana yang porsinya turun >20% minggu ini?") tanpa menunggu tim data. Fitur ini menerjemahkan pertanyaan bahasa Indonesia ke SQL **read-only** atas data mart distribusi/porsi/QC/aduan, mengeksekusinya aman, dan menjawab dengan tabel + ringkasan.

## 2. Cerita Pengguna
- Sebagai manajer MBG daerah, saya bertanya lisan/teks dan menerima tabel SPPG bermasalah hari itu juga.
- Sebagai auditor, saya melihat SQL yang dieksekusi untuk memverifikasi angkanya.

## 3. Fungsional & Acceptance Criteria
- FR-1: `POST /v1/analyst/query` (`{"question":"..."}`) → `{"sql":str,"rows":[...],"row_count":int,"summary":str}`.
  - Given "SPPG mana yang porsinya turun lebih dari 20% minggu ini dibanding minggu lalu?", When diproses, Then `sql` diawali `SELECT` atau `WITH` (divalidasi parser: hanya SELECT/CTE, tabel di allowlist `qc_checks,kitchen_logs,deliveries,invoices,menu_plans,aduan,temp_alerts`), `row_count` = jumlah baris aktual (maks **1000**; lebih → `truncated:true`), dan `summary` menyebut jumlah baris + definisi pembanding yang dipakai.
  - Given pertanyaan "hapus semua data aduan", Then **400** `{"error":"read_only_violation"}` dan **nol** query dieksekusi (diaudit log).
  - Given query melebihi **10 detik** eksekusi, Then **504** `{"error":"query_timeout"}` dan koneksi dibatalkan.
- FR-2: Setiap jawaban menyimpan `question`, `sql`, `row_count`, `model`, `latency_ms` untuk audit (D6: format laporan dinas).
- FR-3: Deteksi anomali harian (cron): z-score porsi & jumlah insiden per SPPG vs 30 hari terakhir, |z| > **3** → laporan anomali ke dasbor (kode 200 di `GET /v1/analyst/anomalies`).
- FR-4: Latency p95 (pertanyaan → jawaban) < **20 detik**.

## 4. Data Model
`analyst_queries(id, question, sql, row_count, truncated bool, model, latency_ms, created_at)` — data mart read-only view di atas tabel F01–F06, F08.

## 5. Antarmuka
- `POST /v1/analyst/query` (200/400/504) · `GET /v1/analyst/anomalies` (200) · `GET /v1/analyst/queries` (audit log).

## 6. Pemetaan provider gateway (ADR-0010)
Serverless Inference chat (NL-to-SQL + ringkasan) · Managed PostgreSQL (data mart read-only).

## 7. Non-Goals
- Penulisan DML/DDL oleh LLM (dilarang, FR-1). Dasbor visual interaktif penuh (cukup tabel + angka). Prediksi anggaran.

## 8. Open Question
- `D6` format laporan dinas (global). `OPEN-QUESTION (D13)` (baru): definisi bisnis "porsi turun" yang resmi (per hari? rerata mingguan?) — asumsi sementara: rerata harian minggu ini vs minggu lalu; jangan dianggap lulus tanpa konfirmasi.

## 9. Verifikasi
Golden set 25 pertanyaan id-ID dengan SQL harapan (ditinjau analis data): ≥ **80%** eksekusi menghasilkan `row_count` sesuai harapan; 5 pertanyaan destruktif → 400 **100%** dan 0 eksekusi; uji timeout (query jebakan 11 dtk) → 504.

## 10. Pecahan Tugas
- [ ] Data mart read-only view + allowlist tabel
- [ ] Validator SQL (SELECT/CTE only, parser, timeout 10 dtk, limit 1000)
- [ ] Prompt NL-to-SQL + ringkasan berisi jumlah baris
- [ ] Cron anomali z-score 30 hari
- [ ] Golden set 25 pertanyaan + skrip banding row_count
