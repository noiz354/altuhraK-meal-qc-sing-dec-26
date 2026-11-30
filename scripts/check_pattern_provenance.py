#!/usr/bin/env python3
"""Guard asal-usul pola reference pack MBG (AT-11 Slice 1, AC-1..AC-5).

Register: docs/provenance/pattern-register.json (default; env
PATTERN_REGISTER_PATH). Exit 0=lulus, 1=pelanggaran, 2=tidak dapat
diperiksa (BUKAN "aman"). Hanya mendeteksi header lisensi terlarang dan
salinan blok verbatim; parafrase tidak terdeteksi dan legal review
tetap milik owner.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGISTER_DEFAULT = ROOT / "docs/provenance/pattern-register.json"
SRC_ROOTS = ("kitchen-qc", "frontend")
EXTS = {".py", ".ts", ".tsx", ".js"}
EXCLUDE_DIRS = {"node_modules", ".venv", "adopt", "__pycache__", "tests"}
EXCLUDE_FILES = {"package-lock.json", "pnpm-lock.yaml", "bun.lock"}
FORBIDDEN = [
    ("GNU LESSER GENERAL PUBLIC LICENSE", re.compile(r"GNU LESSER GENERAL PUBLIC LICENSE")),
    ("GNU AFFERO", re.compile(r"GNU AFFERO")),
    ("GNU GENERAL PUBLIC LICENSE", re.compile(r"GNU GENERAL PUBLIC LICENSE")),
    ("SPDX-License-Identifier: LGPL/AGPL/GPL", re.compile(r"SPDX-License-Identifier:\s*(L|A)?GPL")),
]
PERMISSIVE = {"MIT", "ISC", "BSD", "Apache", "Apache-2.0"}
REQUIRED_FIELDS = ("pola", "repo_sumber", "lisensi", "lisensi_status",
                   "tipe", "berkas_meixa", "tanggal_cek")
COPY_MIN_LINES = 8


def norm_lines(text: str) -> list[str]:
    out = []
    for ln in text.splitlines():
        n = "".join(ln.split())
        if n and not n.startswith(("//", "#", "/*", "*")):
            out.append(n)
    return out


def iter_src_files(root: Path):
    for top in SRC_ROOTS:
        base = root / top
        if not base.exists():
            continue
        for p in sorted(base.rglob("*")):
            if not (p.is_file() and p.suffix in EXTS):
                continue
            if p.name in EXCLUDE_FILES:
                continue
            if EXCLUDE_DIRS.intersection(p.relative_to(root).parts):
                continue
            yield p


def scan_headers(paths) -> list[str]:
    bad = []
    for p in paths:
        try:
            lines = p.read_text(encoding="utf-8", errors="ignore").splitlines()
        except OSError:
            continue
        for i, ln in enumerate(lines, 1):
            for label, rx in FORBIDDEN:
                if rx.search(ln):
                    bad.append(f"{p}:{i} header terlarang ({label})")
                    break
    return bad


def _blocks(seq, n):
    return {"\n".join(seq[i:i + n]) for i in range(len(seq) - n + 1)}


def scan_copies(ref_files, src_files) -> list[str]:
    ref_blocks: set[str] = set()
    for p in ref_files:
        try:
            ref_blocks |= _blocks(norm_lines(p.read_text(encoding="utf-8", errors="ignore")), COPY_MIN_LINES)
        except OSError:
            continue
    bad = []
    for p in src_files:
        try:
            lines = norm_lines(p.read_text(encoding="utf-8", errors="ignore"))
        except OSError:
            continue
        if _blocks(lines, COPY_MIN_LINES) & ref_blocks:
            bad.append(f"{p} salinan verbatim >= {COPY_MIN_LINES} baris")
    return bad


def load_register(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def check_register(data, root: Path):
    errs = []
    entries = data if isinstance(data, list) else data.get("pola", [])
    for e in entries:
        name = e.get("pola", "?")
        for f in REQUIRED_FIELDS:
            if f not in e:
                errs.append(f"{name}: field wajib kurang: {f}")
        for bf in e.get("berkas_meixa", []) or []:
            if not (root / bf).exists():
                errs.append(f"{name}: berkas_meixa hilang: {bf}")
        lic = str(e.get("lisensi", ""))
        status = e.get("lisensi_status")
        tipe = e.get("tipe")
        if status != "terverifikasi" or "LGPL" in lic.upper() or "AGPL" in lic.upper():
            if tipe != "pola_saja":
                errs.append(f"{name}: lisensi tidak terverifikasi/LGPL/AGPL hanya boleh pola_saja")
        if tipe == "salinan_dengan_atribusi":
            if lic not in PERMISSIVE or not e.get("disetujui_owner") or not (root / "NOTICE").exists():
                errs.append(f"{name}: salinan butuh lisensi permisif + NOTICE + disetujui_owner")
    return errs


def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    root = ROOT
    ref_root = Path(os.environ.get("REFERENCE_PACK_PATH",
                                   str(ROOT / "adopt/mbg-sppg-reference-pack/repos")))
    reg_path = Path(os.environ.get("PATTERN_REGISTER_PATH", str(REGISTER_DEFAULT)))
    if "--register" in argv:
        reg_path = Path(argv[argv.index("--register") + 1])
    if "--root" in argv:
        root = Path(argv[argv.index("--root") + 1])
    if "--ref" in argv:
        ref_root = Path(argv[argv.index("--ref") + 1])
    print("Batasan: parafrase tidak terdeteksi; guard bukan pengganti legal review.")

    problems = []
    try:
        data = load_register(reg_path)
        problems += check_register(data, root)
    except (OSError, json.JSONDecodeError) as e:
        print(f"register tidak dapat dibaca: {reg_path}: {e}")
        return 2

    src_files = list(iter_src_files(root))
    if not src_files:
        print("tidak ada berkas sumber dipindai (0) -> tidak dapat diperiksa")
        return 2
    problems += scan_headers(src_files)

    ref_files = []
    if ref_root.exists():
        import os as _os
        for base, dirs, files in _os.walk(ref_root, followlinks=True):
            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
            for f in files:
                p = Path(base) / f
                if p.suffix in EXTS:
                    ref_files.append(p)
        ref_files.sort()
    if not ref_files:
        print(f"referensi tidak tersedia di {ref_root} -> tidak dapat diperiksa")
        return 2
    problems += scan_copies(ref_files, src_files)

    if problems:
        for p in problems:
            print(f"VIOLATION: {p}")
        return 1
    print(f"OK: {len(src_files)} berkas sumber, {len(ref_files)} berkas referensi dipindai.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
