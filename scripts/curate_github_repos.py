#!/usr/bin/env python3
"""Curate docs/RESEARCH-GITHUB-CANDIDATES.json into a ranked shortlist.

Scoring fixes two flaws in the raw fetch:
  * full_name was matched, so an owner called "canteen-man" made every repo in
    that org look relevant -> match on repo name only.
  * a term appearing in the description is weak evidence -> weight it lower.

Output: docs/RESEARCH-GITHUB-200.json (ranked, <= PER_CLUSTER per cluster).
Run after scripts/scout_github_repos.py.
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

PER_CLUSTER = 13

# Same gate terms as the fetcher, but scored by where they appear.
TERMS = {
    1: ["offline", "sync", "pwa", "service worker", "local-first", "replicat"],
    2: ["haccp", "food safety", "hygiene", "sanit", "inspection", "bpm", "kitchen"],
    3: ["school", "meal", "lunch", "canteen", "nutrition", "midday", "pnae", "kantin"],
    4: ["food", "meal", "tray", "plate", "portion", "waste", "calorie", "nutrition"],
    5: ["procure", "tender", "pengadaan", "lpse", "katalog", "bid", "vendor", "supplier"],
    6: ["ocr", "receipt", "invoice", "handwrit", "document", "scan"],
    7: ["container", "return", "deposit", "reuse", "crate", "logistic", "reverse"],
    8: ["route", "routing", "geofence", "delivery", "fleet", "dispatch", "mile"],
    9: ["incident", "alert", "escalat", "on-call", "notif", "pager", "emergency"],
    10: ["audit", "tamper", "hash", "immutable", "append-only", "ledger", "chain"],
    11: ["pwa", "progressive", "offline", "kiosk", "field", "android", "service worker"],
    12: ["nutrition", "nutrient", "calorie", "food data", "composition", "tkpi", "gizi"],
    13: ["role", "rbac", "permission", "tenant", "admin", "auth", "access"],
    14: ["detect", "yolo", "vision", "image", "classif", "blur", "quality", "segment"],
    15: ["fastapi", "openai", "compatible", "gateway", "upload", "pytest", "client"],
}

# Need number 1-15 that each cluster serves (for the "why" column).
NEED = {
    1: 2, 2: 5, 3: 3, 4: 3, 5: 10, 6: 9, 7: 1, 8: 1,
    9: 4, 10: 12, 11: 2, 12: 14, 13: 13, 14: 15, 15: 15,
}

# Repos that keep surfacing on broad topic queries but serve nothing here.
DENY = {
    "frappe/erpnext", "ColorlibHQ/AdminLTE", "ColorlibHQ/gentelella",
    "goharbor/harbor", "gravitational/teleport", "Tencent/WeKnora",
    "bagisto/bagisto", "Geekhyt/front-end-canteen",
    # Verified off-domain on manual review: a dialog library, a Minecraft mod,
    # an SMTP proxy, a GPX generator, a maritime route demo, an ASR toolkit.
    "sweetalert2/sweetalert2", "Dubwise56/Dubs-Bad-Hygiene",
    "goyal-aman/email-router", "seen-one/Route-Crafter",
    "windmar-nav/windmar-demo", "modelscope/FunASR",
    "knotsberryofficial-hash/n8n-node-billflux-public",
    # A toy ledger whose canonical chain lives in the README; 3.6 GB of history.
    "ram0verflow/ram0verflow",
}


def score(repo: dict, terms: list[str]) -> tuple[int, bool]:
    """Return (score, has_name_or_desc_hit).

    Topic matching is worth 1, not 4: most queries are `topic:X`, so every
    result already carries X in its topics list. Scoring topics highly makes
    the gate circular - measured, a topic-only filter passed 30/30 noise
    results (pip-audit, teleport, awesome-earth) in three of four clusters.
    A repo must therefore earn its place from its name or description.
    Owner name is deliberately excluded: an org called "canteen-man" made
    every repo it owns look relevant.
    """
    name = (repo.get("full_name", "").split("/")[-1] or "").lower()
    desc = (repo.get("description") or "").lower()
    topics = " ".join(repo.get("topics") or []).lower()
    total = 0
    grounded = False
    for t in terms:
        if t in name:
            total += 5
            grounded = True
        if t in desc:
            total += 2
            grounded = True
        if t in topics:
            total += 1
    return total, grounded


def main() -> int:
    src = Path("docs/RESEARCH-GITHUB-CANDIDATES.json")
    if not src.exists():
        print(f"! {src} tidak ada — jalankan scripts/scout_github_repos.py dulu")
        return 1

    raw = json.loads(src.read_text(encoding="utf-8"))
    by_cluster: dict[int, list[dict]] = defaultdict(list)

    for r in raw:
        if r["full_name"] in DENY:
            continue
        cid = r["cluster"]
        s, grounded = score(r, TERMS[cid])
        # Topic-only matches are circular; require a name or description hit.
        if not grounded or s < 5:
            continue
        r = dict(r)
        r["score"] = s
        by_cluster[cid].append(r)

    picked: list[dict] = []
    for cid in sorted(by_cluster):
        ranked = sorted(by_cluster[cid], key=lambda r: (-r["score"], -r["stars"]))
        # Prefer maintained repos: drop STALE unless nothing else is left.
        fresh = [r for r in ranked if "STALE" not in r["tags"]]
        pool = fresh or ranked

        # Quality gates: a repo with no description cannot be judged useful,
        # and one owner publishing ten near-identical repos is SEO noise.
        pool = [r for r in pool if (r.get("description") or "").strip() or r["stars"] >= 20]
        per_owner: dict[str, int] = defaultdict(int)
        capped = []
        for r in pool:
            owner = r["full_name"].split("/")[0]
            if per_owner[owner] >= 2:
                continue
            per_owner[owner] += 1
            capped.append(r)
        pool = capped
        top = pool[:PER_CLUSTER]
        need = NEED[cid]
        for r in top:
            r["needs"] = [need]
            r["why"] = f"[kebutuhan {need}] " + (r["description"] or "tanpa deskripsi")[:110]
        picked.extend(top)

    picked.sort(key=lambda r: (r["cluster"], -r["score"], -r["stars"]))
    out = Path("docs") / "RESEARCH-GITHUB-200.json"
    out.write_text(json.dumps(picked, indent=2, ensure_ascii=False), encoding="utf-8")

    per = defaultdict(int)
    for r in picked:
        per[r["cluster"]] += 1
    tagcount: dict[str, int] = defaultdict(int)
    for r in picked:
        for t in r["tags"]:
            tagcount[t] += 1

    print(f"{len(raw)} kandidat -> {len(picked)} terpilih -> {out}")
    for cid in sorted(per):
        print(f"  cluster {cid:02d}: {per[cid]:2}  (dari {len(by_cluster[cid])} lolos skor)")
    print(f"tag: {dict(tagcount)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
