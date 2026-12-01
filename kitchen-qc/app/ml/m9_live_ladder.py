"""M9 — Kebijakan tangga rung live (F11 FR-2).

Satu sumber angka di server; klien tidak menyimpan tabel rung.
`choose_rung`: turun satu rung setelah fails>=2, naik satu setelah oks>=3,
tidak pernah lompat dua rung dalam satu transisi.
"""
from __future__ import annotations

RUNGS = [
    ("L0b", 0, 0, 320, 55, 13815),
    ("L0a", 32, 20, 320, 55, 13815),
    ("L1", 64, 20, 480, 60, 33773),
    ("L2", 128, 20, 640, 70, 72334),
    ("L3", 256, 10, 640, 75, 80326),
    ("L4", 800, 5, 960, 60, 129874),
]
IDS = [r[0] for r in RUNGS]


def pick(uplink_kbps: float) -> str:
    out = "L0b"
    for rid, min_kbps, _interval, _edge, _q, _bytes in RUNGS:
        if uplink_kbps >= min_kbps:
            out = rid
    return out


def choose_rung(uplink_kbps: float | None, current: str | None = None, fails: int = 0, oks: int = 0) -> str:
    if uplink_kbps is None:  # tak terukur: rung default, bukan 0 dan bukan kuat (AC-2)
        from app import config as _cfg

        return getattr(_cfg, "LIVE_DEFAULT_RUNG", "L4")
    want = pick(uplink_kbps)
    if current is None:
        return want
    i, w = IDS.index(current), IDS.index(want)
    if fails >= 2:
        return IDS[max(i - 1, 0)]
    if oks >= 3 and w > i:
        return IDS[i + 1]
    return current
