"""M5 — baseline permintaan porsi (statistik, bukan model terserve).

Hanya dipakai setelah cukup histori; sebelum itu jangan dipakai untuk belanja
(OPEN-QUESTION D38).
"""
from __future__ import annotations

from datetime import date
from typing import Sequence


def _median(values: list[float]) -> float:
    ordered = sorted(values)
    n = len(ordered)
    if n == 0:
        return 0.0
    return ordered[n // 2] if n % 2 else (ordered[n // 2 - 1] + ordered[n // 2]) / 2


def baseline(history: Sequence[tuple[date, float]], target_date: date,
             lookback_days: int = 28) -> float:
    same_weekday = [value for day, value in history
                    if day.weekday() == target_date.weekday()
                    and 0 <= (target_date - day).days <= lookback_days]
    return _median(same_weekday)


def mape(actual: Sequence[float], predicted: Sequence[float]) -> float:
    pairs = [(a, p) for a, p in zip(actual, predicted) if a != 0]
    if not pairs or len(actual) != len(predicted):
        raise ValueError("panjang data tidak cocok atau semua nol")
    return sum(abs(a - p) / abs(a) for a, p in pairs) / len(pairs)
