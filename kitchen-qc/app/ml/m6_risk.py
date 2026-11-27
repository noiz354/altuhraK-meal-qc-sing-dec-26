"""M6 — skor risiko transparan untuk prioritas inspeksi.

Bobot placeholder dari config (D37); setiap komponen dikembalikan supaya bisa
dibaca manusia (P4).
"""
from __future__ import annotations

from app import config

from app.ml.types import RiskFeatures, RiskScore


FIELDS = {"porsi_z": "porsi_z", "suhu": "suhu_violations",
          "aduan": "aduan_cluster", "audit": "audit_fail"}


def score(features: RiskFeatures) -> RiskScore:
    components = tuple(
        (name, config.RISK_WEIGHTS.get(name, 0.0) * getattr(features, attr))
        for name, attr in FIELDS.items())
    return RiskScore(total=sum(value for _, value in components), components=components)
