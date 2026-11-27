from datetime import date, timedelta

from app.ml.m5_forecast import baseline, mape


def test_baseline_is_median_of_same_weekday():
    monday = date(2026, 11, 16)
    history = [(monday - timedelta(weeks=i), value)
               for i, value in enumerate([100, 110, 120, 130])]
    assert baseline(history, monday + timedelta(weeks=1)) == 115.0


def test_baseline_without_history_is_zero():
    assert baseline([], date(2026, 11, 23)) == 0.0


def test_mape_is_exact():
    assert mape([100, 100], [110, 90]) == 0.1
