#!/usr/bin/env python3
"""Verifikasi dokumentasi Meal QC (stdlib saja).

Cek: link lokal, metadata spec, work log, traceability F01..Fnn, sisa toggle flag,
ikon, alt gambar, sintaks JS, lalu pytest + render mermaid.
Exit 1 bila ada yang gagal.

Pakai:
  python3 scripts/verify_docs.py           # penuh (dokumen + pytest + mermaid)
  python3 scripts/verify_docs.py --fast    # lewati pytest/mermaid
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
FAIL = []


def fail(msg: str) -> None:
    FAIL.append(msg)


def rel(p: Path) -> str:
    return str(p.relative_to(ROOT))


def check_required() -> None:
    required = [
        "00-CONSTITUTION.md", "01-PRODUCT-SPEC.md", "02-DOMAIN-SPEC.md",
        "03-ARCHITECTURE-SPEC.md", "04-UX-SPEC.md", "05-TRACEABILITY.md",
        "06-SDD-PROCESS.md",
        "specs/_TEMPLATE.md", "work/_TEMPLATE.md",
    ]
    for name in required:
        if not (DOCS / name).exists():
            fail(f"dokumen wajib hilang: docs/{name}")


def links_in(path: Path) -> list[str]:
    text = path.read_text(errors="ignore")
    if path.suffix == ".html":
        return [m.group(1) for m in re.finditer(r'(?:href|src)="([^"]+)"', text)]
    return [m.group(1) for m in re.finditer(r"\[[^\]]*\]\(([^)]+)\)", text)]


def check_links() -> None:
    files = list(DOCS.rglob("*.md")) + list((DOCS / "inspiration").glob("*.html"))
    for f in files:
        if "docs/raw" in str(f):
            continue
        for raw in links_in(f):
            t = raw.split("#")[0].strip()
            if not t or t.startswith(("http", "mailto:", "tel:", "data:", "#")):
                continue
            if not (f.parent / t).exists():
                fail(f"link hilang: {rel(f)} -> {t}")


def check_specs() -> None:
    for f in sorted((DOCS / "specs").glob("F*.md")):
        text = f.read_text(errors="ignore")
        head = "\n".join(text.splitlines()[:8])
        if "**Feature ID**" not in head:
            fail(f"metadata spec tidak lengkap: {rel(f)}")
        # sub-dokumen (mis. F11-API-CONTRACT) memakai **Dokumen**, bukan status impl
        if "**Dokumen**" not in head and "**Impl" not in head:
            fail(f"status impl tidak ada: {rel(f)}")


def check_worklogs() -> None:
    sections = ["Tujuan", "Perubahan", "Bukti", "Keputusan", "Open question", "Dampak"]
    logs = [p for p in (DOCS / "work").glob("*.md") if p.name != "_TEMPLATE.md"]
    if not logs:
        fail("belum ada work log di docs/work/")
    for f in logs:
        text = f.read_text(errors="ignore")
        missing = [s for s in sections if not re.search(rf"^## \d+\. {s}", text, re.M)]
        if missing:
            fail(f"work log {rel(f)} kurang bagian: {', '.join(missing)}")
        if not re.search(r"^## \d+\. Next step", text, re.M):
            fail(f"work log {rel(f)} kurang heading Next step")
        if not re.search(r"^## \d+\. Yang dilewati", text, re.M):
            fail(f"work log {rel(f)} kurang §'Yang dilewati' (AGENTS.md §7: tiap 'dilewati' wajib baris di md)")
        if "OPEN-QUESTION" not in text and "Open question" not in text:
            fail(f"work log {rel(f)} tidak mencatat open question")


def traceability_text() -> str:
    return (DOCS / "05-TRACEABILITY.md").read_text(errors="ignore")


def check_traceability() -> None:
    # ID fitur: F + digit (F01..F45); sub-dok F11-* dan file lowercase f12..f45 dinormalisasi ke Fxx
    def fid_of(path: Path) -> str | None:
        m = __import__("re").match(r"[Ff](\d+)-", path.name)
        return f"F{m.group(1).zfill(2)}" if m else None
    allspec = list((DOCS / "specs").glob("F*.md")) + list((DOCS / "specs").glob("f*.md"))
    spec_ids = {f for f in (fid_of(p) for p in allspec) if f}
    text = traceability_text()
    start = text.find("## 2.")
    end = text.find("## 3.")
    matrix = text[start:end] if start >= 0 and end > start else text
    for fid in sorted(spec_ids):
        # kolom pertama = "| Fnn " (tepat, bukan prefix F1/F4); baris F40/F44 tidak dihitung untuk F11/F04
        rows = len(re.findall(rf"\| {fid}(?= )", matrix))
        rows = sum(1 for ln in matrix.splitlines() if ln.startswith(f"| {fid} "))
        if rows == 0:
            fail(f"{fid} tidak ada di matriks 05-TRACEABILITY §2")
        elif rows > 1:
            fail(f"{fid} muncul {rows}× di matriks 05 §2 (duplikat)")


def check_flags() -> None:
    # Feature flag & registry dihapus 2026-12-01 (keputusan owner) — demo selalu tampil.
    # Check dipertahankan hanya untuk memastikan tidak ada sisa toggle.
    html = (DOCS / "inspiration" / "index.html").read_text(errors="ignore")
    toggles = set(re.findall(r'data-flag-toggle="([^"]+)"', html))
    for k in sorted(toggles):
        fail(f"sisa toggle flag di prototipe (sudah dihapus 2026-12-01): {k}")


def check_icons_and_alt() -> None:
    html = (DOCS / "inspiration" / "index.html").read_text(errors="ignore")
    syms = set(re.findall(r'<symbol id="([\w-]+)"', html))
    uses = set(re.findall(r'<use href="#([\w-]+)"', html))
    for u in sorted(uses - syms):
        fail(f"ikon tidak punya symbol: #{u}")
    for m in re.finditer(r"<img(?![^>]*\balt=)[^>]*>", html):
        fail(f"gambar tanpa alt: {m.group(0)[:60]}")


def check_pytest() -> None:
    import os as _os
    py = ROOT / ".venv" / "bin" / "python"
    cmd = [str(py) if py.exists() else sys.executable, "-m", "pytest", "kitchen-qc/tests", "-q"]
    t0 = time.time()
    env = dict(_os.environ)
    # AGENTS.md §3 + docs/DATABASE-ACCESS.md §1: host native pakai 5433
    # (Postgres host 16, vector-ready sejak migrasi 2026-11-29). Port 5434 hanya
    # mapping Docker (container mealqc-postgres: 5432 di dalam); container itu tidak
    # selalu hidup. Tanpa ini config.py fail-closed dan verify selalu FAIL.
    env.setdefault("DATABASE_URL", "postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc")
    try:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=300, env=env)
    except subprocess.TimeoutExpired:
        fail("pytest timeout >300 dtk")
        return
    tail = " | ".join([ln for ln in (r.stdout + r.stderr).strip().splitlines() if ln.strip()][-3:])
    if r.returncode != 0 or " passed" not in (r.stdout + r.stderr):
        fail(f"pytest gagal (exit {r.returncode}): {tail[:300]}")
    else:
        print(f"PASS pytest: {tail} ({time.time()-t0:.1f} dtk)")


def check_diagrams() -> None:
    t0 = time.time()
    try:
        r = subprocess.run(["./render-diagrams.sh"], cwd=ROOT, capture_output=True,
                           text=True, timeout=900)
    except subprocess.TimeoutExpired:
        fail("render-diagrams timeout >900 dtk")
        return
    out = r.stdout + r.stderr
    m = re.search(r"blok: (\d+), gagal: (\d+), svg: (\d+)", out)
    if r.returncode != 0 or not m or int(m.group(2)) != 0:
        tail = " | ".join([ln for ln in out.strip().splitlines() if ln.strip()][-3:])
        fail(f"render-diagrams gagal (exit {r.returncode}): {tail[:300]}")
    else:
        print(f"PASS mermaid: blok {m.group(1)}, gagal 0, svg {m.group(3)} ({time.time()-t0:.1f} dtk)")


def check_primitive_css() -> None:
    """Ban CSS primitif di frontend (aturan owner 2026-12-03, AGENTS.md §3B).

    Scope: frontend/{owner,dapur,sekolah,public,sopir,admin,medis}/src +
    frontend/shared/packages (*.tsx/*.ts; di luar frontend/adopt/*).
    Primitif = kemunculan `style={{` + tag `<style` tanpa marker
    `PRIMITIVE-ALLOW` di baris yang sama / 2 baris sebelumnya.
    Pagu per file di frontend/shared/packages/ui/primitive-allowlist.txt:
    jumlah aktual tidak boleh melebihi angka allowlist; kurangi angka itu
    tiap migrasi selesai. Mode kakek: warn-only bila primitif turun vs allowlist.
    """
    allow_path = ROOT / "frontend" / "shared" / "packages" / "ui" / "primitive-allowlist.txt"
    if not allow_path.exists():
        fail("primitive-allowlist.txt hilang")
        return
    quota: dict[str, int] = {}
    for ln in allow_path.read_text(errors="ignore").splitlines():
        ln = ln.strip()
        if not ln or ln.startswith("#"):
            continue
        parts = ln.split()
        if len(parts) == 2 and parts[1].isdigit():
            quota[parts[0]] = int(parts[1])
    scope = [ROOT / "frontend" / "shared" / "packages"] + [
        ROOT / "frontend" / app / "src"
        for app in ("owner", "dapur", "sekolah", "public", "sopir", "admin", "medis")
    ]
    style_re = re.compile(r"style=\{\{")
    tag_re = re.compile(r"<style[\s>]")
    total = 0
    for base in scope:
        if not base.exists():
            continue
        for p in list(base.rglob("*.tsx")) + list(base.rglob("*.ts")):
            rel = str(p.relative_to(ROOT))
            lines = p.read_text(errors="ignore").splitlines()
            count = 0
            for i, ln in enumerate(lines):
                if not (style_re.search(ln) or tag_re.search(ln)):
                    continue
                window = "\n".join(lines[max(0, i - 2):i + 1])
                if "PRIMITIVE-ALLOW" in window:
                    continue
                count += 1
            total += count
            allowed = quota.get(rel)
            if allowed is None:
                if count:
                    fail(f"primitif CSS di file baru tanpa allowlist: {rel} ({count})")
            elif count > allowed:
                fail(f"primitif CSS naik di {rel}: {count} > pagu {allowed}")
    if not FAIL:
        print(f"PASS primitif CSS: {total} titik dalam pagu allowlist")


def check_js() -> None:
    js = DOCS / "inspiration" / "app.js"
    if not js.exists():
        fail("docs/inspiration/app.js hilang")
        return
    try:
        r = subprocess.run(["node", "--check", str(js)], capture_output=True, text=True)
        if r.returncode != 0:
            fail(f"node --check gagal: {r.stderr.strip()[:300]}")
    except FileNotFoundError:
        print("SKIP node --check (node tidak tersedia)")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fast", action="store_true", help="lewati pytest dan render mermaid")
    args = ap.parse_args()
    check_required()
    check_links()
    check_specs()
    check_worklogs()
    check_traceability()
    check_flags()
    check_icons_and_alt()
    check_primitive_css()
    check_js()
    if not args.fast:
        check_pytest()
        check_diagrams()
    if FAIL:
        print(f"FAIL: {len(FAIL)} masalah")
        for f in FAIL:
            print(f" - {f}")
        return 1
    scope = "dokumen, link, spec, work log, traceability, sisa-toggle, ikon, JS"
    if not args.fast:
        scope += ", pytest, mermaid"
    print(f"PASS: {scope}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
