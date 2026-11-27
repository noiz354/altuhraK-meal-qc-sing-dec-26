"""Arize Phoenix — evaluator kode (recall@5/MRR/faithfulness) + tracing lokal."""
from app import phoenix_eval


def test_run_local_eval_metrics_exact():
    rows = [
        {"expected": ["a", "b"], "retrieved": ["x", "a", "b"], "claims": [True, True]},
        {"expected": ["c"], "retrieved": ["x", "y"], "claims": [False]},
    ]
    metrics = phoenix_eval.run_local_eval(rows)
    assert metrics["cases"] == 2
    assert metrics["recall@5"] == 0.5
    assert metrics["mrr"] == 0.25
    assert metrics["faithfulness"] == 0.5


def test_run_local_eval_empty_raises():
    try:
        phoenix_eval.run_local_eval([])
    except ValueError:
        pass
    else:
        raise AssertionError("harus ValueError")


def test_make_code_evaluators_names():
    evaluators = phoenix_eval.make_code_evaluators()
    assert len(evaluators) == 1
    assert evaluators[0].name == "copilot-code"


def test_phoenix_evaluate_dataframe_integration():
    """Uji integrasi Phoenix evaluate_dataframe dengan evaluator kode (tanpa server)."""
    import pandas as pd
    from phoenix.evals import evaluate_dataframe

    rows = [
        {"expected": ["a", "b"], "retrieved": ["x", "a", "b"], "claims": [True, True]},
        {"expected": ["c"], "retrieved": ["x", "y"], "claims": [False]},
    ]
    df = pd.DataFrame(rows)
    evaluators = phoenix_eval.make_code_evaluators()
    result = evaluate_dataframe(dataframe=df, evaluators=evaluators, hide_tqdm_bar=True)
    details = result["copilot-code_execution_details"]
    statuses = [d["status"] for d in details]
    assert statuses == ["COMPLETED", "COMPLETED"]
    # Skor per metrik sebagai kolom terpisah (Phoenix 22): recall@5_score, mrr_score, faithfulness_score
    rec = [s["score"] if isinstance(s, dict) else s.score for s in result["recall@5_score"]]
    mrr = [s["score"] if isinstance(s, dict) else s.score for s in result["mrr_score"]]
    faith = [s["score"] if isinstance(s, dict) else s.score for s in result["faithfulness_score"]]
    assert rec == [1.0, 0.0]
    assert mrr == [0.5, 0.0]
    assert faith == [1.0, 0.0]
