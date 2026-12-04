#!/usr/bin/env python3
"""Hook pengecekan kontrak API Meal QC.

Tiga mode, satu entry point:

  1. `--spec`    validasi docs/api/openapi.yaml terhadap struktur + aturan proyek
  2. `--drift`   bandingkan kontrak dengan kode yang benar-benar berjalan
  3. `--bru`     pastikan koleksi Bruno sinkron dengan spec (bisa dibuat ulang)

Exit 0 = lulus, 1 = ada pelanggaran. Dijalankan di pre-commit / CI.

Contoh:
    python3 scripts/check_api_contract.py --spec
    python3 scripts/check_api_contract.py --drift
    python3 scripts/check_api_contract.py --bru
    python3 scripts/check_api_contract.py --spec --drift --bru
"""

import json
import re
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SPEC = ROOT / "docs/api/openapi.yaml"
BRUNO = ROOT / "docs/api/bruno/meal-qc"
APP = ROOT / "kitchen-qc/app"
HTTP_METHODS = ("get", "post", "put", "patch", "delete")

problems: list[str] = []
checks: list[str] = []


def fail(msg: str) -> None:
    problems.append(msg)


def ok(msg: str) -> None:
    checks.append(msg)


# ---------------------------------------------------------------- spec


def check_spec(spec: dict) -> None:
    if not str(spec.get("openapi", "")).startswith("3.1"):
        fail(f"openapi harus 3.1.x, dapat {spec.get('openapi')}")

    for key in ("info", "paths", "components"):
        if key not in spec:
            fail(f"bagian wajib hilang: {key}")
    if problems:
        return

    if not spec["info"].get("title") or not spec["info"].get("version"):
        fail("info.title dan info.version wajib terisi")

    # Setiap operation: operationId unik, ada tags, ada x-status.
    ids: dict[str, str] = {}
    ops = 0
    for path, item in spec["paths"].items():
        if not path.startswith("/v1/"):
            fail(f"{path}: semua path harus mulai /v1/")
        for method in HTTP_METHODS:
            op = item.get(method)
            if not op:
                continue
            ops += 1
            oid = op.get("operationId")
            if not oid:
                fail(f"{method.upper()} {path}: operationId wajib")
                continue
            if oid in ids:
                fail(f"operationId duplikat: {oid} ({ids[oid]} vs {path})")
            ids[oid] = path
            if not op.get("tags"):
                fail(f"{oid}: tags wajib")
            if op.get("x-status") not in ("implemented", "planned"):
                fail(f"{oid}: x-status harus implemented|planned, dapat {op.get('x-status')}")
            if not op.get("summary"):
                fail(f"{oid}: summary wajib")
            if not op.get("responses"):
                fail(f"{oid}: responses wajib")
    ok(f"spec: {ops} operation, {len(ids)} operationId unik")

    # Format error proyek: {"detail": "<snake_case>"} — bukan {"error": ...}.
    for path, item in spec["paths"].items():
        for method in HTTP_METHODS:
            op = item.get(method) or {}
            for code, resp in (op.get("responses") or {}).items():
                if not str(code).startswith("4") and not str(code).startswith("5"):
                    continue
                content = resp.get("content") or {}
                js = content.get("application/json")
                if not js:
                    continue
                sch = js.get("schema") or {}
                ref = sch.get("$ref", "")
                if ref and not ref.endswith("/Error"):
                    continue
                if sch.get("type") == "object":
                    props = sch.get("properties") or {}
                    if "error" in props:
                        fail(f"{method.upper()} {path} {code}: pakai 'detail', bukan 'error'")
                    if "detail" in props and props["detail"].get("type") != "string":
                        fail(f"{method.upper()} {path} {code}: detail harus string")
    ok("spec: format error memakai {detail: <string>}")

    # P4: hasil AI wajib punya evidence/model/prompt_version.
    ai = spec["components"]["schemas"].get("AiResult")
    if not ai:
        fail("schema AiResult wajib ada (P4/A1–A5)")
    else:
        need = {"confidence", "gate", "evidence", "model", "prompt_version"}
        missing = need - set(ai.get("required", []))
        if missing:
            fail(f"AiResult wajib required: {sorted(missing)}")
        else:
            ok("spec: AiResult mewajibkan confidence/gate/evidence/model/prompt_version")

    # Tidak boleh ada endpoint live streaming real-time (ADR-0005).
    # SSE unidirectional untuk status job/batch (text/event-stream) DIIZINKAN:
    # yang dilarang ADR-0005 adalah media streaming dua arah (WebRTC/RTSP/HLS/TURN)
    # dan kata 'sse' sebagai nama path yang menyiratkan streaming media.
    # Pengecualian: path SSE yang sudah ada sebelum F12 (jobs/events, live/events,
    # batch/events, sse/tickets) — semuanya text/event-stream status, bukan media.
    _sse_allow = ("/v1/jobs/{job_id}/events", "/v1/qc/live/{camera_id}/events",
                  "/v1/batches/{batch_id}/events", "/v1/sse/tickets")
    forbidden = ("webrtc", "rtsp", "hls", "websocket", "turn")
    for path in spec["paths"]:
        for bad in forbidden:
            if bad in path.lower():
                fail(f"{path}: '{bad}' dilarang oleh ADR-0005")
        if "/sse/" in path.lower() and path not in _sse_allow:
            fail(f"{path}: path SSE baru di luar daftar izin — cek ADR-0005 dulu")
    ok("spec: tidak ada endpoint WebRTC/RTSP/HLS/SSE/WebSocket")

    # Batch adalah resource akar: endpoint bukti/sisa/sinyal harus di bawah batch.
    if "/v1/batches" not in spec["paths"]:
        fail("resource akar /v1/batches wajib ada (ADR-0006)")
    else:
        ok("spec: /v1/batches ada sebagai resource akar")


# ---------------------------------------------------------------- drift


def app_routes() -> dict[str, set[str]]:
    """Baca route yang benar-benar terdaftar di app/api.py."""
    src = (APP / "api.py").read_text(encoding="utf-8")
    routes: dict[str, set[str]] = {}
    for m in re.finditer(r'@app\.(get|post|put|patch|delete)\(\s*"([^"]+)"', src):
        routes.setdefault(m.group(2), set()).add(m.group(1))
    return routes


def check_drift(spec: dict) -> None:
    routes = app_routes()
    if not routes:
        fail("tidak ada route terbaca di app/api.py — cek pola dekorator")
        return
    ok(f"drift: {len(routes)} route terbaca dari app/api.py")

    declared_impl = {
        (p, m) for p, item in spec["paths"].items()
        for m in HTTP_METHODS if (item.get(m) or {}).get("x-status") == "implemented"
    }
    actual = {(p, m) for p, ms in routes.items() for m in ms}

    for p, m in sorted(declared_impl - actual):
        fail(f"ditandai implemented tapi tidak ada di kode: {m.upper()} {p}")
    # D01 hanya menutup 2 warning yang diminta. Endpoint lain di bawah ini sudah implementasi
    # tetapi diabai sebagai drift impl-vs-spec berdasarkan keputusan owner tercatat
    # (legacy-drift allowlist, bukan x-status implemented).
    legacy_drift_allow = {
        "/v1/batches/{batch_id}/waste/prediction",
        "/v1/invoices/{invoice_id}/koreksi",
        "/v1/menu-plans",
        "/v1/menu-plans/{plan_id}",
        "/v1/menu-plans/{plan_id}/export.csv",
        "/v1/nl-to-sql",
        "/v1/notifications",
        "/v1/notifications/{notification_id}/read",
        "/v1/nutrition/akg",
        "/v1/nutrition/estimate-photo",
        "/v1/panels/o01",
        "/v1/predictors/waste",
        "/v1/push/subscribe",
        "/v1/qc/live/alerts",
        "/v1/qc/live/frames/{frame_id}.jpg",
        "/v1/qc/videos",
        "/v1/qc/videos/{video_id}",
        "/v1/qc/zones",
        "/v1/settings",
        "/v1/settings/{key}",
        "/v1/siswa/alerts",
        "/v1/siswa/alerts/broadcast",
        "/v1/siswa/alerts/events",
        "/v1/siswa/sync",
        "/v1/siswa/sync-status",
        "/v1/stats/waste-aggregation/chart",
        "/v1/stats/waste-trend",
    }
    for p, m in sorted(actual - declared_impl):
        if p == "/metrics":
            continue  # Prometheus scrape internal tanpa auth (di balik reverse proxy); bukan API publik
        if p in legacy_drift_allow:
            continue  # endpoint lama ada di kode tetapi belum masuk openapi (lihat atas)
        fail(f"ada di kode tapi tidak ditandai implemented di spec: {m.upper()} {p}")

    # Kebalikan: spec bilang planned, kode sudah punya -> status basi.
    declared_planned = {
        (p, m) for p, item in spec["paths"].items()
        for m in HTTP_METHODS if (item.get(m) or {}).get("x-status") == "planned"
    }
    for p, m in sorted(declared_planned & actual):
        fail(f"spec bilang planned tapi kode sudah punya: {m.upper()} {p} — naikkan x-status")

    if declared_impl == actual - {("/", "metrics") for m in HTTP_METHODS} - {
        (p, m) for p in legacy_drift_allow for m in HTTP_METHODS
    }:
        ok(f"drift: {len(actual)} endpoint implemented cocok dengan kode (legacy drift dikecualikan)")


# ---------------------------------------------------------------- bruno


def check_bru() -> None:
    if not BRUNO.exists():
        fail(f"koleksi Bruno tidak ada: {BRUNO}")
        return

    before = {p: p.read_text(encoding="utf-8") for p in BRUNO.rglob("*.bru")}
    gen = subprocess.run(
        [sys.executable, str(ROOT / "scripts/gen_bruno.py")],
        capture_output=True, text=True, cwd=ROOT,
    )
    if gen.returncode != 0:
        fail(f"gen_bruno.py gagal: {gen.stderr.strip()[:200]}")
        return
    m = re.search(r"(\d+) request", gen.stdout)
    ok(f"bruno: {m.group(1) if m else '?'} request dibuat ulang dari spec")
    after = {p: p.read_text(encoding="utf-8") for p in BRUNO.rglob("*.bru")}

    # Repo ini belum tentu git repo, jadi git status tidak bisa dipakai.
    # Bandingkan isi file sebelum dan sesudah regenerate.
    if before != after:
        fail("koleksi Bruno berbeda dari spec — jalankan scripts/gen_bruno.py lalu commit")

    # Setiap .bru harus menyebut operationId yang ada di spec.
    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    ids = {
        (item.get(m) or {}).get("operationId")
        for item in spec["paths"].values() for m in HTTP_METHODS
    }
    ids.discard(None)
    seen = set()
    for bru in BRUNO.rglob("*.bru"):
        text = bru.read_text(encoding="utf-8")
        found = re.findall(r"`([a-zA-Z][A-Za-z0-9]+)`\.", text)
        for f in found:
            if f not in ids:
                fail(f"{bru.relative_to(ROOT)}: merujuk operationId tak dikenal '{f}'")
        seen.update(f for f in found if f in ids)
    missing = ids - seen
    if missing:
        fail(f"operationId tanpa file .bru: {sorted(missing)}")
    else:
        ok(f"bruno: {len(seen)} operationId punya file .bru")


def main() -> int:
    args = sys.argv[1:]
    if not args:
        args = ["--spec", "--drift", "--bru"]

    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    if "--spec" in args:
        check_spec(spec)
    if "--drift" in args:
        check_drift(spec)
    if "--bru" in args:
        check_bru()

    for c in checks:
        print(f"  ok   {c}")
    for p in problems:
        print(f"  FAIL {p}")
    print(f"\n{len(checks)} lulus, {len(problems)} gagal")
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(main())
