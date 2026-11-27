#!/usr/bin/env python3
"""Fetch verified GitHub repo candidates for the Meal QC / MBG-SPPG research.

Standard library only. Honours GitHub Search API rate limits, retries on
secondary rate limits, and drops keyword-noise hits (a repo is kept only if its
name, description or topics actually contain one of the cluster's must-terms).

Usage:
    export GITHUB_TOKEN="$(gh auth token)"   # optional, 3x faster
    python3 scripts/scout_github_repos.py
"""

import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

# (name, queries, must_terms) — queries use GitHub qualifiers; must_terms gate
# out repos that merely mention the words somewhere in their README.
CLUSTERS = {
    1: ("Offline-first / sync queue", [
        "topic:offline-first",
        "topic:offline-sync",
        "offline sync in:name,description",
        "topic:pwa stars:>100",
        "service-worker sync in:name,description",
    ], ["offline", "sync", "pwa", "service worker", "local-first", "replicat"]),
    2: ("Food safety / HACCP / inspeksi dapur", [
        "haccp in:name,description",
        "topic:haccp",
        "food safety in:name,description",
        "topic:food-safety",
        "kitchen hygiene in:name,description",
    ], ["haccp", "food safety", "hygiene", "sanit", "inspection", "bpm", "kitchen"]),
    3: ("Program makan sekolah", [
        "school meal in:name,description",
        "topic:school-lunch",
        "midday meal in:name,description",
        "topic:school-nutrition",
        "canteen in:name,description",
    ], ["school", "meal", "lunch", "canteen", "nutrition", "midday", "pnae", "kantin"]),
    4: ("Vision QC porsi / sisa makanan", [
        "topic:food-recognition",
        "food portion in:name,description",
        "food waste detection in:name,description",
        "topic:food-waste",
        "plate waste in:name,description",
        "food classification in:name,description",
    ], ["food", "meal", "tray", "plate", "portion", "waste", "calorie", "nutrition"]),
    5: ("Pengadaan publik Indonesia", [
        "lpse in:name,description",
        "e-katalog in:name,description",
        "pengadaan in:name,description",
        "topic:procurement stars:>30",
        "topic:tender stars:>30",
    ], ["procure", "tender", "pengadaan", "lpse", "katalog", "bid", "vendor", "supplier"]),
    6: ("OCR nota tulis tangan", [
        "topic:receipt-ocr",
        "handwritten ocr in:name,description",
        "topic:ocr stars:>200",
        "invoice ocr in:name,description",
        "topic:document-ai",
    ], ["ocr", "receipt", "invoice", "handwrit", "document", "scan"]),
    7: ("Reverse logistics / wadah kembali", [
        "returnable container in:name,description",
        "deposit return in:name,description",
        "topic:reverse-logistics",
        "container tracking in:name,description",
        "topic:logistics stars:>100",
    ], ["container", "return", "deposit", "reuse", "crate", "logistic", "reverse"]),
    8: ("Rute & geofence pengiriman", [
        "topic:route-optimization",
        "topic:vehicle-routing",
        "geofence in:name,description",
        "topic:last-mile",
        "delivery route in:name,description",
    ], ["route", "routing", "geofence", "delivery", "fleet", "dispatch", "mile"]),
    9: ("Alert & eskalasi insiden", [
        "topic:incident-management",
        "topic:alerting stars:>50",
        "escalation in:name,description",
        "topic:on-call stars:>30",
        "topic:notifications stars:>200",
    ], ["incident", "alert", "escalat", "on-call", "notif", "pager", "emergency"]),
    10: ("Audit trail tahan ubah", [
        "topic:audit-log",
        "topic:audit-trail",
        "hash chain in:name,description",
        "tamper evident in:name,description",
        "topic:immutable stars:>30",
    ], ["audit", "tamper", "hash", "immutable", "append-only", "ledger", "chain"]),
    11: ("PWA perangkat murah", [
        "topic:progressive-web-app",
        "topic:pwa",
        "topic:offline-first stars:>50",
        "field worker in:name,description",
        "kiosk android in:name,description",
    ], ["pwa", "progressive", "offline", "kiosk", "field", "android", "service worker"]),
    12: ("Database gizi", [
        "topic:nutrition",
        "nutrition database in:name,description",
        "food composition in:name,description",
        "topic:open-food-facts",
        "topic:calories",
    ], ["nutrition", "nutrient", "calorie", "food data", "composition", "tkpi", "gizi"]),
    13: ("Multi-role / single operator", [
        "topic:rbac",
        "topic:multi-tenant",
        "role based access in:name,description",
        "topic:admin-panel stars:>100",
        "topic:authorization stars:>100",
    ], ["role", "rbac", "permission", "tenant", "admin", "auth", "access"]),
    14: ("Pipeline vision makanan", [
        "topic:object-detection stars:>100",
        "topic:yolo stars:>200",
        "image quality in:name,description",
        "blur detection in:name,description",
        "topic:image-classification stars:>100",
    ], ["detect", "yolo", "vision", "image", "classif", "blur", "quality", "segment"]),
    15: ("FastAPI + OpenAI-compatible client", [
        "topic:fastapi stars:>200",
        "openai compatible in:name,description",
        "topic:llm-gateway",
        "topic:file-upload",
        "topic:pytest stars:>200",
    ], ["fastapi", "openai", "compatible", "gateway", "upload", "pytest", "client"]),
}

TOKEN = os.getenv("GITHUB_TOKEN", "").strip()
PER_PAGE = int(os.getenv("SCOUT_PER_PAGE", "15"))
# 10 req/min unauthenticated, 30 req/min authenticated. Leave headroom.
SLEEP_SEC = float(os.getenv("SCOUT_SLEEP", "2.2" if TOKEN else "6.5"))
STALE_CUTOFF = datetime.now(timezone.utc) - timedelta(days=730)

# Providers that violate P1 (all inference must go through aivokey, ADR-0008). A repo that
# only works against one of these is still recorded, but flagged.
CONFLICT_RE = re.compile(r"\b(bedrock|azure[\s-]?openai|vertex[\s-]?ai|ollama-only|on-device-only)\b", re.I)
COMPAT_RE = re.compile(r"\b(openai|litellm|openrouter|vllm|openai-compatible)\b", re.I)


def _request(url: str) -> dict:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "mbg-sppg-research-scout",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def search_github(query: str, retries: int = 3) -> list[dict]:
    params = urllib.parse.urlencode({
        "q": query, "sort": "stars", "order": "desc", "per_page": PER_PAGE,
    })
    url = f"https://api.github.com/search/repositories?{params}"
    for attempt in range(retries):
        try:
            return _request(url).get("items", [])
        except urllib.error.HTTPError as exc:
            if exc.code in (403, 429) and attempt < retries - 1:
                wait = int(exc.headers.get("Retry-After") or 0)
                if not wait:
                    reset = exc.headers.get("X-RateLimit-Reset")
                    wait = max(int(reset) - int(time.time()) + 2, 10) if reset else 30 * (attempt + 1)
                print(f"  ~ rate limit {exc.code}, tunggu {wait}s", flush=True)
                time.sleep(wait)
                continue
            raise
        except urllib.error.URLError as exc:
            if attempt < retries - 1:
                print(f"  ~ jaringan: {exc.reason}, ulangi", flush=True)
                time.sleep(5 * (attempt + 1))
                continue
            raise
    return []


def is_relevant(item: dict, must_terms: list[str]) -> bool:
    """Drop keyword noise: the cluster terms must appear in name/description/topics."""
    hay = " ".join([
        item.get("name") or "",
        item.get("full_name") or "",
        item.get("description") or "",
        " ".join(item.get("topics") or []),
    ]).lower()
    return any(term in hay for term in must_terms)


def main() -> int:
    seen: set[str] = set()
    candidates: list[dict] = []
    failures: list[str] = []
    dropped = 0

    print(f"token={'ya' if TOKEN else 'tidak'} sleep={SLEEP_SEC}s per_page={PER_PAGE}", flush=True)

    for cluster_id, (cluster_name, queries, must_terms) in CLUSTERS.items():
        print(f"[{cluster_id:02d}] {cluster_name}", flush=True)
        for q in queries:
            try:
                items = search_github(q)
            except Exception as exc:  # noqa: BLE001 - log and continue
                print(f"  ! {q!r} gagal: {exc}", flush=True)
                failures.append(q)
                time.sleep(SLEEP_SEC)
                continue

            new = 0
            for item in items:
                full_name = item["full_name"]
                if full_name in seen:
                    continue
                if not is_relevant(item, must_terms):
                    dropped += 1
                    seen.add(full_name)
                    continue
                seen.add(full_name)
                new += 1

                pushed_raw = item.get("pushed_at") or ""
                is_stale = False
                if pushed_raw:
                    dt = datetime.fromisoformat(pushed_raw.replace("Z", "+00:00"))
                    is_stale = dt < STALE_CUTOFF

                spdx = (item.get("license") or {}).get("spdx_id") or "NO-LICENSE"
                if spdx == "NOASSERTION":
                    spdx = "NO-LICENSE"

                tags = []
                if item.get("archived"):
                    tags.append("ARCHIVED")
                if is_stale:
                    tags.append("STALE")
                if spdx == "NO-LICENSE":
                    tags.append("NO-LICENSE")
                meta = f"{item.get('name','')} {item.get('description') or ''} {' '.join(item.get('topics') or [])}"
                if CONFLICT_RE.search(meta) and not COMPAT_RE.search(meta):
                    tags.append("P1-KONFLIK")

                candidates.append({
                    "full_name": full_name,
                    "html_url": item["html_url"],
                    "stars": item.get("stargazers_count", 0),
                    "pushed_at": pushed_raw[:10],
                    "license": spdx,
                    "archived": bool(item.get("archived", False)),
                    "cluster": cluster_id,
                    "cluster_name": cluster_name,
                    "matched_query": q,
                    "description": (item.get("description") or "").strip(),
                    "topics": item.get("topics") or [],
                    "tags": tags,
                    "why": "",
                    "reviewed": False,
                })
            print(f"  {q!r}: +{new} relevan", flush=True)
            time.sleep(SLEEP_SEC)

    out = Path("docs") / "RESEARCH-GITHUB-CANDIDATES.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(candidates, indent=2, ensure_ascii=False), encoding="utf-8")

    by_cluster: dict[int, int] = {}
    for c in candidates:
        by_cluster[c["cluster"]] = by_cluster.get(c["cluster"], 0) + 1

    print(f"\n{len(candidates)} repo relevan (dibuang sbg noise: {dropped}) -> {out}")
    for cid in sorted(by_cluster):
        print(f"  cluster {cid:02d}: {by_cluster[cid]}")
    if failures:
        print(f"query gagal ({len(failures)}): {', '.join(failures)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
