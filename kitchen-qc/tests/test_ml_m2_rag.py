from app.ai_contract import AiResult
from app.ml.m2_rag import answer, chunk, retrieve
from app.ml.types import Chunk


class FakeEmbed:
    def embed(self, texts):
        return [[1.0, 0.0] if "porsi" in text else [0.0, 1.0] for text in texts]


class FakeAnswer:
    def answer(self, query, contexts, prompt_version):
        return AiResult("WARN", 0.85, (f"chunk:{len(contexts)}",), "m", prompt_version)


def test_chunk_boundaries_are_exact():
    chunks = chunk("a" * 100, 30, 5)
    assert [c.chunk_id for c in chunks] == ["c0", "c25", "c50", "c75"]
    assert [len(c.text) for c in chunks] == [30, 30, 30, 25]


def test_retrieve_orders_by_cosine_then_id():
    chunks = [Chunk("c0", "porsi kurang", 0), Chunk("c1", "suhu ayam", 10),
              Chunk("c2", "porsi lebih", 20)]
    top = retrieve(FakeEmbed(), "porsi", chunks, k=2)
    assert [c.chunk_id for c in top] == ["c0", "c2"]


def test_answer_without_context_is_needs_review():
    result = answer(FakeAnswer(), "porsi?", [], prompt_version="v1")
    assert result.verdict == "tidak ditemukan di SOP"
    assert result.evidence == ()
    assert result.gate() == "needs_review"


def test_answer_with_context_keeps_evidence():
    chunks = [Chunk("c0", "porsi 200g", 0)]
    result = answer(FakeAnswer(), "porsi?", chunks, prompt_version="v1")
    assert result.evidence == ("chunk:1",)
    assert result.gate() == "auto"
