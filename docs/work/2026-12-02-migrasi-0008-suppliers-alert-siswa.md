# 2026-12-02 — Migrasi 0008: master `suppliers` + `siswa_alerts.siswa_id` (OQ-11, OQ-12)

Lanjutan `docs/work/2026-12-02-audit-api-endpoints-fr6.md` §5 (OQ-11, OQ-12). Skill dipakai: `design-postgres-tables` + `postgres-database-migration`. Verifikasi hanya curl ke `:8017` + `psql` (pytest tidak dijalankan — dilarang user).

## 1. Tujuan

Memberi entitas master pemasok supaya "pemasok tidak ada" bisa dibedakan dari "belum punya eval" (OQ-11), dan memberi alert kemampuan menyasar satu siswa tanpa memutus broadcast sekolah (OQ-12) — lewat migrasi `kitchen-qc/migrations/`, bukan skema inline.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/migrations/0008-suppliers-and-alert-siswa.sql` | **Baru.** Tabel `suppliers` (PK `supplier_id TEXT`, `nama`, `sppg_id` FK→`sppg` ON DELETE SET NULL, `kontak`, `aktif`, `created_at`), 2 indeks, backfill dari `supplier_evals`, FK `supplier_evals.supplier_id` **NOT VALID**; kolom `siswa_alerts.siswa_id` (nullable, metadata-only) + indeks `(siswa_id, issued_at)` + FK `siswa(siswa_ref)` **NOT VALID**. Rollback ditulis sebagai komentar di file (bukan `*-rollback.sql`, karena `_run_migrations` mengeksekusi semua `*.sql`). |
| `kitchen-qc/app/store.py` | `get_supplier()`, `ensure_supplier()` (auto-register idempoten); `create_alert(..., siswa_id=None)`; `list_alerts(..., siswa_id=...)` → alert siswa **+** broadcast sekolah (`siswa_id IS NULL`); **fix** `_run_migrations`: fallback folder `migrations/` di sebelah `app/` karena default relatif CWD tidak ketemu saat server dijalankan dari `kitchen-qc/` (AGENTS.md §2) — sebelumnya migrasi dilewati **diam-diam**. |
| `kitchen-qc/app/api.py` | `SiswaAlertCreate.siswa_id` (opsional); `POST /v1/siswa/alerts/broadcast` meneruskan + validasi siswa (404 `siswa_not_found`); `GET /v1/siswa/alerts` memfilter per siswa; `POST /v1/suppliers/{id}/evals` auto-register pemasok; `GET /v1/suppliers/{id}/evals` → 404 `supplier_not_found` bila belum terdaftar. |
| `docs/specs/F19-evaluasi-supplier.md` | §5: kontrak 404 `supplier_not_found`, auto-register, 422 `invalid_id`; header menyebut tabel master + migrasi 0008. |
| `docs/specs/F46-pendaftaran-siswa.md` | §4: kolom `siswa_alerts.siswa_id` + semantik NULL; §5: 2 endpoint alert + 404 `siswa_not_found`. |

Route tetap **162** (`grep -c '^    @app\.'`) — tidak ada endpoint baru.

### Desain tabel (ringkas, sesuai `design-postgres-tables`)

- **3NF:** identitas pemasok disimpan sekali di `suppliers`; `supplier_evals` dan `routes.suppliers[]` hanya mereferensikan `supplier_id`. Tidak ada kolom duplikat.
- **Tipe:** `TEXT` untuk id/nama/kontak (bukan `varchar(n)`); `TIMESTAMPTZ` untuk waktu; `BOOLEAN NOT NULL DEFAULT TRUE` untuk `aktif`.
- **PK:** `supplier_id TEXT` natural key — sudah dipakai `supplier_evals.supplier_id` dan JSON rute, jadi tidak perlu surrogate id baru.
- **Indeks:** `idx_suppliers_sppg` (FK tidak auto-index), `idx_suppliers_nama_lower` (picker `LOWER(nama)`), `idx_siswa_alerts_siswa (siswa_id, issued_at)` (filter + urut).
- **FK:** `ON DELETE SET NULL` untuk `sppg_id` dan `siswa_id` (jangan hapus riwayat alert/eval saat induk hilang), `ON DELETE RESTRICT` untuk `supplier_evals.supplier_id`.
- **Tanpa partisi/JSONB baru:** volume dev kecil; JSONB hanya tetap di `routes.suppliers` (sudah ada).

### Keamanan operasi (sesuai `postgres-database-migration`)

| Operasi | Lock | Kenapa aman |
|---|---|---|
| `CREATE TABLE suppliers` | baru, tidak menyentuh tabel lain | tabel baru |
| `CREATE INDEX` (bukan CONCURRENTLY) | `ShareLock` di tabel **baru/kecil** | `suppliers` kosong saat dibuat; `siswa_alerts` kecil (dev) |
| `ADD COLUMN siswa_id` (nullable, tanpa default) | `AccessExclusiveLock` singkat | metadata-only, **tanpa rewrite** |
| `ADD CONSTRAINT ... NOT VALID` | `ShareRowExclusiveLock` singkat | tidak memindai baris lama |
| Backfill `INSERT ... SELECT DISTINCT` | `INSERT` biasa | idempoten `ON CONFLICT DO NOTHING`, volume kecil |

Catatan produksi: pada tabel besar, `CREATE INDEX` sebaiknya `CONCURRENTLY` dan `VALIDATE CONSTRAINT` dijalankan terpisah. Di sini tidak dilakukan karena `suppliers` masih kosong dan `siswa_alerts` kecil — dicatat sebagai shortcut.

## 3. Bukti — perintah + hasil eksak

### 3.1 Migrasi jalan & tercatat

```
$ PGPASSWORD=… psql -h 127.0.0.1 -p 5433 -U mealqc -d mealqc -tAc "SELECT version FROM schema_migrations WHERE version LIKE '0008%'"
0008-suppliers-and-alert-siswa

$ … "SELECT count(*) FROM suppliers"                    → 1   (hasil backfill dari supplier_evals)
$ … kolom siswa_alerts.siswa_id                          → siswa_id:text:YES
$ … "SELECT conname||' validated='||convalidated FROM pg_constraint WHERE conname IN (...)"
fk_supplier_evals_supplier validated=false
fk_siswa_alerts_siswa validated=false
$ … "SELECT indexname FROM pg_indexes WHERE tablename IN ('suppliers','siswa_alerts')"
idx_siswa_alerts_batch, idx_siswa_alerts_school, idx_siswa_alerts_siswa,
idx_suppliers_nama_lower, idx_suppliers_sppg, siswa_alerts_pkey, suppliers_pkey
```

**Bug yang ditemukan saat verifikasi:** migrasi 0008 awalnya tidak jalan sama sekali. `_run_migrations` memakai default `kitchen-qc/migrations` relatif CWD, sedangkan server dev dijalankan dari `kitchen-qc/` (AGENTS.md §2) → folder tidak ketemu → `return` tanpa pesan. 0001–0007 hanya tercatat karena pernah dijalankan dari root repo. Fix: fallback `Path(__file__).resolve().parents[1] / "migrations"`. Bukti sesudah fix: baris di atas.

### 3.2 Idempotensi SQL (dijalankan 2× langsung via psql)

```
$ psql -v ON_ERROR_STOP=1 -f kitchen-qc/migrations/0008-suppliers-and-alert-siswa.sql   # run1 OK
$ psql -v ON_ERROR_STOP=1 -f kitchen-qc/migrations/0008-suppliers-and-alert-siswa.sql   # run2 OK
NOTICE: relation "suppliers" already exists, skipping
NOTICE: column "siswa_id" of relation "siswa_alerts" already exists, skipping
(tidak ada ERROR; kedua run exit 0)
```

### 3.3 OQ-11 — suppliers master

| Perintah | Sebelum | Sesudah |
|---|---|---|
| `GET /v1/suppliers/zz_nope_1/evals` | **200** `{"items":[],"observasi":{"status":"insufficient_data",…}}` | **404** `{"detail":"supplier_not_found"}` |
| `POST /v1/suppliers/zz_nope_1/evals {"supplier_id":"zz_nope_1","hasil":"bersih"}` | **200** + baris eval | **201** + baris eval + baris `suppliers` |
| `GET /v1/suppliers/zz_nope_1/evals` (sesudah daftar) | **200** `items:[]` | **200** `{"items":[{"id":"6150851b…","supplier_id":"zz_nope_1","hasil":"bersih",…}]}` |
| `GET /v1/suppliers/zz_nope_5/evals` (belum pernah daftar) | 200 | **404** `supplier_not_found` |
| `GET /v1/suppliers/!!bad/evals` | 422 `invalid_id` | **422** `invalid_id` (tidak regresi) |
| `POST /v1/suppliers/zz_nope_2/evals {"supplier_id":"lain",…}` | 422 `supplier_mismatch` | **422** `supplier_mismatch` |
| `POST /v1/suppliers/zz_nope_3/evals` → `GET` | — | **201** → **200** |
| `POST /v1/suppliers/zz_nope_4/evals` | — | **201** |

Isi tabel sesudah verifikasi (`SELECT supplier_id, nama, sppg_id FROM suppliers`):

```
zz_nope_1 | zz_nope_1 | sppg=-
zz_nope_3 | zz_nope_3 | sppg=-
zz_nope_4 | zz_nope_4 | sppg=-
zz_unknown_id | zz_unknown_id | sppg=-     <- backfill dari eval lama (data audit FR-6)
```

### 3.4 OQ-12 — alert per siswa

Fixture dibuat lewat API di perintah yang sama: `SPPG-1E5DBF`, `SCH-987C61`, batch `7c50b729…`, siswa `OQ12A` + `OQ12C`.

| Perintah | Hasil |
|---|---|
| `POST /v1/siswa/alerts/broadcast {"batch_id":"…","school_id":"…","pesan":"khusus A","siswa_id":"OQ12A"}` | **200** `{"alert_id":"86b4fb2d…"}` |
| `POST … {"pesan":"untuk sekolah"}` (tanpa `siswa_id`) | **200** `{"alert_id":"e7fa5fb8…"}` |
| `POST … {"siswa_id":"zz_palsu_1"}` | **404** `{"detail":"siswa_not_found"}` |
| `POST … {"siswa_id":"!!bad"}` | **422** `{"detail":"invalid_id"}` |
| `GET /v1/siswa/alerts?siswa_id=OQ12A&school_id=SCH-987C61` | **200**, 2 alert: `"khusus A"` (`siswa_id:OQ12A`) + `"untuk sekolah"` (`siswa_id:null`) |
| `GET /v1/siswa/alerts?siswa_id=OQ12C&school_id=SCH-987C61` | **200**, 1 alert: `"untuk sekolah"` saja |

Isi tabel (`SELECT coalesce(siswa_id,'(sekolah)'), pesan FROM siswa_alerts ORDER BY issued_at DESC`):

```
(sekolah) | untuk sekolah
OQ12A     | khusus A
```

Artinya: siswa A melihat alert khusus dirinya **dan** broadcast sekolah; siswa C hanya broadcast. Sebelum migrasi, `siswa_id` tidak tersimpan sama sekali (kolom tidak ada) dan parameternya diabaikan.

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-13 | `suppliers` memakai `supplier_id TEXT` sebagai PK natural, bukan surrogate id | `supplier_id` sudah menjadi kunci de-facto di `supplier_evals` dan `routes.suppliers[]`; surrogate id akan menambah join tanpa manfaat |
| D-14 | **Auto-register** pemasok di `POST .../evals`, bukan endpoint pendaftaran baru | Menutup OQ-11 tanpa mematikan alur "eval pertama untuk nama baru" (kekhawatiran di work log FR-6 D-10) dan tanpa endpoint baru (route tetap 162) |
| D-15 | `GET .../evals` untuk pemasok tak terdaftar → **404**, bukan 200 kosong | Itu inti OQ-11: membedakan "salah ketik nama" dari "belum ada eval" |
| D-16 | `siswa_alerts.siswa_id` **nullable**, NULL = broadcast sekolah | Satu tabel melayani dua semantik tanpa migrasi data lama; alert lama otomatis tetap sah sebagai broadcast |
| D-17 | `GET /v1/siswa/alerts?siswa_id=` mengembalikan alert siswa **+ broadcast**, bukan hanya milik siswa | Anak tetap harus melihat peringatan sekolah; kalau hanya `siswa_id=X`, broadcast "jangan makan" hilang dari layar siswa |
| D-18 | FK `NOT VALID` (tidak `VALIDATE`) | Baris lama sudah dijamin backfill; menghindari pemindaian tabel saat migrasi. Shortcut: `VALIDATE CONSTRAINT` belum dijalankan — lihat §6.3 |
| D-19 | Rollback ditulis sebagai komentar di file migrasi, bukan file `*-rollback.sql` | `_run_migrations` mengeksekusi **semua** `*.sql` di folder; file rollback akan ikut jalan dan menghapus tabel |

## 5. Open question

| ID | Pertanyaan | Dampak bila salah |
|---|---|---|
| OQ-15 | `suppliers.sppg_id` nullable: pemasok lintas-SPPG vs milik satu dapur. Perlu penugasan wajib per SPPG? | Kalau pemasok seharusnya selalu milik satu SPPG, kolom ini membiarkan data tanpa pemilik |
| OQ-16 | `suppliers.nama` hasil backfill = `supplier_id` (mis. `zz_unknown_id`). Perlu UI penyuntingan nama pemasok? | Nama pemasok tampil sebagai id mentah di daftar |
| OQ-17 | `routes.suppliers[].supplier_id` (JSONB) belum punya FK ke `suppliers`; validasi hanya di API. Perlu tabel junction `route_suppliers`? | Rute bisa menyimpan id pemasok yang tidak ada di master |
| OQ-18 | `supplier_evals` lama untuk `zz_unknown_id` ikut ter-backfill menjadi pemasok sah. Bersihkan? | Data uji audit tampil sebagai pemasok nyata |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan user). Test `test_api_f14_f15_f19_f21.py::test_f19_*` dan `test_siswa_register.py` belum dibuktikan masih lulus setelah `GET evals` jadi 404 — **risiko utama PR ini**. Bila test lama mengharapkan 200 `items:[]` untuk supplier tanpa eval, test itu perlu disesuaikan.
2. **`VALIDATE CONSTRAINT` belum dijalankan** (FK `NOT VALID`). Baru berlaku penuh untuk baris baru; baris lama tidak dipindai.
3. **`CREATE INDEX` bukan `CONCURRENTLY`** — aman untuk tabel kosong/kecil di dev, bukan pola produksi.
4. **`docs/api/openapi.yaml` belum diperbarui** (404 `supplier_not_found`, `siswa_id` di 2 endpoint alert).
5. **Tidak ada endpoint pendaftaran/daftar pemasok** (`POST/GET /v1/suppliers`) — sengaja (D-14). Daftar pemasok belum bisa dilihat frontend.
6. **Frontend tidak diubah** — `SupplierDashboard.tsx` tetap mengirim nama bebas; sekarang nama itu otomatis terdaftar.
7. **Data dev bertambah**: `SPPG-1E5DBF`, `SCH-987C61`, batch `7c50b729…`, siswa `OQ12A`/`OQ12C`, 2 alert, 4 baris `suppliers` (`zz_nope_1/3/4`, `zz_unknown_id`), 4 baris `supplier_evals`. Tidak dihapus.
8. **`scripts/verify_docs.py` hanya mode `--fast`** (mode penuh = pytest). Hasil: `FAIL: 27 masalah`; **0** menyebut file tugas ini (`grep -c "migrasi-0008\|F19-evaluasi\|F46-pendaftaran"` → `0`). Ke-27 masalah ada di 11 work log sesi lain (`2026-12-01-ticket-*`, `-audit-ui-ux-owner`, `-cctv-discover-join`, `-dapur-live-preview`, `-mediamtx-v73169-setup`, `-owner-hifi-master`, `-sekolah-ui-modern`, `-stream-nyata-whip`, `-triage-500-rag-hidup`). Render diagram: `blok: 119, gagal: 15, svg: 165`; diagram file ini berhasil (`docs/diagrams/2026-12-02-migrasi-0008-suppliers-alert-siswa-01-flowchart.svg`); 15 kegagalan tetap milik `2026-12-01-ticket-*.md`; SVG lama yang ikut ditulis ulang sudah dikembalikan (`git checkout --`).

## 7. Next step

1. Jalankan pytest; perbaiki test F19 yang mungkin masih mengharapkan 200 untuk supplier tak terdaftar.
2. `VALIDATE CONSTRAINT` untuk kedua FK setelah data stabil.
3. Jawab OQ-17 (junction `route_suppliers`) bila rute perlu integritas referensial penuh.
4. Perbarui `docs/api/openapi.yaml` untuk migrasi 0008 + FR-1…FR-6.

## 8. Dampak per fitur

| Fitur | Objek yang berubah | Bukti | Dampak bila rusak |
|---|---|---|---|
| F19 evaluasi pemasok | `suppliers` + `GET/POST /v1/suppliers/{id}/evals` | §3.3 | Daftar eval pemasok baru tetap jalan; pemasok tak dikenal balas 404 alih-alih daftar kosong menyesatkan |
| F46 alert siswa | `siswa_alerts.siswa_id`, `GET /v1/siswa/alerts`, `POST .../broadcast` | §3.4 | Alert khusus siswa hilang atau justru menimpa broadcast sekolah; anak bisa tidak melihat peringatan "jangan makan" |
| F14/F15 rute & jadwal | `routes.suppliers[].supplier_id` (tanpa FK) | OQ-17 | Rute bisa menyimpan id pemasok hantu (belum ditegakkan) |
| Bootstrap/migrasi semua fitur | `_run_migrations` fallback path | §3.1 | **Sebelum fix:** migrasi baru tidak pernah jalan saat server dijalankan dari `kitchen-qc/` — tabel baru tidak ada dan API 500. Fix ini yang membuat 0008 benar-benar diterapkan |
| Deploy cloud | `schema_migrations` + file 0008 | §3.1, §3.2 | Bila migrasi gagal, `connect()` rollback dan API 503; file idempoten jadi aman di-retry |

## Diagram alur migrasi + pemakaian

```mermaid
flowchart TD
  A["connect()"] --> B["SCHEMA inline (CREATE IF NOT EXISTS)"]
  B --> C{"_run_migrations: folder migrations ketemu?"}
  C -->|"CWD=kitchen-qc"| D["fallback app/../migrations"]
  C -->|"CWD=root"| E["kitchen-qc/migrations"]
  D --> F["0008 belum di schema_migrations?"]
  E --> F
  F -->|ya| G["CREATE suppliers + backfill<br/>ADD COLUMN siswa_alerts.siswa_id<br/>FK NOT VALID"]
  F -->|tidak| H["lewati (idempoten)"]
  G --> I["POST /v1/suppliers/{id}/evals -> ensure_supplier"]
  G --> J["GET /v1/suppliers/{id}/evals -> 404 supplier_not_found"]
  G --> K["GET /v1/siswa/alerts?siswa_id= -> alert siswa + broadcast"]
```
