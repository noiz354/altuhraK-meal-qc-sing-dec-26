"""P3 router (F10 FR-2) + P4 cache (F10 FR-1) + P5 eval (F10 FR-3, ADR-0009)."""
from app.ml import p3_router, p4_cache, p5_eval
from app.ml.types import EvalCase


class FakeChat:
    def __init__(self, reply):
        self.reply = reply
        self.api_key = "k"
        self.base_url = "https://example.test/v1"

        from types import SimpleNamespace

        self._client = SimpleNamespace(_transport=SimpleNamespace(), _sleep=lambda s: None)

    def chat(self, system, user):
        return self.reply


def test_router_classifies_simple_and_complex():
    assert p3_router.classify(FakeChat("simple"), "berapa jam nasi matang?") == "simple"
    assert p3_router.classify(FakeChat("complex"), "bandingkan menu A BMS ini vs lalu") == "complex"


def test_router_keeps_default_on_failure():
    class Boom:
        def chat(self, s, u):
            from app.adapters.llm_chat import RouterError
            raise RouterError("down")

    assert p3_router.classify(Boom(), "x") == "complex"


def test_model_for_kind(monkeypatch):
    # Model kini dari konfigurasi/provider terdaftar; test menyetelnya eksplisit.
    from app import config
    monkeypatch.setattr(config, "ROUTER_SIMPLE_MODEL", "m-simple")
    monkeypatch.setattr(config, "ROUTER_COMPLEX_MODEL", "m-complex")
    assert p3_router.model_for("simple") == "m-simple"
    assert p3_router.model_for("complex") == "m-complex"
    assert p3_router.model_for("unknown") == p3_router.model_for("complex")


def test_cache_context_hash_stable():
    assert p4_cache.context_hash("sppg-1", "v1") == p4_cache.context_hash("sppg-1", "v1")
    assert p4_cache.context_hash("sppg-1", "v1") != p4_cache.context_hash("sppg-2", "v1")


def test_eval_faithfulness_exact():
    assert p5_eval.faithfulness([True, True, False]) == 2 / 3
    assert p5_eval.faithfulness([]) == 0.0


def test_eval_run_and_gate_blocks():
    cases = [EvalCase("c1", ("a", "b")), EvalCase("c2", ("c",))]
    RET = {"c1": ["x", "a", "b"], "c2": ["x", "y"]}
    out = p5_eval.run_and_gate(cases, lambda c: RET[c.case_id], [True], prev_mrr=0.80)
    assert out.report.cases == 2
    assert abs(out.faithfulness - 1.0) < 1e-9
    assert out.release_gate == "BLOCKED"  # 0.80 -> 0.25 turun > 0,05


def test_eval_run_and_gate_passes_small_drop():
    cases = [EvalCase("c1", ("a",))]
    out = p5_eval.run_and_gate(cases, lambda c: ["a"], [True], prev_mrr=0.80)
    assert out.release_gate == "PASS"
