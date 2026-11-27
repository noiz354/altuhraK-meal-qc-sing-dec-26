#!/usr/bin/env bash
# Pasang hook git untuk Meal QC.
#
#   bash scripts/install_hooks.sh          # pasang
#   bash scripts/install_hooks.sh --check  # hanya laporkan status
#
# Hook bersifat WARNING SAJA (exit 0). Lihat scripts/hooks/pre-commit.
set -euo pipefail
cd "$(dirname "$0")/.."

check_only=0
[ "${1:-}" = "--check" ] && check_only=1

if [ ! -d .git ]; then
  echo "Bukan git repo. Jalankan dulu:"
  echo "  git init"
  echo "  bash scripts/install_hooks.sh"
  echo
  echo "Hook sudah tersedia di scripts/hooks/pre-commit — tidak hilang."
  exit 0
fi

# core.hooksPath lebih tahan terhadap `git clone` (hook ikut repo).
current=$(git config --get core.hooksPath 2>/dev/null || true)

if [ "$check_only" = "1" ]; then
  echo "core.hooksPath: ${current:-<default .git/hooks>}"
  [ -x scripts/hooks/pre-commit ] && echo "pre-commit: ada, executable" || echo "pre-commit: TIDAK executable"
  [ -f .git/hooks/pre-commit ] && echo ".git/hooks/pre-commit: terpasang" || echo ".git/hooks/pre-commit: belum ada"
  exit 0
fi

chmod +x scripts/hooks/pre-commit
git config core.hooksPath scripts/hooks
echo "core.hooksPath -> scripts/hooks"
echo
echo "Terpasang. Hook berjalan sebagai peringatan saja (selalu exit 0)."
echo "Lewati:  git commit --no-verify"
echo "Lepas:   git config --unset core.hooksPath"
