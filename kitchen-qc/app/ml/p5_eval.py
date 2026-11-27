"""P5 — Tambah faithfulness + gate rilis ke eval RAG (F10 FR-3, ADR-0009).

faithfulness = proporsi klaim jawaban yang didukung sitasi (dievaluasi manual/
LLM sebelum rilis; angka ini dicatat saat eval). Gate: MRR turun > 0,05 dari
baseline -> BLOCKED (konstanta dari F10 FR-3, bukan riset baru).
"""
from __future__ import annotations

from typing import Sequence

from app import config
from app.ml.m8_eval import release_gate, run_suite
from app.ml.types import EvalCase, EvalReport, EvalWithFaithfulness

__all__ = ["EvalCase", "EvalReport", "EvalWithFaithfulness", "faithfulness",
           "run_and_gate", "release_gate", "run_suite"]


def faithfulness(claims: Sequence[bool]) -> float:
    """claims[i] True = sitasi mendukung klaim i. 0 sitasi -> 0.0 (A2)."""
    if not claims:
        return 0.0
    return sum(1 for c in claims if c) / len(claims)


def run_and_gate(cases: Sequence[EvalCase], evaluator, faith_claims: Sequence[bool],
                 prev_mrr: float) -> EvalWithFaithfulness:
    report: EvalReport = run_suite(cases, evaluator, k=5)
    gate = release_gate(prev_mrr, report.mrr)
    # faithfulness memakai klaim versi eval ini (dicatat per laporan).
    score = faithfulness(faith_claims)
    return EvalWithFaithfulness(report=report, faithfulness=score, release_gate=gate)
