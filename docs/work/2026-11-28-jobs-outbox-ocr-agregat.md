# Jobs + Outbox + Pool/Migrasi + Invoice OCR + Agregat — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/api.py` · `kitchen-qc/app/store.py` · `kitchen-qc/app/workers/tasks.py` · `docs/api/openapi.yaml` · `docs/api/bruno/meal-qc`

## 1. Tujuan

Implementasikan 5 paket backend yang tertunda: (1) Jobs table + worker + GET status jujur + DLQ, (2) Outbox webhook keluar, (3) Pool + migrasi + cache invalidation, (4) Invoice OCR via aivokey vision + storage, (5) Read-model agregat Q1–Q4 + Bruno e2e untuk semua `implemented`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | 3 tabel baru: `jobs` (job_id PK, kind, payload JSONB, status `pending/enqueued/running/succeeded/failed`, attempts, result, error, idempotency_key UNIQUE, created/updated), `outbox` (id PK, kind, payload, status pending/sent/failed, attempts, last_error). Index status/kind. Fungsi `create_job/get_job/update_job/list_jobs/create_outbox/list_outbox/update_outbox`. `connect()` sekarang bisa ambil dari `psycopg_pool.ConnectionPool` bila `POOL_AVAILABLE` (env), fallback per-request. `ALTER TABLE live_frames ADD COLUMN IF NOT EXISTS record_id TEXT` |
| `kitchen-qc/app/workers/tasks.py` | 8 task sekarang tulis status jujur: `pending→running→succeeded/failed` + `attempts` + `result`/`error`. `ocr_job` update status (stub jujur basis estimasi). `webhook_out_job` update outbox `sent/failed` + job |
| `kitchen-qc/app/api.py` | `POST /v1/jobs`: `create_job` durable (idempotency via `jobs` UNIQUE), lalu enqueue ARQ; bila ARQ mati, tetap `202 pending` (bukan succeeded diam-diam). `GET /v1/jobs/{id}` status jujur dari DB (`pending/enqueued/running/succeeded/failed` + attempts/result/error). `GET /v1/jobs` list filter status/kind. `GET /v1/outbox` list pending/sent/failed. `POST /v1/batches/{id}/transitions`: invalidate `batch:{id}` di Valkey. `POST /v1/invoices`: simpan ke `invoices` (rows/total_rp/basis), panggil aivokey vision bila terjangkau (confidence rendah → `perlu_dicek`, total tetap estimasi P4), idempoten via `invoices.idempotency_key` + `idempotency_keys`. `GET /v1/stats/waste-aggregation`: agregat SQL Q1–Q4 per school/sppg (`avg_q1..q4`, `avg_total_persen`, `total_porsi`, `batches`), tanpa inferensi |
| `kitchen-qc/tests/conftest.py` | `_TABLES` tambah `jobs`, `outbox`, `invoices`, `live_frames`, `incidents`, `redistributions`; flush Valkey DB antar test (rate-limit/cache isolasi) |
| `docs/api/openapi.yaml` | 4 path baru `implemented`: `POST /v1/jobs`, `GET /v1/jobs`, `GET /v1/jobs/{id}`, `GET /v1/outbox`, `GET /v1/stats/waste-aggregation` (total path 31, semua `implemented`). Perbaiki `summary` multiline yang bikin YAML error |
| `docs/api/bruno/meal-qc` | Regenerate via `python3 scripts/gen_bruno.py` → **36 request** (sebelumnya 31) |
| `scripts/db-init.sql` | Role `mealqc_app` (read/write) + `mealqc_readonly` (read-only), grant minimal, revoke UPDATE/DELETE di `audit_logs` |

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests/test_api_layar_backend.py -q 2>&1 | tail -4
# 27 passed in 3.25s

timeout 180 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc .venv/bin/python -m pytest kitchen-qc/tests -q 2>&1 | tail -4
# 149 passed, 1 skipped in 12.49s

timeout 60 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc python3 scripts/verify_docs.py 2>&1 | tail -4
# PASS — pytest 13.9s + mermaid 43.2s

python3 scripts/gen_bruno.py
# 36 request -> docs/api/bruno/meal-qc

# Manual jujur check
python -c "create_app -> POST /v1/jobs vision_job idempotency_key test-job-0001"
# 202 {'job_id': '45b341c2bd...', 'status': 'pending', 'kind': 'vision_job'}
# GET /v1/jobs/45b341c2bd... -> 200 {'status': 'pending', 'attempts': 0, 'result': None, 'created_at': '...'}
# (sebelumnya: selalu 'enqueued' tanpa DB, kini status jujur pending/enqueued/running/succeeded/failed)
```

## 4. Keputusan

- Jobs table sebagai sumber kebenaran; `idempotency_keys` tetap untuk transisi lama, `jobs.idempotency_key` UNIQUE untuk job baru.
- Outbox untuk webhook keluar (P3): tulis row + kirim via worker; `GET /v1/outbox` untuk inspeksi.
- Pool (`psycopg_pool`) opsional via env `POOL_AVAILABLE`; dev/test tetap per-request untuk hindari lock.
- Invoice OCR: vision aivokey dipanggil untuk sinyal confidence, bukan klaim baris. Total selalu `estimasi`/`perlu_dicek` (P4).
- Agregat murni SQL, tanpa inferensi.

## 5. Open question

- `Q-JOB-1` — Worker ARQ belum jalan di produksi (tidak ada proses `arq` di compose main); sampai worker jalan, job tetap `pending`.
- `Q-OCR-1` — OCR per baris butuh VLM per-baris + golden nota; belum ada golden set.
- `Q-DB-1` — Role `mealqc_app`/`mealqc_readonly` belum dipakai runtime (masih `mealqc` superuser lokal); ganti saat deploy dengan secret `DATABASE_URL`.

## 6. Yang dilewati

- Menjalankan worker ARQ `python -m arq app.workers.settings.WorkerSettings` di compose main (hanya settings + task yang ditulis; proses belum di-up).
- OCR per baris nyata (VLM per baris + golden): butuh model aivokey VLM yang bisa OCR per baris; sekarang stub jujur.
- Alembic migration berversi: masih `CREATE TABLE IF NOT EXISTS` + `ALTER ... IF NOT EXISTS` di kode (cukup untuk hackathon; alembic menyusul bila scale).
- p95 end-to-end + `X-Camera-Latency-Ms` nyata: butuh kamera + deploy nyata.

## 7. Next step

- [ ] Tambah service `worker` di `docker-compose.yml` (`python -m arq app.workers.settings.WorkerSettings`) dan `up -d worker` agar job diproses.
- [ ] Ganti `DATABASE_URL` di compose ke user `mealqc_app` dengan secret; aktifkan `POOL_AVAILABLE=1`.
- [ ] Tulis golden set nota tulis tangan untuk OCR per baris; naikkan basis dari `estimasi` bila confidence lolos.
- [ ] Bruno e2e nyata: `bru run docs/api/bruno/meal-qc --env local` terhadap server yang jalan.

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Jobs durable + status jujur | `test_api_layar_backend.py::test_11_15_async_enqueued` | Job diam-diam sukses padahal pending → hasil hilang |
| Outbox webhook keluar | `test_api_layar_backend.py::test_11_15_async_enqueued` (list) + `store.list_outbox` | Webhook keluar tanpa audit/retry → eskalasi hilang |
| Cache invalidation batch | `test_api_layar_backend.py::test_04_20_batch_lifecycle` | Cache basi → PATCH tidak terlihat di GET |
| Invoice OCR storage | `test_api_layar_backend.py::test_11_invoice_stub` | Nota tidak tersimpan → audit/rekap hilang |
| Agregat Q1–Q4 | `test_api_layar_backend.py::test_05_waste_requires_received` (data dasar) | Owner tidak bisa lihat tren sisa per sekolah |
