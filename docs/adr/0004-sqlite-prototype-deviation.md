# ADR-0004 — SQLite untuk prototipe (deviasi sementara dari P2)

Status: **Accepted sementara** · Tanggal 2026-11-27 · Pemilik: Tech lead

## Konteks

Konstitusi P2 (sebelum amandemen 2026-11-27) menetapkan pendekatan lama Managed PostgreSQL + pgvector; kini penyedia terkelola belum ditetapkan. Kode prototipe
memakai SQLite (`app/store.py`) agar bisa dijalankan tanpa kredensial database dan test cepat.
Database belum dipakai multi-user; belum ada vektor.

## Keputusan

SQLite dipertahankan **hanya** untuk prototipe/demo/test. Ini deviasi sadar, bukan perubahan P2.
Postgres + Object Storage tetap target sebelum pilot.

## Syarat keluar (exit criteria)

Salah satu terpenuhi:

1. lebih dari satu SPPG/batch dipakai bersamaan;
2. butuh pgvector untuk RAG (F02);
3. butuh retensi/backup/Object Storage;
4. ada pengguna eksternal (dinas/sekolah) yang mengakses data.

## Konsekuensi

- Skema ditulis agar portabel (`qc_records`, `audit_logs`); tidak ada fitur SQLite-specific
  selain trigger immutability (bisa direplikasi di Postgres).
- `DATABASE_URL` sudah ada di config tetapi belum dipakai adaptor.
- Traceability mencatat A3; migrasi + test integrasi wajib saat keluar.
- Jangan mengklaim “Postgres” di demo selama masih SQLite.

## Alternatif yang ditolak

Langsung Postgres (menambah setup demo) · file JSON (tidak cukup untuk audit) · menunda audit chain.
