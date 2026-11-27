#!/usr/bin/env bash
# Render semua blok mermaid di docs/*.md (atau file yang diberikan) ke docs/diagrams/.
# Butuh: npm i -g @mermaid-js/mermaid-cli
set -euo pipefail
cd "$(dirname "$0")"
OUT=docs/diagrams
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"
fail=0 total=0
[ $# -gt 0 ] || set -- docs/*.md docs/specs/*.md docs/design-system/*.md docs/research/*.md docs/work/*.md
for f in "$@"; do
  p=$(basename "$f" .md | tr '[:upper:]' '[:lower:]')
  n=$(python3 - "$f" "$TMP" "$p" <<'PY'
import re, sys, pathlib
src, tmp, prefix = sys.argv[1:4]
blocks = re.findall(r'```mermaid\n(.*?)```', pathlib.Path(src).read_text(), re.S)
for i, b in enumerate(blocks, 1):
    kind = b.strip().split('\n')[0].split()[0]
    pathlib.Path(tmp, f"{prefix}-{i:02d}-{kind}.mmd").write_text(b)
print(len(blocks))
PY
)
  echo "$f: $n blok"
done
for mmd in "$TMP"/*.mmd; do
  name=$(basename "$mmd" .mmd)
  total=$((total+1))
  mmdc -p puppeteer.json -i "$mmd" -o "$OUT/$name.svg" -q || { echo "FAIL $name"; fail=$((fail+1)); }
done
echo "blok: $total, gagal: $fail, svg: $(find "$OUT" -name '*.svg' | wc -l)"
exit "$fail"