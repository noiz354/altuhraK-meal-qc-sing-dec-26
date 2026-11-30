# Database Access — Meal QC (PostgreSQL + pgvector)

Tanggal: 2026-11-28 · Status: aktif
Sumber: `docker-compose.yml:24` · `kitchen-qc/app/config.py:58` · `kitchen-qc/app/store.py:191` · `AGENTS.md §3`

## 1. Konsep

Satu Postgres untuk semua data Meal QC: batch, sisa Q1–Q4, audit hash-chain, jobs/outbox, live frames, invoice/nota, insiden, SOP chunks, semantic cache.

- **Di dalam container**: port **5432** (`postgres:5432`).
- **Dari host (LOCAL/native)**: **5433** (Postgres host 16; `mealqc` superuser + `vector` terpasang sejak migrasi 2026-11-29).
- **Docker mapping**: container dipetakan ke **5434** (`docker-compose.yml:31` `"5434:5432"`) karena host postgres 16 mengikat 5432.
- `DATABASE_URL` LOCAL = `postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc` (native); DOCKER internal = `postgres://mealqc:mealqc-local-only@postgres:5432/mealqc`.
- Di dalam jaringan Docker URL tetap `postgres://mealqc:mealqc-local-only@postgres:5432/mealqc` (`docker-compose.yml:70`).

**Kenapa 5433 (LOCAL)?** Host postgres 16 di 5432 sudah dipakai; 5433 adalah instance host yang sudah di-migrasi (superuser + `vector`). Container Docker dipetakan 5434 agar tidak bentrok dengan 5433. Larangan lama "5433 tanpa vector/bukan superuser" hanya berlaku sebelum migrasi 2026-11-29.

```mermaid
flowchart LR
    subgraph Host["Host (laptop/CI)"]
        PY[pytest / uvicorn]
        DOCKER[DOCKER]
        PY -->|DATABASE_URL 127.0.0.1:5433| DOCKER
    end
    subgraph DC["docker compose network"]
        API[meal-qc-api<br/>uvicorn :8000]
        W[worker<br/>arq]
        PG[(postgres:5432<br/>pgvector/pgvector:pg17)]
        VK[(valkey:6379)]
        API -->|DATABASE_URL postgres:5432| PG
        W -->|DATABASE_URL postgres:5432| PG
        API -->|VALKEY valkey:6379| VK
        W -->|VALKEY valkey:6379| VK
    end
    DOCKER -->|"5434:5432 Docker mapping"| PG
```

```mermaid
sequenceDiagram
    participant App as app Python (psycopg)
    participant PG as Postgres (5432 dalam container, 5433 dari host)
    participant ARQ as ARQ Worker
    App->>PG: connect(postgres://...@127.0.0.1:5433/mealqc)
    PG-->>App: connection + pools
    App->>PG: INSERT batches / jobs / live_frames
    App->>PG: audit_logs hash-chain (append-only trigger)
    ARQ->>PG: update jobs status running/succeeded/failed
```

## 2. File kunci

| File | Peran |
|---|---|
| `docker-compose.yml:24` | Service `postgres` (image `pgvector/pgvector:pg17`, volume `pgdata`, `5433:5432`) |
| `scripts/db-init.sql` | Extension + tabel awal (hanya saat volume pertama) |
| `kitchen-qc/app/config.py:58` | `DATABASE_URL` dibaca sekali saat import; validasi `postgresql://`; fail-closed bila kosong |
| `kitchen-qc/app/store.py:191` | `connect()` → psycopg (autocommit) + `SCHEMA` (semua `CREATE TABLE IF NOT EXISTS`) |
| `kitchen-qc/tests/conftest.py:16` | Fixture `DELETE` per tabel + flush Valkey antar test |

## 3. Cara query dari host

### 3a. Langsung ke container (psql, tanpa password host)

```bash
docker exec -it mealqc-postgres psql -U mealqc -d mealqc
```

- `mealqc` adalah superuser di DB ini (bisa `CREATE EXTENSION vector`).
- Sekali jalan:

```bash
docker exec mealqc-postgres psql -U mealqc -d mealqc -c "SELECT current_database();"
docker exec mealqc-postgres psql -U mealqc -d mealqc -c "\dx"
# Name  | Version | Description
# vector| 0.8.7   | vector data type and ivfflat and hnsw
```

### 3b. Python (psycopg, lewat TCP host)

```python
import psycopg
conn = psycopg.connect("postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc", autocommit=True)
```

- Host `127.0.0.1`, port `5433`, DB `mealqc`, user `mealqc`, password `mealqc-local-only`.
- Ini yang dipakai `config.py` dan test.

### 3c. Pytest

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests -q
```

### 3d. Di dalam Docker Compose (API/worker)

```yaml
environment:
  DATABASE_URL: postgres://mealqc:mealqc-local-only@postgres:5432/mealqc
```

- Hostname `postgres` = nama service, bukan `127.0.0.1`.
- Port internal selalu `5432` (tidak perlu mapping host).

## 4. Commits

Setiap perubahan skema lewat Git: file Python/doc di-commit, DB di-commit via `db-init.sql` + `store.py SCHEMA`.

```bash
git add kitchen-qc/app/store.py scripts/db-init.sql
git commit -m "fix(db): ubah skema ..."
git push origin main
```

Aturan:
- `store.py` pakai `CREATE TABLE IF NOT EXISTS` + `ALTER ... IF NOT EXISTS` (idempoten, aman di-restart).
- `scripts/db-init.sql` hanya jalan saat volume pertama; jangan andalkan untuk migrasi sesudahnya.
- `audit_logs` append-only: trigger menolak `UPDATE`/`DELETE` — jangan coba-coba hapus baris audit.
- `jobs` + `outbox` durable, selalu tulis status dulu sebelum enqueue.

## 5. Yang tidak boleh

- Pakai port 5432 (host postgres lain) atau DB host tanpa `vector` (larangan lama; 5433 sekarang sudah `vector`-ready).
- Commit `.env` / secret ke repo.
- Baca `DATABASE_URL` di tempat lain selain `config.py`.
- Tambah kolom tanpa `IF NOT EXISTS` / tanpa rollback plan.
