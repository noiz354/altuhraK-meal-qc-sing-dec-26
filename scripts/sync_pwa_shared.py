"""Sinkronkan modul bersama PWA dari satu sumber (frontend/sopir/src) ke owner, dapur, sekolah.

Tiap PWA di-build dari foldernya sendiri (frontend/Dockerfile.frontend menyalin satu folder),
jadi modul bersama tidak bisa di-import lintas folder; isinya disalin dan dijaga identik.

    python scripts/sync_pwa_shared.py          # salin
    python scripts/sync_pwa_shared.py --check  # exit 1 bila ada salinan yang berbeda
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "frontend" / "sopir" / "src"
TARGETS = ["owner", "dapur", "sekolah"]
SHARED = ["i18n.js", "shell.js"]
ALL_APPS = ["admin", "dapur", "medis", "owner", "public", "sekolah", "sopir"]
TOKEN_SOURCE = ROOT / "frontend" / "design-tokens.css"


def main() -> int:
    check = "--check" in sys.argv
    stale = []
    for name in SHARED:
        src = (SOURCE / name).read_bytes()
        for app in TARGETS:
            dst = ROOT / "frontend" / app / "src" / name
            if dst.exists() and dst.read_bytes() == src:
                continue
            stale.append(f"frontend/{app}/src/{name}")
            if not check:
                dst.write_bytes(src)
    # Token DESIGN.md: sumber di frontend/design-tokens.css, salin ke 7 PWA
    token_src = TOKEN_SOURCE.read_bytes()
    for app in ALL_APPS:
        dst = ROOT / "frontend" / app / "src" / "design-tokens.css"
        if dst.exists() and dst.read_bytes() == token_src:
            continue
        stale.append(f"frontend/{app}/src/design-tokens.css")
        if not check:
            dst.write_bytes(token_src)
    if check and stale:
        print("BEDA dari frontend/sopir/src:", ", ".join(stale))
        return 1
    print(("disalin: " + ", ".join(stale)) if stale and not check else "sinkron")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
