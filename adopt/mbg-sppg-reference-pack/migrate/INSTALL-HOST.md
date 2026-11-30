# Perintah install di host (untuk Anda jalankan)

Saya tidak bisa install paket sistem tanpa sudo. Jalankan ini di terminal Anda:

```bash
sudo apt update && sudo apt install -y postgresql-16-postgis-3
sudo systemctl restart postgresql
# verifikasi:
psql -h 127.0.0.1 -p 5433 -U mealqc -d mbghub_ref -c "CREATE EXTENSION IF NOT EXISTS postgis; SELECT PostGIS_Version();"
```

Setelah itu saya lanjutkan migrasi full 26 script + PostgREST. `pg_trgm` sudah terpasang.
Alternative tanpa apt: Pakai image PG `postgis/postgis:16-3.4` via Docker (port 55433).

## Tambahan: naikkan max_connections (flaky test massal di Meal QC)

`max_connections=100` habis karena `create_app()` membuka koneksi per test.
Setelah reinstall PostGIS, restart PG ini:

```bash
sudo tee /etc/postgresql/16/main/conf.d/mealqc-maxconn.conf <<'EOF'
max_connections = 300
EOF
sudo systemctl restart postgresql
psql -h 127.0.0.1 -p 5433 -U mealqc -d mealqc -c "SHOW max_connections;"
```

Tanpa ini, full suite flaky `too many clients` / `tuple concurrently updated`.
