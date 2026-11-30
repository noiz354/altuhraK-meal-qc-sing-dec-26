# F07 SPEC — MBG Data Analyst (NL-to-SQL)

> **Feature ID** F07 · **Spec** v0.4 · **Spec status** Draft · **Impl status** BUILD (D13 diputuskan 2026-11-30)
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-02) · **Layar** A01–A02
> **Endpoint** — (Slice 2: `POST /v1/nl-to-sql`, di balik flag) · **Modul** — (Slice 1: `app/nl_sql_guard.py`)
> **Test** — Slice 1: `tests/test_nl_guard.py` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-02.md` (AC-1..AC-11). Spec ini disinkronkan ke AT-02;
> kontrak lama `POST /v1/analyst/query` → `{"sql":...}` TIDAK dipakai.

## 1. Masalah & Sasaran
Owner bertanya dalam bahasa Indonesia dan menerima jawaban berupa **angka agregat + evidence**
dari data batch dan waste, tanpa menunggu laporan manual. Jawaban tidak pernah berisi SQL.

## 2. Cerita Pengguna
- Sebagai owner, saya bertanya "berapa % sisa Q4 untuk batch B-2026-11-28?" dan menerima
  angka + evidence (`batch_id`, `dari`, `sampai`, `baris_dipakai`).
- Sebagai auditor, saya melihat SQL yang dieksekusi **di log server** (tanpa PII), bukan di API.

## 3. Definisi

- **Q1–Q4 = 4 kuadran sisa ompreng per batch** (diputuskan owner 2026-11-30).
  Q1/Q2/Q3/Q4 = persentase sisa pada kuadran 1-4; `waste.kuadran_terisi` = jumlah kuadran
  terisi; `total_persen` = total sisa. Tanpa label Q spesifik, jawaban meminta klarifikasi
  ("Q1, Q2, Q3, atau Q4?").
- **Jawaban agregat:** angka/ringkasan + evidence. Angka dari hasil query, dirangkai template,
  tidak ditulis ulang LLM. Tidak pernah berisi SQL.
- **Allowlist final (D13 diputuskan 2026-11-30):** tabel `batches, waste, sppg, schools`
  (kolom di `config.F07_ALLOW_COLS`). Daftar lama
  `qc_checks, deliveries, aduan, menu_plans, temp_alerts` dihapus — tabel itu tidak ada di DB
  nyata (`store.py`). Tabel keuangan tidak ikut.
- **D13 = diputuskan 2026-11-30**: "porsi turun" = rata-rata mingguan vs minggu sebelumnya; boleh rilis = ya.

## 4. Fungsional & Acceptance Criteria (ringkas; detail di AT-02)
- Slice 1 — guard `kitchen-qc/app/nl_sql_guard.py`: hanya SELECT tunggal (AST sqlglot; port pola
  `adopt/Text2SQL/backend/app/core/sql/guard.py`, MIT), tolak multi-statement, DML/DDL,
  CTE menulis, `SELECT...INTO`, fungsi terlarang, tabel/kolom di luar allowlist.
  LIMIT efektif ≤ 1000 (tanpa LIMIT → `LIMIT 1000`; `LIMIT 5` tetap; `LIMIT 5000` → 1000). **AC-1.**
- Slice 2 — `POST /v1/nl-to-sql` di balik flag `F07_NL_SQL_ENABLED` (default mati → 404,
  AC-4): mask PII → LLM (`adapters/llm_chat.py`, pertanyaan+skema, tanpa baris data) → guard →
  eksekusi role read-only + timeout 10 dtk → jawaban template + evidence. **AC-2, AC-3, AC-6–AC-11.**
- Slice 3 — kartu read-only A01/A02 di balik flag sama; tidak ada SQL di DOM/respons. **AC-5.**
- Skema respons: `{"jenis": "jawaban|klarifikasi|ditolak|tidak_ada_data", "jawaban": str,
  "evidence": {"batch_id","dari","sampai","baris_dipakai"}}`. Tidak ada field `sql`/`selisih`.
- Pesan pengguna (AT-02): menulis → "query tidak diizinkan (hanya baca)"; allowlist →
  "data tersebut tidak tersedia untuk ditanyakan"; DB down → "Layanan sementara tidak tersedia,
  pertanyaan belum bisa dijawab"; LLM down → "layanan belum bisa menjawab sekarang";
  kosong → "tidak ada data untuk periode ini"; timeout → "Pertanyaan terlalu berat, persempit
  rentang tanggal".

## 5. Data Model & Allowlist
`tabel batches(batch_id, sppg_id, school_id, tanggal, porsi, status, jumlah_diterima,
jumlah_dibalikin)` · `waste(batch_id, q1..q4, total_persen, kuadran_terisi)` ·
`sppg(id, nama, status)` · `schools(id, nama, sppg_id, status)`. Kolom lain (mis. `pantangan`,
`audit_logs`, transaksi keuangan) TIDAK masuk allowlist. Audit: SQL dieksekusi di log server.

## 6. Non-Goals
Query menulis, dashboard kustom, multi-turn, bahasa selain Indonesia, rilis sebelum D13.

## 7. Open Question
`D13` (allowlist final + boleh rilis?) · target akurasi set baku · peran pengguna (AC-10) ·
scoping multi-dapur · default periode "hari ini" vs klarifikasi.

## 8. Verifikasi
`pytest kitchen-qc/tests/test_nl_*.py -q` (Slice 1: `test_nl_guard.py` 7 test lulus) ·
selisih vs `GET /v1/stats/waste-aggregation` = 0 (tol 0,1) · `verify_docs.py --fast` PASS.
Detail tabel test + dampak bila rusak: `30-11-26-adopt-tickets/AT-02.md` § Verification/Dampak.
Status `05-TRACEABILITY.md` §2 tetap SPEC_ONLY sampai D13 diputuskan (AC-4).

## 9. Pecahan Tugas
- [x] Guard `app/nl_sql_guard.py` + `sqlglot==30.21.0` di `requirements.txt` + test Slice 1
- [ ] Data mart read-only view + role DB read-only
- [ ] `POST /v1/nl-to-sql` + mask PII + prompt NL-to-SQL + jawaban template
- [ ] Kartu A01/A02
- [ ] Golden set pertanyaan baku
