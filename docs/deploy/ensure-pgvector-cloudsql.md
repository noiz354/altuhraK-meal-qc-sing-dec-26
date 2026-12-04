# Prompt: pastikan Cloud SQL mendukung pgvector —Meal QC (altuhrak-meal-qc-sing-dec-26)

## Konteks (baca dulu sebelum bertindak)

Proyek **altuhrak-meal-qc-sing-dec-26**, database Postgres 17 di Cloud SQL
(instance `mealqc-pg`, profile hemat `db-g1-small`, zona `asia-southeast2-a`).
Aplikasi memakai **pgvector** secara *hardcode* di schema:

```sql
-- kitchen-qc/app/store.py:324 (SCHEMA dijalankan connect() di :504)
embedding vector(1024) NOT NULL
-- store.py:335, 328
prompt_embedding vector(1024) NOT NULL
USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64)
```

**Masalahnya:** tidak ada `CREATE EXTENSION` di mana pun.

```bash
grep -rn "CREATE EXTENSION" kitchen-qc/app/store.py kitchen-qc/migrations/*.sql
# (nol hasil)
```

Di lokal ini jalan karena image `pgvector/pgvector:pg17` (`store.py:312`).
Di Cloud SQL, `vector` **tidak otomatis aktif** — setiap `CREATE TABLE sop_chunks`
akan gagal `UndefinedObject: type "vector" does not exist` karena tipe `vector(1024)`
tidak dikenal. Ini **jebakan O1** di `docs/03-ARCHITECTURE-SPEC.md` §12.3.

> Fakta lokal (diverifikasi 2026-12-02): Postgres 5433 sudah punya
> `vector 0.6.0` dan `pgcrypto 1.3` terpasang (`pg_available_extensions`).
> `postgis 3.4.2` tersedia tapi **tidak dipasang — dan tidak perlu** (tidak ada GIS).

## Tugas (urut, jangan dibalik)

### 1. Siapkan `CREATE EXTENSION` untuk Cloud SQL — di terraform, bukan manual lagi

Di `infra/terraform/gcp/data.tf`, setelah `google_sql_database_instance.pg` dan
`google_sql_user.app` ada, tambahkan resource:

```hcl
# pgvector HARUS ada sebelum API start (O1). Cloud SQL mendukungnya dan
# user database (mealqc) boleh CREATE EXTENSION vector di database mealqc.
resource "null_resource" "create_extension_vector" {
  depends_on = [google_sql_database.mealqc]

  provisioner "local-exec" {
    command = <<-EOT
      psql "${google_sql_database_instance.pg.private_ip_address}/mealqc?sslmode=require" \
        -U ${google_sql_user.app.name} -d mealqc \
        -c "CREATE EXTENSION IF NOT EXISTS vector;" \
        -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"
    EOT
  }
}
```

**_catatan penting_:** `psql` adalah konektor lokal. Untuk eksekusi ini,
paling bersih pakai `gcloud sql connect mealqc-pg --user=mealqc` (proxy)
atau `cloud-sql-proxy` — *bukan* akses langsung ke private IP dari laptop,
karena instance punya `ipv4_enabled = false` (`data.tf:26-30`).

### 2. Jangan taruh CREATE EXTENSION di terraform kalau bisa dihindari

Bilamana tidak ada konektor dari mesin deploy ke Cloud SQL, jalankan manual sekali saja
via Cloud SQL Studio:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Verifikasi
SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','pgcrypto');
-- probe: SELECT '[1,2,3]'::vector;
```

### 3. Tambahkan test yang membuktikan extension ada — sebelum API di-deploy

Baris test di repo (pola `test_api_f01.py`):

```python
# kitchen-qc/tests/test_pgvector_extension.py
import psycopg, os
DSN = os.environ["DATABASE_URL"]

def test_pgvector_ada():
    with psycopg.connect(DSN, row_factory=psycopg.rows.dict_row) as conn:
        r = conn.execute(
            "SELECT extname, extversion FROM pg_extension WHERE extname='vector'"
        ).fetchone()
        assert r and r["extversion"], "extension vector belum dipasang"
        conn.execute("SELECT '[1,2,3]'::vector")
```

Tanpa test ini, klaim "Cloud SQL mendukung pgvector" tidak terbukti.

### 4. Catat ke docs

Update `docs/03-ARCHITECTURE-SPEC.md` §12.3 O1: dari *"Harus ada sebelum API start"*
menjadi sudah dipasang oleh (terraform `data.tf` atau manual di Cloud SQL Studio).
Tambah work log di `docs/work/2026-12-02-pgvector-cloudsql.md` dengan nama test eksak
(AGENTS.md §7.3: setiap fitur yang disentuh disebut nama test-nya + dampak bila rusak).

## Tidak boleh

- Menjalankan `CREATE EXTENSION` langsung di produksi tanpa test di atas.
- Mengombinasikan dengan `CREATE EXTENSION postgis` — tidak ada fitur GIS di repo ini.
- Menurunkan `RAG_VECTOR_DIM` dari 1024 tanpa migrasi `store.py:574-604`
  (migrasi dimensi 1536→1024 + rebuild HNSW sudah ada, tapi tetap perlu test).

---

## Langkah 2 — Koneksi ke Cloud SQL dan verifikasi (prosedural, sebelum apply)

Instance `mealqc-pg` punya `ipv4_enabled = false` + `ssl_mode = ENCRYPTED_ONLY`
(`data.tf:23-27`) → **laptop tidak bisa konek langsung ke private IP**.
Koneksinya satu dari tiga jalan ini (atur sesuai mesin deploy):

**Opsi A — gcloud sql connect (paling bersih, pakai proxy):**
```bash
gcloud sql connect mealqc-pg --user=mealqc --database=mealqc \
  --project=altuhrak-meal-qc-sing-dec-26
```
Lalu di psql:
```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','pgcrypto');
SELECT '[1,2,3]'::vector;
-- harus mengeluarkan: vector | pgcrypto / [1,2,3]
```

**Opsi B — cloud-sql-proxy:**
```bash
cloud-sql-proxy altuhrak-meal-qc-sing-dec-26:asia-southeast2:mealqc-pg --port 5432
psql "postgresql://mealqc:<PASSWORD_DARI_SECRET>@127.0.0.1:5432/mealqc?sslmode=require" \
  -c "CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pgcrypto;"
```

**Opsi C — Cloud SQL Studio (tanpa konektor):** buka
`https://console.cloud.google.com/sql/instances/mealqc-pg/query-editor`
--> tab SQL --> tempel dua `CREATE EXTENSION` itu. Hanya butuh hak `CREATE EXTENSION`
di database `mealqc` — user `mealqc` (yang dibuat `google_sql_user.app`) punya hak itu.

**Kapan ini harus jalan:** setelah `terraform apply` membuat instance
(`data.tf: google_sql_database_instance.pg`) dan **sebelum** Cloud Run service pertama
(`cloudrun.tf: google_cloud_run_v2_service.api`) diluncurkan. Kalau urutan terbalik,
service akan crash `UndefinedObject` pada startup karena `truststore` belum punya
`vector`.

**Verifikasi wajib (setelah salah satu opsi):**
```sql
SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','pgcrypto');
-- => vector 0.6.0 / pgcrypto 1.3
SELECT '[1,2,3]'::vector;
-- => [1,2,3]  (kalau ini error, extension belum aktif)
```
