#!/usr/bin/env python3
"""Measure clone size for every repo in docs/RESEARCH-GITHUB-200.json.

Uses GitHub GraphQL `Repository.diskUsage` (KB) — one request per 50 repos,
instead of 180 REST calls. Writes docs/RESEARCH-GITHUB-SIZES.json and prints
a storage summary.

Usage:
    export GITHUB_TOKEN="$(gh auth token)"
    python3 scripts/measure_repo_sizes.py
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BATCH = 50
OUT = Path("docs/RESEARCH-GITHUB-SIZES.json")


def gql(query: str, token: str) -> dict:
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": query}).encode(),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "mbg-sppg-size-scout",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode())


def main() -> int:
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if not token:
        print("! GITHUB_TOKEN kosong — GraphQL butuh token")
        return 1

    repos = json.loads(Path("docs/RESEARCH-GITHUB-200.json").read_text(encoding="utf-8"))
    names = [r["full_name"] for r in repos]
    print(f"{len(names)} repo, batch {BATCH}")

    sizes: dict[str, int | None] = {}
    for i in range(0, len(names), BATCH):
        chunk = names[i:i + BATCH]
        parts = []
        for j, full in enumerate(chunk):
            owner, name = full.split("/", 1)
            parts.append(
                f'a{j}: repository(owner: "{owner}", name: "{name}") {{ diskUsage }}'
            )
        query = "{ " + " ".join(parts) + " }"
        try:
            data = gql(query, token).get("data") or {}
        except urllib.error.HTTPError as exc:
            print(f"  ! batch {i//BATCH} HTTP {exc.code}: {exc.read().decode()[:150]}")
            time.sleep(5)
            continue
        for j, full in enumerate(chunk):
            node = data.get(f"a{j}")
            sizes[full] = node["diskUsage"] if node else None
        print(f"  batch {i//BATCH + 1}: {len(chunk)} repo", flush=True)
        time.sleep(1)

    OUT.write_text(json.dumps(sizes, indent=2), encoding="utf-8")

    total_kb = sum(v for v in sizes.values() if v)
    missing = [k for k, v in sizes.items() if v is None]
    rows = sorted(((v or 0), k) for k, v in sizes.items())

    print(f"\nTotal (diskUsage, KB): {total_kb:,}")
    print(f"  = {total_kb/1024/1024:.2f} GiB full clone (diskUsage sudah termasuk .git)")
    print(f"  <= {total_kb/1024/1024:.2f} GiB dengan --depth 1 (tip tree saja)")
    if missing:
        print(f"  {len(missing)} repo tidak terbaca: {missing[:5]}")
    print("\n10 terbesar:")
    for kb, name in rows[-10:][::-1]:
        print(f"  {kb/1024:9.1f} MB  {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
