"""Validasi + daftarkan fixture HEIC tanpa menebak provenance.

Pemakaian:
    .venv/bin/python kitchen-qc/tools/ingest_fixture.py foto.heic \
        --dest kitchen-qc/tests/fixtures/heic --note "iPhone 12, kamera belakang"
"""
from __future__ import annotations

import argparse
import shutil
from pathlib import Path

import pillow_heif
from PIL import Image

pillow_heif.register_heif_opener()

HEADER = "| Berkas | Asal | Catatan |\n|---|---|---|\n"


def ingest(src: Path, dest_dir: Path, note: str = "tanpa catatan") -> Path:
    if src.suffix.lower() not in {".heic", ".heif"}:
        raise ValueError("bukan HEIC/HEIF")
    img = Image.open(src)
    img.load()
    info = img.info
    detail = (f"{img.size[0]}x{img.size[1]}; depth={bool(info.get('depth_images'))}; "
              f"aux={bool(info.get('aux'))}; thumb={bool(info.get('thumbnails'))}; {note}")
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / src.name
    shutil.copyfile(src, dest)
    readme = dest_dir / "README.md"
    if not readme.exists():
        readme.write_text("# Fixture HEIC\n\nHanya untuk test decoder; tanpa wajah/PII.\n\n" + HEADER)
    text = readme.read_text()
    if dest.name not in text:
        readme.write_text(text + f"| `{dest.name}` | {src.as_posix()} | {detail} |\n")
    return dest


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("src", type=Path)
    parser.add_argument("--dest", type=Path, required=True)
    parser.add_argument("--note", default="tanpa catatan")
    args = parser.parse_args()
    dest = ingest(args.src, args.dest, args.note)
    print(dest)


if __name__ == "__main__":
    main()
