from app.ml.m7_coldchain import hot_holding_ok, minutes_to_threshold, newton_predict


def test_newton_predict_cools_toward_ambient():
    predicted = newton_predict(30, 20, ambient=5, minutes=10)
    assert 5.0 < predicted < 6.0


def test_minutes_to_threshold_is_positive():
    minutes = minutes_to_threshold(30, 20, ambient=5, threshold=10)
    assert minutes is not None
    assert abs(minutes - 2.15) < 0.01


def test_minutes_to_threshold_none_when_direction_is_wrong():
    assert minutes_to_threshold(30, 20, ambient=5, threshold=40) is None


def test_hot_holding_uses_existing_config_threshold():
    assert hot_holding_ok(60.0) is True
    assert hot_holding_ok(59.9) is False
