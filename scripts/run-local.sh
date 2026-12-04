#!/usr/bin/env bash
# Jalankan backend + 7 frontend secara sequential dari satu terminal.
# Port HANYA dari .env root (satu-satunya tempat; jangan hardcode di sini).
#
# Pakai:
#   ./scripts/run-local.sh
#   # Ctrl-C menghentikan semua (backend + 7 frontend).
#
# Urutan: backend dulu (tunggu /v1/health), baru frontend satu per satu
# (tunggu port LISTEN sebelum lanjut ke role berikut). Semua proses jalan
# sebagai background job dari script ini; log ke /tmp/mealqc-dev/.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -f "$ROOT/.env" ]]; then
  echo "ERROR: $ROOT/.env tidak ada (salin dari .env.example dulu)" >&2
  exit 1
fi

# --- 1. Muat HANYA port dari .env (tanpa `source`, karena .env punya
# baris multiline VAPID + nilai ber-spasi TTS_MODEL yang bukan bash valid) ---
# Env yang sudah di-export menang atas .env (untuk run paralel/uji port bebas).
get_port() { # $1=NAMA $2=default -> angka port
  local v="${!1:-}"
  if [[ -z "$v" ]]; then
    v=$(grep -E "^$1=" "$ROOT/.env" | tail -n 1 | cut -d= -f2- | tr -d ' "\r' | tr -d "'" | grep -Eo '^[0-9]+' || true)
  else
    v=$(echo "$v" | grep -Eo '^[0-9]+' || true)
  fi
  echo "${v:-$2}"
}
API_PORT=$(get_port API_PORT 8000)
FE_OWNER_PORT=$(get_port FE_OWNER_PORT 5173)
FE_DAPUR_PORT=$(get_port FE_DAPUR_PORT 5174)
FE_SEKOLAH_PORT=$(get_port FE_SEKOLAH_PORT 5175)
FE_PUBLIC_PORT=$(get_port FE_PUBLIC_PORT 5176)
FE_SOPIR_PORT=$(get_port FE_SOPIR_PORT 5177)
FE_ADMIN_PORT=$(get_port FE_ADMIN_PORT 5178)
FE_MEDIS_PORT=$(get_port FE_MEDIS_PORT 5179)
DB_PORT=$(get_port DB_PORT 5433)
VALKEY_PORT=$(get_port VALKEY_PORT 6379)

ROLES=(owner dapur sekolah public sopir admin medis)
FE_PORTS=("$FE_OWNER_PORT" "$FE_DAPUR_PORT" "$FE_SEKOLAH_PORT" "$FE_PUBLIC_PORT" "$FE_SOPIR_PORT" "$FE_ADMIN_PORT" "$FE_MEDIS_PORT")

# --- 2. Validasi port unik (backend + 7 frontend) ---
ALL_PORTS=("$API_PORT" "${FE_PORTS[@]}")
DUPES=$(printf '%s\n' "${ALL_PORTS[@]}" | sort | uniq -d || true)
if [[ -n "$DUPES" ]]; then
  echo "ERROR: port duplikat di .env: $DUPES" >&2
  exit 1
fi

# --- 3. Cek prasyarat ---
command -v curl >/dev/null || { echo "ERROR: butuh curl" >&2; exit 1; }
command -v npm >/dev/null || { echo "ERROR: butuh npm/node" >&2; exit 1; }
[[ -x "$ROOT/.venv/bin/python" ]] || { echo "ERROR: .venv/bin/python tidak ada" >&2; exit 1; }
for r in "${ROLES[@]}"; do
  [[ -d "$ROOT/frontend/$r/node_modules" ]] || { echo "ERROR: frontend/$r/node_modules hilang — jalankan: cd frontend/$r && npm install" >&2; exit 1; }
done

port_busy() { (echo > "/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1; }
for p in "${ALL_PORTS[@]}"; do
  if port_busy "$p"; then echo "ERROR: port $p sudah dipakai — matikan proses lama atau ubah di .env" >&2; exit 1; fi
done
# DB/Valkey: hanya peringatan (host service, bukan dimulai script ini).
port_busy "$DB_PORT" || echo "WARN: DB :$DB_PORT tidak listen — backend mungkin gagal start"
port_busy "$VALKEY_PORT" || echo "WARN: Valkey :$VALKEY_PORT tidak listen — cache/rate-limit fallback memori"

LOGDIR="/tmp/mealqc-dev"
mkdir -p "$LOGDIR"
PIDS=()
cleanup() { echo; echo "stop: menghentikan ${#PIDS[@]} proses..."; kill "${PIDS[@]}" 2>/dev/null || true; }
trap cleanup INT TERM EXIT

# Backend baca config dari env; samakan dengan .env tanpa `source` penuh.
export ENV=LOCAL
export DB_PORT VALKEY_PORT
# DATABASE_URL di .env kosong = biar config.py bangun default dari DB_PORT.
DB_URL_LINE=$(grep -E '^DATABASE_URL=' "$ROOT/.env" | tail -n 1 | cut -d= -f2- | tr -d ' "\r' | tr -d "'" || true)
if [[ -n "$DB_URL_LINE" ]]; then export DATABASE_URL="$DB_URL_LINE"; fi

# --- 4. Backend (sequential #1) ---
echo "== [1/8] backend :$API_PORT =="
# cwd HARUS kitchen-qc (modul `app.*` ada di sana; lihat AGENTS.md §2).
(cd "$ROOT/kitchen-qc" && ENV=LOCAL "$ROOT/.venv/bin/python" -m uvicorn app.api:create_app --factory \
  --host 127.0.0.1 --port "$API_PORT" >"$LOGDIR/backend.log" 2>&1) &
PIDS+=($!)
echo "  log: $LOGDIR/backend.log (pid $!)"
for _ in $(seq 1 30); do
  if curl -sf "http://127.0.0.1:$API_PORT/v1/health" >/dev/null 2>&1; then break; fi
  sleep 1
  if ! kill -0 "${PIDS[0]}" 2>/dev/null; then echo "ERROR: backend mati saat start — lihat $LOGDIR/backend.log" >&2; tail -n 20 "$LOGDIR/backend.log" >&2; exit 1; fi
done
curl -sf "http://127.0.0.1:$API_PORT/v1/health" >/dev/null || { echo "ERROR: backend tidak sehat setelah 30 dtk — lihat $LOGDIR/backend.log" >&2; exit 1; }
echo "  OK: /v1/health"

# --- 5. Frontend 7 role (sequential #2..#8) ---
# Semua vite.config.js baca process.env.VITE_API_TARGET (fallback localhost:8000
# = API_PORT default .env). Script menimpa via env agar proxy /v1 ikut API_PORT.
export VITE_API_TARGET="http://127.0.0.1:$API_PORT"
i=2
for idx in "${!ROLES[@]}"; do
  r="${ROLES[$idx]}"; p="${FE_PORTS[$idx]}"
  echo "== [$i/8] frontend-$r :$p (VITE_API_TARGET=$VITE_API_TARGET) =="
  (cd "$ROOT/frontend/$r" && npm run dev -- --host 127.0.0.1 --port "$p" >"$LOGDIR/fe-$r.log" 2>&1) &
  PIDS+=($!)
  echo "  log: $LOGDIR/fe-$r.log (pid $!)"
  ok=0
  for _ in $(seq 1 15); do port_busy "$p" && { ok=1; break; }; sleep 1; done
  [[ "$ok" == 1 ]] || { echo "ERROR: frontend-$r tidak listen di :$p — lihat $LOGDIR/fe-$r.log" >&2; exit 1; }
  echo "  OK: http://localhost:$p"
  i=$((i+1))
done

echo
echo "JALAN: backend :$API_PORT + 7 frontend (:$FE_OWNER_PORT :$FE_DAPUR_PORT :$FE_SEKOLAH_PORT :$FE_PUBLIC_PORT :$FE_SOPIR_PORT :$FE_ADMIN_PORT :$FE_MEDIS_PORT)."
echo "API  : http://localhost:$API_PORT/v1/health"
for idx in "${!ROLES[@]}"; do echo "  ${ROLES[$idx]}: http://localhost:${FE_PORTS[$idx]}"; done
echo "Log  : $LOGDIR/*.log — Ctrl-C untuk stop semua."
trap - EXIT
trap cleanup INT TERM
wait
