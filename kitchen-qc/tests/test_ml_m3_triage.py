from app.ai_contract import AiResult
from app.ml.m3_triage import classify, cluster


class FakeTriage:
    def classify(self, complaint, prompt_version):
        return AiResult("WARN", 0.8, ("ticket:1",), "m", prompt_version)


def test_cluster_groups_within_window():
    items = [(1.0, [1.0, 0.0]), (2.0, [1.0, 0.05]), (3.0, [1.0, 0.0])]
    groups = cluster(items, window_hours=24)
    assert [g.members for g in groups] == [(0, 1, 2)]


def test_cluster_splits_outside_window():
    items = [(1.0, [1.0, 0.0]), (2.0, [1.0, 0.05]), (3.0, [1.0, 0.0]), (48.0, [0.0, 1.0])]
    groups = cluster(items, window_hours=24)
    assert [g.members for g in groups] == [(0, 1, 2), (3,)]


def test_classify_passes_through():
    result = classify(FakeTriage(), "anak mual setelah makan", prompt_version="v1")
    assert result.verdict == "WARN"
    assert result.gate() == "auto"
