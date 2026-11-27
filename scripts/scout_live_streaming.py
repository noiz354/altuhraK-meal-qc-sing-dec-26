#!/usr/bin/env python3
"""Fetch GitHub repo candidates for the kitchen live-streaming feature.

Split by tier so a T3 repo cannot masquerade as a cheap T1 option:
  T1 = snapshot polling, T2 = HTTP stream (MJPEG/HLS), T3 = WebRTC/RTSP ingest.
Plus two cross-cutting clusters: privacy masking and offline frame queue.

Usage:
    export GITHUB_TOKEN="$(gh auth token)"
    python3 scripts/scout_live_streaming.py
"""

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

CLUSTERS = {
    "T1": ("Snapshot polling (HTTP frame tiap N detik)", [
        "snapshot in:name,description camera",
        "topic:ip-camera",
        "topic:onvif",
        "topic:rtsp",
        "frame capture in:name,description",
    ], ["snapshot", "camera", "onvif", "rtsp", "frame", "capture", "poll"]),
    "T2": ("Stream HTTP (MJPEG / HLS / HTTP-FLV)", [
        "topic:mjpeg",
        "mjpeg in:name,description",
        "topic:hls",
        "topic:http-flv",
        "media server in:name,description",
    ], ["mjpeg", "hls", "flv", "stream", "media", "transcod", "http"]),
    "T3": ("Real-time (WebRTC / RTSP ingest)", [
        "topic:webrtc",
        "webrtc in:name,description stars:>300",
        "topic:media-server",
        "topic:gstreamer",
        "rtsp in:name,description stars:>100",
    ], ["webrtc", "rtsp", "gstreamer", "media", "transcod", "peer", "signal"]),
    "PRIV": ("Privasi (face blur / privacy mask / retensi)", [
        "face blur in:name,description",
        "privacy mask in:name,description",
        "topic:face-anonymization",
        "anonymize in:name,description",
    ], ["blur", "anonym", "privacy", "mask", "redact", "face"]),
    "OFFL": ("Antrean frame saat offline", [
        "offline queue in:name,description",
        "topic:offline-first stars:>50",
        "resumable upload in:name,description",
        "topic:background-sync",
    ], ["offline", "queue", "sync", "resumable", "upload", "buffer"]),
}

TOKEN = os.getenv("GITHUB_TOKEN", "").strip()
PER_PAGE = int(os.getenv("SCOUT_PER_PAGE", "15"))
SLEEP = float(os.getenv("SCOUT_SLEEP", "2.2" if TOKEN else "6.5"))
STALE = datetime.now(timezone.utc) - timedelta(days=730)
OUT = Path("docs/research/data/live-streaming-candidates.json")


def _get(url: str) -> dict:
    h = {"Accept": "application/vnd.github+json", "User-Agent": "mealqc-stream-scout",
         "X-GitHub-Api-Version": "2022-11-28"}
    if TOKEN:
        h["Authorization"] = f"Bearer {TOKEN}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=25) as r:
        return json.loads(r.read().decode())


def search(q: str, retries: int = 3) -> list[dict]:
    params = urllib.parse.urlencode({"q": q, "sort": "stars", "order": "desc", "per_page": PER_PAGE})
    url = f"https://api.github.com/search/repositories?{params}"
    for attempt in range(retries):
        try:
            return _get(url).get("items", [])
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
        except urllib.error.URLError:
            if attempt < retries - 1:
                time.sleep(5 * (attempt + 1))
                continue
            raise
    return []


def score(item: dict, terms: list[str]) -> tuple[int, bool]:
    """name=5, desc=2, topics=1; topic-only matches are circular and rejected."""
    name = (item.get("full_name", "").split("/")[-1] or "").lower()
    desc = (item.get("description") or "").lower()
    topics = " ".join(item.get("topics") or []).lower()
    total, grounded = 0, False
    for t in terms:
        if t in name:
            total += 5; grounded = True
        if t in desc:
            total += 2; grounded = True
        if t in topics:
            total += 1
    return total, grounded


def main() -> int:
    seen: set[str] = set()
    out: list[dict] = []
    print(f"token={'ya' if TOKEN else 'tidak'}", flush=True)

    for tier, (label, queries, terms) in CLUSTERS.items():
        print(f"[{tier}] {label}", flush=True)
        for q in queries:
            try:
                items = search(q)
            except Exception as exc:  # noqa: BLE001
                print(f"  ! {q!r}: {exc}", flush=True)
                time.sleep(SLEEP); continue
            kept = 0
            for it in items:
                fn = it["full_name"]
                if fn in seen:
                    continue
                s, grounded = score(it, terms)
                if not grounded or s < 5:
                    seen.add(fn); continue
                seen.add(fn); kept += 1
                pushed = it.get("pushed_at") or ""
                spdx = (it.get("license") or {}).get("spdx_id") or "NO-LICENSE"
                if spdx == "NOASSERTION":
                    spdx = "NO-LICENSE"
                tags = []
                if it.get("archived"):
                    tags.append("ARCHIVED")
                if pushed and datetime.fromisoformat(pushed.replace("Z", "+00:00")) < STALE:
                    tags.append("STALE")
                if spdx == "NO-LICENSE":
                    tags.append("NO-LICENSE")
                out.append({
                    "full_name": fn, "html_url": it["html_url"],
                    "stars": it.get("stargazers_count", 0), "pushed_at": pushed[:10],
                    "license": spdx, "archived": bool(it.get("archived")),
                    "tier": tier, "tier_label": label, "matched_query": q,
                    "description": (it.get("description") or "").strip(),
                    "topics": it.get("topics") or [], "score": s, "tags": tags,
                    "reviewed": False,
                })
            print(f"  {q!r}: +{kept}", flush=True)
            time.sleep(SLEEP)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    per: dict[str, int] = {}
    for r in out:
        per[r["tier"]] = per.get(r["tier"], 0) + 1
    print(f"\n{len(out)} kandidat -> {OUT}")
    for t in sorted(per):
        print(f"  {t}: {per[t]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
