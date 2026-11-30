#!/usr/bin/env bash
set -euo pipefail
DB=${DATABASE_URL:-postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mbghub_ref}
SCRIPTS=adopt/mbg-sppg-reference-pack/repos/mbghub/scripts
STUB=adopt/mbg-sppg-reference-pack/migrate/auth_stub.sql
echo "== DB target: $DB"
psql "$DB" -v ON_ERROR_STOP=1 -f "$STUB"
for f in "$SCRIPTS"/0*.sql; do
  echo "--- $f"
  psql "$DB" -v ON_ERROR_STOP=1 -f "$f"
done
echo "== selesai. Tabel:"
psql "$DB" -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public';"
