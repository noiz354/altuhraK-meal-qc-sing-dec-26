"""M7 — prediksi cold-chain dari dua titik suhu (kurva pendinginan Newton).

Deterministik dan bisa diaudit; tidak memakai model. Batas panas memakai
config.SUHU_HANGAT_MIN yang sudah ada. Aturan 4 jam/reheat SFA sengaja TIDAK
ditambahkan (keputusan 2026-11-17).
"""
from __future__ import annotations

import math

from app import config


def _k(t0: float, t1: float, ambient: float) -> float:
    ratio = (t1 - ambient) / (t0 - ambient)
    if ratio <= 0 or ratio >= 1:
        raise ValueError("dua titik suhu tidak menuju ambient")
    return -math.log(ratio)


def newton_predict(t0: float, t1: float, ambient: float, minutes: float) -> float:
    """t0->t1 adalah satu menit pertama; prediksi `minutes` menit setelah t1."""
    k = _k(t0, t1, ambient)
    return ambient + (t1 - ambient) * math.exp(-k * minutes)


def minutes_to_threshold(t0: float, t1: float, ambient: float,
                         threshold: float) -> float | None:
    """Waktu sampai ambang; None bila ambang tidak terlewati oleh arah tren."""
    if not (min(t1, ambient) < threshold < max(t1, ambient)):
        return None
    k = _k(t0, t1, ambient)
    return math.log((t1 - ambient) / (threshold - ambient)) / k


def hot_holding_ok(temp_c: float) -> bool:
    return temp_c >= config.SUHU_HANGAT_MIN
