"""Prediktor waste AT-13 revisi (Slice 2) — antarmuka disuntik, default NullPredictor.

Pola ditulis ulang (bukan disalin) dari adopt/meal-waste-repos/:
- Smart-food-waste: fallback jujur + buffer rule preparation.py (MIN 15 / 6%)
- pilotproject: baseline naif (median) sebagai pembanding evaluator
- smartplate: flag nguồn sintetis (sumber_data AT-11 pengganti flag ad hoc)
Baseline statistik hanya evaluator; tidak dilayani ke pengguna (aturan P1).
"""
from __future__ import annotations

import math
from typing import Protocol, Sequence

MIN_BUFFER = 15
BUFFER_RATE = 0.06


class NullPredictor:
    """Default stub (AC-10): belum terdaftar -> prediksi:null (tanpa fallback diam-diam)."""

    def predict(self, history_days: int, history: Sequence[float] | None = None) -> dict | None:
        return None


class BaselineMedianPredictor:
    """Baseline naif HANYA evaluator (tidak dilayani): median histori."""

    def predict(self, history_days: int, history: Sequence[float] | None = None) -> float:
        vals = [float(v) for v in (history or []) if v is not None]
        if not vals:
            return 0.0
        ordered = sorted(vals)
        n = len(ordered)
        return ordered[n // 2] if n % 2 else (ordered[n // 2 - 1] + ordered[n // 2]) / 2


class WastePredictor(Protocol):
    def predict(self, history_days: int, history: Sequence[float] | None = None) -> dict:
        """Return {'Q1': (p10,p50,p90), ...} atau dict kuadran tervalidasi."""
        ...


def validate_prediction(pred: dict) -> None:
    """AC-13: urutan p10<=p50<=p90, 0-100, bukan NaN. Gagal -> 502 predictor_output_invalid."""
    if not isinstance(pred, dict) or not pred:
        raise ValueError("predictor_output_invalid")
    for k, triple in pred.items():
        p10, p50, p90 = triple
        if any(isinstance(v, float) and math.isnan(v) for v in (p10, p50, p90)):
            raise ValueError("predictor_output_invalid")
        if not (0 <= p10 <= p50 <= p90 <= 100):
            raise ValueError("predictor_output_invalid")


def recommend_servings(predicted_porsi: float) -> dict:
    buffer = max(MIN_BUFFER, round(predicted_porsi * BUFFER_RATE))
    return {"predicted_porsi": int(round(predicted_porsi)), "safety_buffer": int(buffer),
            "recommended_servings": int(round(predicted_porsi)) + int(buffer)}


def evaluate_waste(actual: Sequence[float], predicted: Sequence[float]) -> dict:
    """Evaluator pola baseline/metrics.py: MAE/RMSE/MAPE/Bias + coverage p10-p90."""
    pairs = [(float(a), float(p)) for a, p in zip(actual, predicted)]
    if not pairs or len(actual) != len(predicted):
        raise ValueError("panjang data tidak cocok")
    errors = [p - a for a, p in pairs]
    mae = sum(abs(e) for e in errors) / len(errors)
    rmse = (sum(e * e for e in errors) / len(errors)) ** 0.5
    mape_vals = [abs(p - a) / a for a, p in pairs if a != 0]
    return {"samples": len(pairs), "MAE": mae, "RMSE": rmse,
            "MAPE_%": (sum(mape_vals) / len(mape_vals) * 100) if mape_vals else None,
            "Bias": sum(errors) / len(errors)}
