# Migrasi terpisah — selain SCHEMA inline di store.py

Status: **Keputusan arsitektur** · Tanggal 2026-12-01 · Terkait: `kitchen-qc/app/store.py`,
AGENTS.md §8A

## Konteks

Skema database Meal QC saat ini ditulis inline sebagai satu string besar
`SCHEMA` di `kitchen-qc/app/store.py` dan dieksekusi idempoten (`CREATE TABLE IF NOT EXISTS`
+ `CREATE INDEX IF NOT EXISTS`) saat setiap koneksi dibuka (`store.connect()`).
Perintah user 2026-12-01: buat migrasi terpisah — schema tidak ditulis inline di `store.py`
lagi, melainkan file migrasi terpisah (mis. `kitchen-qc/migrations/NNNN-*.sql`) dengan
mekanisme apply yang idempoten.

## Keputusan

1. **Migrasi terpisah, mekanisme `store.connect()` tetap sama.**
   - File migrasi: `kitchen-qc/migrations/<NNNN>-<slug>.sql` (urutan angka).
   - Loader: `store.connect()` memindai `kitchen-qc/migrations/*.sql` berurutan dan mengeksekusi
     file yang **belum tercatat** di tabel `schema_migrations (version, applied_at)`.
   - File baru dibuat untuk setiap perubahan skema; migrasi lama tidak diedit.
   - `SCHEMA` inline tetap untuk bootstrap pertama (belum ada migrasi yang tercatat):
     file `0001-bootstrap-notifications.sql` mengekstrak blok `notifications`/`push_subscriptions`
     yang sebelumnya hanya di `SCHEMA` string.

2. **Mekanisme apply: idempoten.**
   - Setiap migrasi wajib `IF NOT EXISTS`; `schema_migrations` mencatat versi yang sudah
     `applied_at`. Re-run aman (tidak ada partial DDL).
   - `lock_timeout` 3 dtk + advisory lock yang sama dipakai untuk migrasi (advisory lock 424242).

3. **Yang tidak berubah.**
   - Tidak ada Alembic (dep Python baru tidak ditambahkan) — loader ditulis di `store.py`
     dengan stdlib + `pathlib`.
   - P1/P2/P3 tidak tersentuh.

## Implementasi

- `kitchen-qc/app/store.py`: loader `_run_migrations(cur)` dipanggil dari `connect()`;
  tabel `schema_migrations`; path diatur via `MIGRATIONS_DIR` env (default
  `kitchen-qc/migrations`).
- `kitchen-qc/migrations/0001-bootstrap-notifications.sql`: tabel `notifications` +
  `push_subscriptions` + index (dipindah dari blok `SCHEMA` yang tadinya tanpa riwayat migrasi).

## Konsekuensi

- Skema baru tidak perlu menyentuh `store.py` SCHEMA: cukup tambah 1 file SQL.
- Dokumen migrasi: `docs/03-ARCHITECTURE-SPEC.md` §persistensi dicatat.
- Test migrasi: `test_notif.py` tetap lulus dengan migrasi 0001 (verifikasi end-to-end lewat
  `SELECT` pada tabel yang sama).

## Alternatif yang ditolak

- **Alembic**: dep Python baru, model tersirat (migration chain) yang tidak dibutuhkan tim 1 slot.
- **File SQL ad-hoc tanpa riwayat apply**: tidak ada idempotensi — re-run bisa gagal di DDL parsial.
- **Tetap inline di `store.py`**: tidak memenuhi perintah user 2026-12-01.
