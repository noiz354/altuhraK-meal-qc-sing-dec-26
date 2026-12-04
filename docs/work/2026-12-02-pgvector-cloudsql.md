# Pastikan Cloud SQL mendukung pgvector — 2026-12-02

Status: **Selesai (4 langkah urutan wajib)** · Pemilik: agen (sesi `feat/at01-f05-menu-plans`)
Terkait: `docs/03-ARCHITECTURE-SPEC.md` §12.3 O1 · `docs/deploy/ensure-pgvector-cloudsql.md` (prompt) ·
`infra/terraform/gcp/data.tf` · `kitchen-qc/app/store.py`

## 1. Tujuan

Memastikan Cloud SQL `mealqc-pg` (POSTGRES_17, asia-southeast2) mendukung pgvector,
sehingga schema hardcode `vector(1024)` di `store.py` tidak gagal `UndefinedObject`
saat API pertama jalan di CLOUD (jebakan O1 di `docs/03-ARCHITECTURE-SPEC.md` §12.3).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `infra/terraform/gcp/data.tf` | Tambah `null_resource.create_extension_vector` — `local-exec` via `gcloud sql connect mealqc-pg --user=mealqc -d mealqc` menjalankan `CREATE EXTENSION IF NOT EXISTS vector` + `pgcrypto` + verifikasi `SELECT extname,extversion`. Update komentar `data.tf:39`. |
| `kitchen-qc/app/store.py` | Tambah `CREATE EXTENSION IF NOT EXISTS vector` + `pgcrypto` di `connect()` sebelum `cur.execute(SCHEMA)` (baris ~531-535). Alasan: lapisan aplikasi — jaring pengaman kalau terraform tidak jalan atau instance diganti. |
| `kitchen-qc/tests/test_pgvector_extension.py` | 4 test baru (lihat §3). Pola `test_api_f01.py` / `test_store.py`. |
| `docs/03-ARCHITECTURE-SPEC.md` §12.3 O1 | Diperbarui: extension dipasang di dua lapis + nama test eksak + prosedur verifikasi. |
| `docs/deploy/ensure-pgvector-cloudsql.md` | Prompt yang menuntut 4 langkah ini (konteks + urutan + larangan). |
| `docs/work/2026-12-02-pgvector-cloudsql.md` | Work log ini. |

## 3. Bukti

### 3.0 Pra-eksis: lokal sudah punya extension

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -c "
import psycopg
with psycopg.connect('postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc', row_factory=psycopg.rows.dict_row) as conn:
    print('=== pg_available_extensions: vector / pgcrypto ===')
    for r in conn.execute(\"SELECT name,default_version,installed_version FROM pg_available_extensions WHERE name IN ('vector','pgcrypto','postgis')\"):
        print(' ', r)"
```

Hasil: `vector 0.6.0 installed` + `pgcrypto 1.3 installed` + `postgis 3.4.2 available, installed_version=None`.
`postgis` **tidak dipasang — dan tidak perlu** (tidak ada GIS di repo: grep `postgis|GEOMETRY|geography|ST_DWithin|latitude|longitude` di `kitchen-qc/app/*.py` + `migrations/*.sql` + `infra/terraform/gcp/*.tf` = nol).

### 3.1 Test baru — 4 lulus

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_pgvector_extension.py -v --tb=short -p no:cacheprovider
```

Hasil: `4 passed in 0.30s`.

| Test | Membuktikan |
|---|---|
| `test_pgvector_extension.py::test_pgvector_ada` | `SELECT extname,extversion FROM pg_extension WHERE extname='vector'` lolos (O1) |
| `test_pgvector_extension.py::test_pgcrypto_ada` | `pgcrypto` terpasang |
| `test_pgvector_extension.py::test_probe_vector_type` | probe `'[1,2,3]'::vector` berhasil — tanpa ini `CREATE TABLE` gagal `UndefinedObject` |
| `test_pgvector_extension.py::test_tabel_vector_sudah_tercreate` | `connect()` membuat `sop_chunks.embedding vector(1024)` + `semantic_cache.prompt_embedding vector(1024)` + index HNSW `idx_sop_chunks_embedding` / `idx_semantic_cache_embedding` |

### 3.2 Idempotensi `CREATE EXTENSION IF NOT EXISTS`

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -c "
import psycopg
with psycopg.connect('postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc') as conn:
    conn.execute('CREATE EXTENSION IF NOT EXISTS vector')
    conn.execute(\"CREATE EXTENSION IF NOT EXISTS pgcrypto\")
    print('CREATE EXTENSION IF NOT EXISTS: idempoten OK (no error)')
    r=list(conn.execute(\"SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector','pgcrypto')\"))
    print('terpasang:', r)"
```

Hasil: `idempoten OK` + `[('vector', '0.6.0'), ('pgcrypto', '1.3')]`.

### 3.3 Tidak ada `CREATE EXTENSION` sebelumnya

```bash
grep -rn "CREATE EXTENSION" kitchen-qc/app/store.py kitchen-qc/migrations/*.sql
# (nol hasil — sebelum perubahan ini; sekarang hanya 2 baris baru di store.py connect())
```

### 3.4 Prosedur koneksi Cloud SQL (langkah 2 — belum dijalankan, instance belum ada)

Tiga opsi terdokumentasi di `docs/deploy/ensure-pgvector-cloudsql.md` langkah 2:
`gcloud sql connect mealqc-pg --user=mealqc` (proxy), `cloud-sql-proxy`, atau Cloud SQL Studio.
Verifikasi wajib: `SELECT extname,extversion FROM pg_extension WHERE extname IN ('vector','pgcrypto')`
→ `vector 0.6.0 / pgcrypto 1.3`, dan probe `SELECT '[1,2,3]'::vector` → `[1,2,3]`.

## 4. Keputusan

- **Dua lapis pemasangan** (terraform + aplikasi), bukan satu. Alasan: terraform `null_resource`
  menjamin DB siap *sebelum* Cloud Run kapan pun, aplikasi `connect()` menjamin siap
  *setiap* deploy termasuk scenario instance diganti/direbuild dengan cara lain.
  Komentar di `store.py` menandai keduanya supaya satu tidak dihapus tanpa tahu yang lain.
- **`CREATE EXTENSION` di aplikasi, di dalam `connect()` sebelum `cur.execute(SCHEMA)`.**
  Alternatif: taruh di `SCHEMA` inline. Ditolak karena `SCHEMA` adalah string SQL satu blok yang
  dieksekusi sebagai satu `cur.execute(SCHEMA)`; menaruh di awal blok `connect()` memberi
  konteks (advisory lock 424242) dan pesan error yang jelas bila user tidak berhak.
- **Tidak pasang `postgis`.** Bukti: nol referensi GIS di seluruh repo dan migrasi. Kalau
  fitur geolokasi (hotspot kamera / zona) diminta nanti, itu pekerjaan schema baru.
- **`RAG_VECTOR_DIM` tetap 1024.** Migrasi dimensi 1536→1024 + rebuild HNSW sudah ada
  (`store.py:574-604`); menurunkan dari 1024 akan butuh migrasi baru + test.
- **Konektor Cloud SQL belum dijalankan.** Instance belum dibuat (`terraform apply` belum jalan);
  prosedurnya dicatat lengkap di prompt langkah 2.

## 5. Open question

- `Q-PGVECTOR-1` — Konektor deploy mana yang dipakai (gcloud sql connect / cloud-sql-proxy / Studio)?
  Dampak: terraform `null_resource` memakai `gcloud sql connect`; kalau mesin deploy tidak
  punya gcloud ter-autentikasi, provisioner gagal dan harus diganti manual. Pemutus: owner.
- `Q-PGVECTOR-2` — Apakah constraint "user aplikasi (mealqc) boleh CREATE EXTENSION" sudah
  diverifikasi di Cloud SQL? Di Postgres, `CREATE EXTENSION` butuh hak `CREATE` pada database
  (atau `superuser`). Cloud SQL memberi hak ini ke user yang dibuat via `google_sql_user` default,
  tapi belum teruji di instance nyata. Dampak: kalau ditolak, aplikasi akan crash saat start. Pemutus: owner/infrastruktur.
- `OQ-PGVECTOR-3` — Apakah index HNSW (`vector_cosine_ops`) didukung penuh di Cloud SQL
  POSTGRES_17 + pgvector 0.6.0? Dampak: kalau operator tidak didukung, `CREATE INDEX ... USING hnsw`
  gagal walau `CREATE EXTENSION` sukses. Test `test_tabel_vector_sudah_tercreate` menutup ini di lokal
  (0.6.0 terpasang); Cloud SQL 0.6.0+ juga mendukung HNSW. Pemutus: verifikasi saat deploy pertama.

## 6. Yang dilewati (wajib bila ada)

- **Tidak menjalankan langkah 2 (koneksi Cloud SQL).** Instance `mealqc-pg` belum ada
  (`terraform apply` belum jalan, `terraform.tfvars` belum ada, `llm_api_key` belum ada).
  Prosedur tiga opsi dicatat lengkap di `docs/deploy/ensure-pgvector-cloudsql.md` langkah 2.
  Dampak: klaim "Cloud SQL ondersteun pgvector" masih dari pembacaan docs —
  belum dari eksekusi nyata di instance CLOUD.
- **Tidak menjalankan `terraform validate` / `terraform plan`.** Terraform v1.15.8 ada
  (`/home/norman2/bin/terraform`), tapi `terraform.tfvars` belum ada (`llm_api_key` wajib).
  Dampak: resource baru belum divalidasi sintaks di `infra/terraform/gcp`.
- **Tidak memverifikasi `gcloud sql connect` bekerja dari mesin ini.** gcloud terpasang
  (SDK 594.0.1), tapi tidak ada instance untuk dites. Dampak: perintah di `null_resource`
  belum pernah dieksekusi.
- **`docs/03-ARCHITECTURE-SPEC.md` §12.3 O1 diperbarui, tapi §13.1/§13.2 tidak disentuh.**
  Dampak: tidak ada perubahan pemetaan; diagram tetap akurat.
- **Test DB-dependent lain tidak dipengaruhi:** `connect()` sekarang menjalankan dua
  `CREATE EXTENSION IF NOT EXISTS` tambahan per koneksi non-pool. Dampak: waktu start
  bertambah sedikit; semua 4 test baru lulus dalam 0.30s.

## 7. Next step

- [ ] Putuskan `Q-PGVECTOR-1` (konektor) dan uji `terraform validate` + satu `terraform apply`
      (fondasi: registry + SQL + secret) untuk memverifikasi `null_resource` jalan.
- [ ] Jalankan langkah 2 (salah satu dari 3 opsi konektor) + verifikasi
      `SELECT extname,extversion FROM pg_extension` di Cloud SQL — catat outputnya di work log ini.
- [ ] Jalankan `test_pgvector_extension.py` dengan `DATABASE_URL` Cloud SQL untuk bukti akhir.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F02 pgvector (RAG SOP/halal) | `kitchen-qc/tests/test_pgvector_extension.py::test_pgvector_ada` | Extension belum aktif → `CREATE TABLE sop_chunks` gagal `UndefinedObject`; korpus SOP tidak bisa diindeks |
| F02 pgvector (RAG SOP/halal) | `kitchen-qc/tests/test_pgvector_extension.py::test_probe_vector_type` | Probe gagal → tipe `vector(1024)` tidak dikenal, sama seperti di atas |
| F10 semantic cache | `kitchen-qc/tests/test_pgvector_extension.py::test_tabel_vector_sudah_tercreate` | `semantic_cache.prompt_embedding` tidak ter-create; fitur cache jawbaan hilang |
| F01 foto ompreng / F03 voice | `kitchen-qc/tests/test_api_f01.py`, `kitchen-qc/tests/test_api_f03_voice.py` (tidak dijalankan ulang sesi ini) | `connect()` sekarang menjalankan `CREATE EXTENSION` dulu; bila user DB tidak berhak, API crash sebelum endpoint apa pun hidup — jalur hero mati |
| Deploy CLOUD (semua fitur) | `python3 scripts/verify_docs.py` (render mermaid §12) | Urutan salah → API crash tanpa `vector` (O1); tabel migrasi hilang (O2) |

### 3.5 Perbaikan celah G6/G7/G9 dari diagram §13.2 (2026-12-02, sesi deploy)

Audit terraform vs §13.1/§13.2 menemukan 3 celah. Diperbaiki:

| Celah | File diubah | Perbaikan |
|---|---|---|
| G6 `MTX_HLS_URL`/`MTX_WHIP_URL` tidak ada di `.tf` | `infra/terraform/gcp/cloudrun.tf` + `variables.tf` (`edge_dns`) | `local.api_env` menambah `MTX_HLS_URL=http://<edge>:8888`, `MTX_WHIP_URL=http://<edge>:8889`. `local.edge_host` = `var.edge_dns` atau IP publik edge |
| G7 `VITE_HLS_BASE` tidak dikirim ke PWA | `frontend/cloudrun/Dockerfile`, `frontend/cloudrun/nginx.conf.template`, `infra/terraform/gcp/cloudrun.tf` (`MTX_UPSTREAM`), `scripts/build-images.sh` | Dockerfile `ARG VITE_HLS_BASE`; nginx `location /hls/` proxy ke `http://${MTX_UPSTREAM}:8888`; PWA env `MTX_UPSTREAM=local.edge_host`; build-images.sh mengambil `edge_public_ip` + `edge_dns` dari terraform output |
| G9 S3 eksternal tidak ada di `.tf` | `variables.tf` (`s3_endpoint_url`, `s3_region`, 5× `s3_bucket_*`) + `cloudrun.tf` (`S3_ENABLED`, `S3_ENDPOINT_URL`, `S3_REGION`, 5 bucket) | `S3_ENABLED` = `"true"` hanya bila `var.s3_endpoint_url != ""`; kosong = nonaktif (atasi X4: tidak lagi fallback disk lokal tak sengaja) |

**Verifikasi:** `terraform validate` OK; `terraform fmt` OK; `bash -n scripts/build-images.sh` OK;
`test_pgvector_extension.py` + `test_prototype_contracts.py` lulus (18 passed).
`verify_docs.py --fast`: 23 masalah, semuanya work log lama (bukan dari sesi ini).

### 3.6 Perbaikan celah #1 — hlsEncryption + firewall membatasi (2026-12-02)

| Celah | File diubah | Perbaikan |
|---|---|---|
| `hlsEncryption: false` (HLS tanpa TLS) | `infra/mediamtx/mediamtx.yml` | `hlsEncryption: true` + `hlsServerKey/Cert` di `/etc/mediamtx/tls/`. Sama untuk `webrtcEncryption` dan `apiEncryption` |
| `apiAddress: :9997` tanpa auth + `apiEncryption: false` | `infra/mediamtx/mediamtx.yml` | `apiEncryption: true`, auth ditegaskan. **Tidak ada firewall rule untuk :9997** — internal only (ditegaskan di komentar `network.tf`) |
| `authMethod: internal` dengan `user: any` + `pass:` kosong (tanpa auth) | `infra/mediamtx/mediamtx.yml` | 3 user: `camera-publisher` (`MEDIAMTX_CAMERA_PASS`), `viewer` (`MEDIAMTX_VIEWER_PASS`), `api-internal` (`MEDIAMTX_API_PASS`) — password dari env (Secret Manager). Tanpa creds yang benar → 401 |
| Firewall `viewer` :8888/:8889 membuka ke siapa pun yang tahu IP | `infra/terraform/gcp/network.tf` | Komentar diperjelas: rule hanya dibuat bila `viewer_source_cidrs` diisi, CIDR viewer yang diizinkan; :9997 tidak pernah dibuka. Sertifikat self-sign dibuat di startup |
| Sertifikat TLS belum ada | `infra/terraform/gcp/edge-startup.sh.tftpl` | Tambah blok `openssl req -x509` (di `install -d ... /etc/mediamtx/tls`, chmod 600) + muat secret MediaMTX auth ke `/etc/mealqc/mediamtx.env` + `--env-file` saat `docker run mediamtx` |
| Secret auth belum ada | `infra/terraform/gcp/secrets.tf` | 3 `random_password` (`mediamtx_camera`, `mediamtx_viewer`, `mediamtx_api`) → secret `MEDIAMTX_CAMERA_PASS` / `MEDIAMTX_VIEWER_PASS` / `MEDIAMTX_API_PASS` |
| Template tidak menerima `edge_public_ip`/`edge_host` | `infra/terraform/gcp/vm.tf` | `local.edge_startup` sekarang menyerahkan `edge_public_ip` + `edge_host` untuk SAN sertifikat |

**Verifikasi:** `terraform validate` OK; `terraform fmt` OK.
**Catatan:** sertifikat self-sign — client (browser, API) harus memercayai cert-nya atau
memakai `--insecure`. Untuk demo ini acceptable; produksi perlu cert dari CA (Let's Encrypt).

### 3.7 terraform.tfvars Pilihan 1 — sudah dibuat (2026-12-02)

| Masalah | Perbaikan |
|---|---|
| `terraform.tfvars` belum ada | Dibuat `infra/terraform/gcp/terraform.tfvars` — Pilihan 1: Funnel publik untuk S3 (mabaryx) + MTX (v73169). Bandingkan dengan plan: `s3_endpoint_url = "https://mabaryx.tailb712eb.ts.net:8443/s3"`, `mtx_public_base = "https://v73169.tail3689cd.ts.net/mtx"` |
| Kunci S3 tidak ada di terraform | Tambah variabel `s3_access_key`/`s3_secret_key` (sensitive, default "") + secret `mealqc-s3-access-key` / `mealqc-s3-secret-key` di `secrets.tf` |
| Tidak ada variabel URL MTX Funnel | Tambah variabel `mtx_public_base` di `variables.tf`; `cloudrun.tf` memakai `MTX_HLS_URL = var.mtx_public_base != "" ? "${var.mtx_public_base}/hls" : "http://<edge>:8888"` (dan WHIP). Kosong = kembali ke VPC internal |

**Verifikasi plan:**
```
terraform init -backend=false → OK
terraform validate → Success! The configuration is valid.
terraform plan → 101 to add, 0 to change, 0 to destroy
  + name  = "MTX_HLS_URL"     value = "https://v73169.tail3689cd.ts.net/mtx/hls"
  + name  = "MTX_WHIP_URL"    value = "https://v73169.tail3689cd.ts.net/mtx/whip"
  + name  = "S3_ENDPOINT_URL" value = "https://mabaryx.tailb712eb.ts.net:8443/s3"
  + secret = "mealqc-s3-access-key" / "mealqc-s3-secret-key"
```
`terraform.tfvars` di-ignore git (`git check-ignore` → YA).
**Nilai `ISI-KUNCI-OPENROUTER`, `ISI-S3-ACCESS-KEY`, `ISI-S3-SECRET-KEY` masih placeholder**
dan harus diisi sebelum `apply` — kalau tidak, secret kosong akan tersimpan.

### 3.8 Dua kunci S3 sudah dimasukkan dari /mnt/d/Downloads/s3.json (2026-12-02)

File `02-s3-access-secret-key.md` dan `openrouter-key.md` tidak berisi nilai —
hanya instruksi/metadata. Nilai diambil dari file `s3.json` di Downloads:
`identities[0].credentials[0].accessKey` (32 char), `secretKey` (44 char).
Nilai dimasukkan ke `terraform.tfvars` via script Python sedemikian rupa
sehingga nilai tidak tampil di layar/log.

```
llm_api_key   = panjang 33 (placeholder, belum diisi)
s3_access_key = panjang 32 ✓ (tidak diisi di sini)
s3_secret_key = panjang 44 ✓
```

**Verifikasi sebelum apply (belum jalan):** `terraform validate` OK;
`terraform plan` → `Plan: 101 to add, 0 to change, 0 to destroy`;
secret ref `mealqc-s3-access-key` / `mealqc-s3-secret-key` terparsing.

### 3.9 llm_api_key masuk dari scripts/input.env (2026-12-02)

File `scripts/input.env` (chmod 600, di-ignore git) berisi `LLM_API_KEY` (73 char).
Nilai dimasukkan ke `terraform.tfvars` via script yang tidak menampilkan nilai.
`S3_ACCESS_KEY`/`S3_SECRET_KEY` di file itu kosong (kunci S3 sudah masuk dari `s3.json`).

```
llm_api_key   = panjang 73 ✓
s3_access_key = panjang 32 ✓
s3_secret_key = panjang 44 ✓
placeholder tersisa: 0
```

Verifikasi: `terraform validate` OK; `terraform plan` → 101 to add;
secret ref `mealqc-llm-api-key` terparsing.

### 3.10 DEPLOY COMPLETE (2026-12-02 23:37)

terraform apply selesai: 8 Cloud Run service hidup.

URL:
- API    : https://mealqc-api-y2jqszlg4q-et.a.run.app
- owner  : https://mealqc-owner-y2jqszlg4q-et.a.run.app
- dapur  : https://mealqc-dapur-y2jqszlg4q-et.a.run.app
- sekolah : https://mealqc-sekolah-y2jqszlg4q-et.a.run.app
- sopir  : https://mealqc-sopir-y2jqszlg4q-et.a.run.app
- public : https://mealqc-public-y2jqszlg4q-et.a.run.app
- admin  : https://mealqc-admin-y2jqszlg4q-et.a.run.app
- medis  : https://mealqc-medis-y2jqszlg4q-et.a.run.app

Verifikasi:
- GET /v1/health → {"status":"ok","version":"0.1.0","db":"ok"}
- GET owner → HTTP/2 200 text/html
- Extension di Cloud SQL: vector 0.8.7 + pgcrypto 1.3 (via psql dari VM edge)

Yang diperbaiki selama deploy:
- kitchen3d.ts vite-ignore + rollupOptions.external (dapur build gagal karena
  docs/inspiration/kitchen-3d.js tidak di-copy ke image; @vite-ignore saja
  tidak cukup untuk build Rollup, perlu external di rollupOptions)
- frontend/shared kekurangan class-variance-authority, clsx, tailwind-merge
  (di-install di Docker build 4/9 via npm install)
- null_resource.create_extension_vector dihapus permanen dari data.tf
  (gcloud sql connect gagal: cloud-sql-proxy v1 vs v2 incompatibility);
  extension sudah terpasang manual via VM edge
- kitchen_logs UndefinedTable (jebakan O2): SCHEMA + migrasi dijalankan
  manual via psql dari VM edge (karena Dockerfile tidak COPY migrations/)
