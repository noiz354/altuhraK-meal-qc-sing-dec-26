#!/usr/bin/env python3
"""Validator golden set AT-06 (AC-1).

Exit 0 hanya bila setiap nota:
- punya expected rows,
- verifikator >= 2 entri,
- sum(rows) == total_tercetak (kecuali `selisih_sengaja:true` atau bukan_nota).
Bila ada yang tidak memenuhi, exit != 0 dan nota gagal disebut.
"""
import argparse
import json
import sys
from pathlib import Path


def validate(gdir: Path) -> list[str]:
    errors = []
    files = sorted(gdir.glob("*.json"))
    for f in files:
        data = json.loads(f.read_text(encoding="utf-8"))
        nid = data.get("id") or f.stem
        if data.get("bukan_nota"):
            continue
        if not data.get("expected_rows"):
            errors.append(f"{nid}: expected_rows kosong")
        ver = data.get("verifikator") or []
        if len(ver) < 2:
            errors.append(f"{nid}: verifikator < 2 ({len(ver)})")
        total = data.get("total_tercetak")
        if total is None and not data.get("selisih_sengaja"):
            errors.append(f"{nid}: total_tercetak null")
            continue
        s = sum(int(r.get("total") or 0) for r in data.get("expected_rows", []))
        if not data.get("selisih_sengaja") and s != int(total):
            errors.append(f"{nid}: sum(rows)={s} != total_tercetak={total}")
    return errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="kitchen-qc/tests/fixtures/invoice_golden")
    args = ap.parse_args()
    errs = validate(Path(args.dir))
    if errs:
        for e in errs:
            print(f"FAIL: {e}", file=sys.stderr)
        sys.exit(1)
    print(f"OK: {args.dir} valid")
    sys.exit(0)


if __name__ == "__main__":
    main()
