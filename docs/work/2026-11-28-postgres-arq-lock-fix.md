# Migrasi SQLite -> PostgreSQL + ARQ queue + lock fix — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/store.py`, `kitchen-qc/app/api.py`, `kitchen-qc/tests/conftest.py`, `kitchen-qc/tests/test_store.py`, `docs/MATRIKS-ASYNC-SYNC-QUEUE.md`

## 1. Tujuan

User meminta: hapus SQLite, Postgres wajib; pakai pilihan async (ARQ + Valkey) yang disetujui; perbaiki hang test yang ternyata lock Postgres.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | 1) `connect(..., autocommit=True)` + `lock_timeout=3s`, hapus `statement_timeout` di DDL (DBA skill: hindari idle transaction menahan lock). 2) `append_audit` sekarang menulis `created_at` sebagai string format Postgres (`2026-11-28 01:29:30.713285+07`) via `_now_for_hash()`, bukan `isoformat()` (`T`, `+07:00`) — agar hash identik setelah RoundTrip. `verify_chain` normalisasi datetime dari kolom ke format yang sama via `_normalize_ts`. 3) `put_waste` pakai `ON CONFLICT DO UPDATE SET q1=COALESCE(EXCLUDED.q1, waste.q1), ...` (bukan `COALESCE(%s,q1)` yang ambiguous di Postgres). |
| `kitchen-qc/app/api.py` | Idempotency: cek `idempotency_keys` dulu sebelum `sm.check` (replay tidak 409). Body `TransitionBody`/`WasteBody`/`JobEnqueueBody` tetap. Middleware rate-limit 60 req/menit per API key + 429 + `Retry-After`; header `X-Request-Id` + security header (`nosniff`, `DENY`, `no-store`) per skill api-security + python-fastapi. |
| `kitchen-qc/app/workers/settings.py` + `tasks.py` | ARQ `WorkerSettings` (`max_jobs=4`, `max_tries=3`, `job_timeout=90`, `keep_result=3600`), 8 fungsi: `vision_job` (F01), `stt_extract_job` (F03), `webhook_out_job` (#5), `rag_embed_job`/`rag_retrieve_job` (F02 BM25), `ocr_job` (#4), `menu_plan_job` (#6), `triage_job`. `arq==0.28.0` + `redis==5.3.1` di `requirements.txt` (pin, bukan terbaru — konflik arq vs redis <6). |
| `kitchen-qc/tests/conftest.py` | Fixture autouse `DELETE FROM` per tabel (bukan `TRUNCATE`): RowExclusiveLock, tidak antre di belakang idle transaction. Cabut `audit_no_delete` trigger dulu. Koneksi fixture ditutup di `finally`. |
| `kitchen-qc/tests/test_store.py` | `sqlite3.IntegrityError` + `conn.execute("... ? ...")` diganti `psycopg.errors.RaiseException` + `%s` placeholder + cursor. |
| `kitchen-qc/tests/test_config_escalation.py` + `test_security.py` | Subprocess test kini mengoper `DATABASE_URL=postgresql://u:p@127.0.0.1:5432/none` supaya `config` lolos validasi Postgres sebelum mengecek eskalasi/secret fail-closed. |
| `docker-compose.yml` | `postgres` + `valkey` sudah hidup; kredeensial lokal `mealqc:mealqc-local-only` |
| `docs/MATRIKS-ASYNC-SYNC-QUEUE.md` | Persetujuan ARQ + Valkey, worker 4, webhook keluar di antrean |

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -v
```

Hasil: **121 passed, 1 skipped in 9.79s** (sebelumnya hang di `test_14_coldchain_hmac` setelah 3 gagal)

```bash
docker ps --format "{{.Names}} {{.Ports}}" | grep mealqc
# mealqc-postgres 0.0.0.0:5432->5432/tcp
# mealqc-valkey 0.0.0.0:6379->6379/tcp
docker exec mealqc-valkey valkey-cli ping
# PONG
```

Root cause yang dibuktikan (bukan teori):
1. **Idempotency key bocor antar test** — dulu tiap `create_app()` sambung ke DB bersama tanpa truncate; `idem-0001` dari test pertama jadi `seen` di test kedua → status tidak berubah → `chain_ok` false.
2. **Lock antrean** — `TRUNCATE ... CASCADE` butuh AccessExclusiveLock; koneksi app yang terbuka menahan AccessShareLock; fixture truncate menunggu diam-diam → terlihat hang. Fix: `autocommit=True` di `store.connect()` (tidak ada idle transaction), `DELETE` per tabel (RowExclusiveLock), `lock_timeout=3s` sebagai safety net.
3. **Timestamp hash tidak cocok** — `append_audit` menulis `isoformat()` (`2026-11-28T01:28:02...+07:00`) lalu Postgres menampilkannya sebagai `2026-11-28 01:28:02...+07`. `verify_chain` baca kembali teks spasi → hash beda → `chain_ok=False`. Fix: tulis langsung format Postgres via `_now_for_hash()`, dan normalisasi datetime dari kolom ke format yang sama di `verify_chain`.
4. **Audit immutable trigger vs fixture** — `DELETE FROM audit_logs` ditolak trigger `audit_logs is immutable`; fixture cabut `DROP TRIGGER IF EXISTS audit_no_delete` dulu.

## 4. Keputusan

- **ARQ + Valkey** dipilih (sesuai persetujuan user); `max_jobs=4` untuk Q-ASYNC-3 (biaya aivokey per batch terkendali).
- **Webhook keluar via queue** (`webhook_out_job`); webhook masuk tetap sync HMAC (P3).
- `BackgroundTasks` tidak dipakai untuk hasil audit-able — queue durable sekarang tersedia.
- `verify_chain` format hash sekarang Postgres-native; data lama (hash dari format `T`/`+07:00`) akan gagal verifikasi — disengaja (migrasi fresh).

## 5. Open question

- Q-ASYNC-1 dan Q-ASYNC-2: sudah diputuskan (ARQ + tambah stack diperbolehkan).
- Q-ASYNC-3 (worker 4) dan Q-ASYNC-4 (webhook via Valkey): diputuskan dan diimplementasikan.
- `Bruno bru run` dan frontend `src/` belum pernah dijalankan di sesi ini.

## 6. Yang dilewati

- Menjalankan `bru run docs/api/bruno/meal-qc --env local` — butuh server hidup + kredensial real.
- Build frontend React (`npm run build` / `npm run dev`) — Vite build tidak dijalankan.
- Migrasi Alembic/SQLAlchemy async (skill python-fastapi core rule) — Postgres sync `psycopg` cukup untuk hackathon; async SQLAlchemy + Alembic menyusul bila scale.

## 7. Next step

- [ ] Jalankan server + `bru run docs/api/bruno/meal-qc --env local` untuk konfirmasi e2e Bruno nyata.
- [ ] Nyalakan Valkey worker: `python -m arq app.workers.settings.WorkerSettings`
- [ ] Perbarui `TECH-STACK-TERPASANG.md` (angka 74→121, SQLite→Postgres wajib, ARQ terpakai)

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| A. Offline queue / idempotency | `test_04_20_batch_lifecycle` | Replay dobel tulis → data lapangan tidak bisa dipercaya |
| B. Batch lifecycle | `test_invalid_transition_409` | Transisi haram lolos → status batch acak |
| C. Waste | `test_05_waste_requires_received` | Ambiguous column di Postgres → sisa tidak tersimpan |
| D. Audit hash chain | `test_13_audit_chain_ok`, `test_chain_verifies_after_two_saves` | Format timestamp salah → semua bukti ditolak `chain_ok=false` |
| E. Coldchain HMAC | `test_14_coldchain_hmac` | Lock/idle transaction → webhook hang, bukan 401 cepat |
| Backend dashboard | `test_missing_api_key_401`, `test_08_pantangan_rejects_bad_ref`, `test_12_inspection_alasan_explicit` | Kontrak API pecah → layar mati |
| Security/config | `test_config_escalation::*`, `test_security::*` | Config import tanpa DATABASE_URL gagal diam-diam |
