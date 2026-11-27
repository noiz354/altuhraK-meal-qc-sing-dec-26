"""Arize Phoenix — observability & eval untuk Meal QC (ADR-0009, F10 FR-3).

Pola Phoenix 22 (terverifikasi di .venv):
- Tracing: ``phoenix.otel.register(endpoint, project_name)`` -> tracer OpenTelemetry
  global (OpenInference). Manifest di 3 level: project -> dataset -> experiment.
- Evaluator: subclass ``Evaluator`` dengan ``input_schema`` Pydantic, return
  ``list[Score]`` (satu Score per metrik, bukan Score tunggal).
- Dataset/Experiment: ``phoenix.client.Client`` (datasets.create_dataset,
  experiments.create / run_experiment / log_evaluation) — sinkronisasi ke server.
- Kode eval murni tanpa LLM (judge) tetap wajib sebelum rilis hanya berisi
  metrik kode (recall@5/MRR/faithfulness-didukung) — LLM judge opsional sesudahnya.

Semua fungsi fail-open bila phoenix tidak terpasang / server tidak terjangkau:
tidak boleh menjatuhkan jalur utama (P6).
"""
from __future__ import annotations

import os

from app import config


def _phoenix_available() -> bool:
    try:
        import phoenix  # noqa: F401
        return True
    except ImportError:
        return False


def init_tracing(project: str | None = None, endpoint: str | None = None) -> bool:
    """Daftarkan tracer Phoenix global. Return True bila berhasil didaftarkan."""
    if not _phoenix_available():
        return False
    from phoenix.otel import register
    register(
        endpoint=endpoint or config.PHOENIX_COLLECTOR_ENDPOINT or None,
        project_name=project or config.PHOENIX_PROJECT_NAME,
        batch=True,
        verbose=False,
    )
    return True


def span(name: str, attributes: dict | None = None):
    """Context manager span; fallback no-op bila tracing tidak diinisialisasi."""
    import contextlib
    try:
        import opentelemetry.trace as ot
        tracer = ot.get_tracer(config.OTEL_SERVICE_NAME)
        return tracer.start_as_current_span(name, attributes=attributes or {})
    except Exception:
        return contextlib.nullcontext()


# --- Evaluator kode (tanpa LLM judge) ---

def _recall_at5(expected: list[str], retrieved: list[str]) -> float:
    if not expected:
        return 1.0 if not retrieved[:5] else 0.0
    return len([d for d in retrieved[:5] if d in expected]) / len(expected)


def _mrr(expected: list[str], retrieved: list[str]) -> float:
    hits = [d for d in retrieved[:5] if d in expected]
    return (1.0 / (retrieved[:5].index(hits[0]) + 1)) if hits else 0.0


def _faithfulness_claims(claims: list[bool]) -> float:
    return (sum(1 for c in claims if c) / len(claims)) if claims else 0.0


def make_code_evaluators():
    """Evaluator kode recall@5 / MRR / faithfulness (F10 FR-3) untuk Phoenix."""
    from phoenix.evals import Evaluator, Score
    from pydantic import BaseModel

    class CopilotInput(BaseModel):
        expected: list[str]
        retrieved: list[str]
        claims: list[bool]

    class CodeEvaluator(Evaluator):
        """Satu evaluator memproduksi tiga Score per baris (recall@5, MRR, faithfulness)."""

        def _evaluate(self, eval_input) -> list[Score]:
            data = eval_input if isinstance(eval_input, dict) else eval_input.model_dump()
            exp, got, claims = data["expected"], data["retrieved"], data.get("claims", [])
            return [
                Score(name="recall@5", score=float(_recall_at5(exp, got)),
                      label="recall@5", explanation="hits/label", kind="code"),
                Score(name="mrr", score=float(_mrr(exp, got)),
                      label="mrr", explanation="reciprocal rank", kind="code"),
                Score(name="faithfulness", score=float(_faithfulness_claims(claims)),
                      label="faithfulness", explanation="claims supported", kind="code"),
            ]

    return [CodeEvaluator(name="copilot-code", kind="code", direction="maximize",
                           input_schema=CopilotInput)]


def run_local_eval(rows: list[dict]) -> dict:
    """Eval lokal tanpa server Phoenix (dipakai test + mode offline).

    rows[i] = {"expected": [...], "retrieved": [...], "claims": [bool,...]}
    Return rata-rata metrik + counts (fail-open: server tidak dibutuhkan).
    """
    if not rows:
        raise ValueError("suite kosong")
    metrics = {"recall@5": [], "mrr": [], "faithfulness": []}
    for row in rows:
        exp, got, claims = row["expected"], row["retrieved"], row.get("claims", [])
        metrics["recall@5"].append(_recall_at5(exp, got))
        metrics["mrr"].append(_mrr(exp, got))
        metrics["faithfulness"].append(_faithfulness_claims(claims))
    return {k: sum(v) / len(v) for k, v in metrics.items()} | {"cases": len(rows)}


# --- Dataset & Experiment sinkronisasi (butuh server Phoenix) ---

def sync_dataset(name: str, rows: list[dict]) -> str | None:
    """Upload dataset ke server Phoenix. Return dataset_id atau None bila gagal."""
    if not _phoenix_available() or not config.PHOENIX_COLLECTOR_ENDPOINT:
        return None
    from phoenix.client import Client
    client = Client(base_url=config.PHOENIX_COLLECTOR_ENDPOINT,
                    api_key=config.PHOENIX_API_KEY or None)
    dataset = client.datasets.create_dataset(name=name, examples=rows)
    return getattr(dataset, "id", None) or getattr(dataset, "name", None)


def run_experiment(name: str, dataset_id: str) -> str | None:
    """Jalankan experiment di Phoenix (evaluator kode). Return experiment_id atau None."""
    if not _phoenix_available() or not config.PHOENIX_COLLECTOR_ENDPOINT:
        return None
    from phoenix.client import Client
    client = Client(base_url=config.PHOENIX_COLLECTOR_ENDPOINT,
                    api_key=config.PHOENIX_API_KEY or None)
    experiment = client.experiments.create(
        name=name,
        dataset_id=dataset_id,
        evaluators=make_code_evaluators(),
    )
    return getattr(experiment, "id", None)
