"""M8 — eval suite RAG + release gate (F10 FR-3).

Evaluator di-inject; gate memakai 0,05 dari spec F10, bukan angka riset baru.
"""
from __future__ import annotations

from typing import Callable, Sequence

from app import config

from app.ml.types import EvalCase, EvalReport

Retriever = Callable[[EvalCase], Sequence[str]]


def run_suite(cases: Sequence[EvalCase], evaluator: Retriever, k: int = 5) -> EvalReport:
    if not cases:
        raise ValueError("suite kosong")
    recall_sum = 0.0
    rr_sum = 0.0
    for case in cases:
        retrieved = list(evaluator(case))[:k]
        hits = [doc for doc in retrieved if doc in case.relevant]
        recall_sum += len(hits) / len(case.relevant)
        rr_sum += 1.0 / (retrieved.index(hits[0]) + 1) if hits else 0.0
    return EvalReport(recall_at5=recall_sum / len(cases), mrr=rr_sum / len(cases),
                      cases=len(cases))


def release_gate(prev_mrr: float, cur_mrr: float,
                 max_drop: float | None = None) -> str:
    limit = config.EVAL_MRR_DROP_MAX if max_drop is None else max_drop
    # +1e-9: 0,80-0,75 = 0,050000000000000044 di float, bukan pelanggaran spec.
    return "BLOCKED" if prev_mrr - cur_mrr > limit + 1e-9 else "PASS"
