from app.ml.m6_risk import score
from app.ml.types import RiskFeatures


def test_zero_features_give_zero_score():
    result = score(RiskFeatures())
    assert result.total == 0.0
    assert dict(result.components) == {"porsi_z": 0.0, "suhu": 0.0, "aduan": 0.0, "audit": 0.0}


def test_single_signal_uses_its_weight():
    result = score(RiskFeatures(suhu_violations=1.0))
    assert result.total == 1.0
    assert dict(result.components)["suhu"] == 1.0
    assert dict(result.components)["porsi_z"] == 0.0
