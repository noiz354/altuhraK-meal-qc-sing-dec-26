from app.ml.m8_eval import release_gate, run_suite
from app.ml.types import EvalCase

CASES = [EvalCase("c1", ("a", "b")), EvalCase("c2", ("c",))]
RETRIEVED = {"c1": ["x", "a", "b"], "c2": ["x", "y"]}


def test_suite_metrics_are_exact():
    report = run_suite(CASES, lambda case: RETRIEVED[case.case_id])
    assert report.cases == 2
    assert report.recall_at5 == 0.5
    assert report.mrr == 0.25


def test_release_gate_blocks_large_drop():
    assert release_gate(0.80, 0.74) == "BLOCKED"


def test_release_gate_passes_small_drop_and_edge():
    assert release_gate(0.80, 0.77) == "PASS"
    assert release_gate(0.80, 0.75) == "PASS"
