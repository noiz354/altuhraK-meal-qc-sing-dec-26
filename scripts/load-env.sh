#!/usr/bin/env bash
# Muat .env root ke environment (export) untuk backend lokal.
#
# Pakai:
#   source scripts/load-env.sh
#   # lalu jalankan backend seperti biasa (ENV=LOCAL DATABASE_URL ikut terisi)
#
# Kenapa bukan `source .env` langsung: .env berisi PEM multi-baris
# (VAPID_PRIVATE_KEY) dan nilai ber-spasi (TTS_MODEL), jadi bukan bash valid.
# config.py tidak memuat .env sendiri (tanpa dotenv); skrip ini yang menjembatani.
#
# Env yang sudah ter-export MENANG: nilai .env hanya dipakai bila variabelnya
# belum ada, supaya uji paralel / CI tidak tertimpa.
_MEALQC_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
_MEALQC_ENV_FILE="${MEALQC_ENV_FILE:-$_MEALQC_ROOT/.env}"
_MEALQC_PY="${MEALQC_PYTHON:-$_MEALQC_ROOT/.venv/bin/python}"
[[ -x "$_MEALQC_PY" ]] || _MEALQC_PY=python3

# Secret yang tidak boleh ada di repo (OPENROUTER_KEY dll) dibaca dari sini bila
# ada. Nilainya menang atas .env karena sudah ter-export lebih dulu.
_MEALQC_SECRETS="${MEALQC_SECRETS:-$HOME/.config/meal-qc/secrets.env}"
if [[ -f "$_MEALQC_SECRETS" ]]; then
  set -a; . "$_MEALQC_SECRETS"; set +a
fi

if [[ ! -f "$_MEALQC_ENV_FILE" ]]; then
  echo "load-env: $_MEALQC_ENV_FILE tidak ada (salin dari .env.example)" >&2
  return 1 2>/dev/null || exit 1
fi

# Parsing: kumpulkan pasangan KEY=value (dukung kutip, PEM multi-baris, nilai
# ber-spasi, komentar, dan kunci duplikat -> nilai terakhir menang).
eval "$("$_MEALQC_PY" - "$_MEALQC_ENV_FILE" <<'PY'
import os, shlex, sys

path = sys.argv[1]
pairs, order = {}, []
key, buf, quote = None, [], None

for raw in open(path, encoding="utf-8"):
    line = raw.rstrip("\n")
    if key is None:
        s = line.strip()
        if not s or s.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        k = k.strip()
        if not k or not (k[0].isalpha() or k[0] == "_") or not k.replace("_", "").isalnum():
            continue
        key, buf, quote = k, [v], None
    else:
        buf.append(line)

    joined = "\n".join(buf)
    if quote is None:
        head = joined.lstrip()
        if head[:1] in ('"', "'"):
            quote = head[0]
        else:
            pairs[key] = joined.strip()
            key, buf = None, []
            continue
    if joined.count(quote) >= 2:
        v = joined.strip()
        if v[:1] == quote and v[-1:] == quote:
            v = v[1:-1]
        pairs[key] = v
        key, buf, quote = None, [], None

if key is not None:                      # nilai tak tertutup: ambil apa adanya
    pairs[key] = "\n".join(buf).strip()

for k, v in pairs.items():
    if k in os.environ:                  # env yang sudah ada menang
        continue
    if not v.strip():                    # nilai kosong = "pakai default config.py"
        continue                         # (kalau diexport kosong, QC_API_KEY="" mematikan auth)
    print(f"export {k}={shlex.quote(v)}")
PY
)"

unset _MEALQC_ROOT _MEALQC_ENV_FILE _MEALQC_PY
