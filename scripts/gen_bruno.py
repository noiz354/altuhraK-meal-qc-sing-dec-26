#!/usr/bin/env python3
"""Generate the Bruno collection from docs/api/openapi.yaml.

Single source of truth = the OpenAPI file. Bruno docs and the hook are derived,
so they cannot drift from the contract.

Output:
    docs/api/bruno/meal-qc/bruno.json
    docs/api/bruno/meal-qc/environments/local.bru
    docs/api/bruno/meal-qc/<tag>/<operationId>.bru

Usage:
    python3 scripts/gen_bruno.py
"""

import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path("docs/api")
SPEC = ROOT / "openapi.yaml"
OUT = ROOT / "bruno" / "meal-qc"
HTTP_METHODS = ("get", "post", "put", "patch", "delete")


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def resolve(spec: dict, node: dict) -> dict:
    """One level of $ref resolution is enough for this spec."""
    if isinstance(node, dict) and "$ref" in node:
        ref = node["$ref"].lstrip("#/").split("/")
        cur = spec
        for part in ref:
            cur = cur[part]
        return cur
    return node


def collect_body(spec: dict, op: dict) -> tuple[str, list[tuple[str, str]]]:
    """Return (kind, fields) where kind is json|multipart|none."""
    rb = op.get("requestBody")
    if not rb:
        return "none", []
    content = resolve(spec, rb).get("content", {})
    if "application/json" in content:
        schema = resolve(spec, content["application/json"]["schema"])
        props = schema.get("properties", {})
        required = set(schema.get("required", []))
        return "json", [(k, "required" if k in required else "optional") for k in props]
    if "multipart/form-data" in content:
        schema = resolve(spec, content["multipart/form-data"]["schema"])
        props = schema.get("properties", {})
        required = set(schema.get("required", []))
        return "multipart", [(k, "required" if k in required else "optional") for k in props]
    return "none", []


def documented_codes(op: dict) -> list[int]:
    return sorted(int(c) for c in (op.get("responses") or {}) if str(c).isdigit())


def bruno_text(spec: dict, path: str, method: str, op: dict) -> str:
    tag = (op.get("tags") or ["default"])[0]
    status = op.get("x-status", "planned")
    params = op.get("parameters", [])
    kind, fields = collect_body(spec, op)

    codes = documented_codes(op)
    needs_batch = "{batch_id}" in path
    is_webhook = "security" in op and op["security"] == []
    has_idem = any(
        resolve(spec, p).get("name") == "Idempotency-Key" for p in params
    )

    lines = [
        "meta {",
        f"  name: {op.get('summary', op['operationId'])}",
        "  type: http",
        f"  seq: {op.get('x-seq', 1)}",
        "}",
        "",
        f"{method.lower()} {{",   # Bruno memakai nama method huruf kecil
        f"  url: {{{{baseUrl}}}}{path}",
        "  body: " + ("multipartForm" if kind == "multipart" else ("json" if kind == "json" else "none")),
        "  auth: inherit",
        "}",
        "",
        "script:pre-request {",
        f'  const opId = "{op["operationId"]}";',
        f'  const contractStatus = "{status}";',
        f"  const needsBatch = {str(needs_batch).lower()};",
        f"  const isWebhook = {str(is_webhook).lower()};",
        f"  const hasIdem = {str(has_idem).lower()};",
        "  // --- auth: satu sumber, dari environment ---",
        "  if (!isWebhook) {",
        "    const key = bru.getEnvVar('apiKey');",
        "    if (!key) throw new Error(opId + ': env apiKey kosong');",
        "    req.setHeader('X-Api-Key', key);",
        "  }",
        "  // --- idempotency: jangan biarkan klien membuat key baru saat retry ---",
        "  if (hasIdem) {",
        "    const idem = bru.getEnvVar('idempotencyKey');",
        "    if (!idem) throw new Error(opId + ': env idempotencyKey kosong');",
        "    req.setHeader('Idempotency-Key', idem);",
        "  }",
        "  // --- path var: batch adalah resource akar (ADR-0006) ---",
        "  if (needsBatch && !bru.getEnvVar('batchId')) {",
        "    throw new Error(opId + ': env batchId kosong');",
        "  }",
        "  if (contractStatus === 'planned') {",
        "    console.log('[planned] ' + opId + ': endpoint belum ada di kode, 404 wajar');",
        "  }",
        "}",
        "",
        "script:post-response {",
        f'  const opId = "{op["operationId"]}";',
        f'  const allowed = {json.dumps(codes)};',
        "  const got = res.getStatus();",
        "  // Kontrak: status harus salah satu yang didokumentasikan di openapi.yaml",
        "  if (!allowed.includes(got)) {",
        "    throw new Error(opId + ': status ' + got + ' tidak ada di kontrak; diizinkan ' + allowed.join(', '));",
        "  }",
        "  console.log(opId + ': ' + got + ' (kontrak: ' + allowed.join(', ') + ')');",
        "}",
        "",
        "docs {",
        f"  Kontrak: `docs/api/openapi.yaml` — `{op['operationId']}`.",
        f"  Status implementasi: **{status}**.",
        f"  Status yang diizinkan: {', '.join(str(c) for c in codes)}.",
        "}",
        "",
    ]

    if kind == "json":
        body = "{\n" + ",\n".join(
            f'  "{f}": ""' if req == "required" else f'  "{f}": null'
            for f, req in fields
        ) + "\n}"
        lines += ["body:json {", *[f"  {ln}" for ln in body.splitlines()], "}", ""]

    if kind == "multipart":
        lines += ["body:multipart-form {"]
        for f, req in fields:
            if f == "file":
                lines.append(f"  {f}: @file()")
            else:
                lines.append(f"  {f}: ")
        lines += ["}", ""]

    for p in params:
        p = resolve(spec, p)
        if p.get("in") != "path":
            continue
        name = p["name"]
        lines += ["params:path {", f"  {name}: ", "}", ""]

    return "\n".join(lines)


def main() -> int:
    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)

    (OUT / "collection.bru").write_text(
        "script:pre-request {\n"
        "  // Level koleksi: jalan sebelum script per-request.\n"
        "  const base = bru.getEnvVar('baseUrl');\n"
        "  if (!base) throw new Error('env baseUrl kosong');\n"
        "}\n\n"
        "script:post-response {\n"
        "  // Level koleksi: dipakai untuk hal yang berlaku di semua request.\n"
        "  // Assertion per-endpoint ada di masing-masing .bru (dibuat generator).\n"
        "  const ms = res.getResponseTime();\n"
        "  if (ms > 20000) console.log('[lambat] ' + ms + ' ms');\n"
        "}\n",
        encoding="utf-8",
    )

    (OUT / "bruno.json").write_text(json.dumps({
        "version": "1",
        "name": "Meal QC",
        "type": "collection",
        "ignore": ["node_modules", ".git"],
    }, indent=2) + "\n", encoding="utf-8")

    env_dir = OUT / "environments"
    env_dir.mkdir(exist_ok=True)
    (env_dir / "local.bru").write_text(
        "vars {\n"
        "  baseUrl: http://localhost:8000\n"
        "  apiKey: dev-admin-token\n"
        "  batchId: b-2026-11-27-01\n"
        "  cameraId: cctv1\n"
        "  incidentId: inc-1\n"
        "  idempotencyKey: 11111111-1111-1111-1111-111111111111\n"
        "}\n"
        "vars:secret [\n"
        "  webhookSecret\n"
        "]\n",
        encoding="utf-8",
    )

    count = 0
    seq = 0
    for path, item in spec["paths"].items():
        for method in HTTP_METHODS:
            op = item.get(method)
            if not op:
                continue
            seq += 1
            op["x-seq"] = seq
            tag = slug((op.get("tags") or ["default"])[0])
            d = OUT / tag
            d.mkdir(parents=True, exist_ok=True)
            (d / f"{op['operationId']}.bru").write_text(
                bruno_text(spec, path, method.upper(), op), encoding="utf-8")
            count += 1

    print(f"{count} request -> {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
