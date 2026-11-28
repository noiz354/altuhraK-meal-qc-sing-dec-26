"""Kontrak AI-first A1-A5 (AI-FIRST-GAP-ANALYSIS-SELLABLE.md §2).

Setiap hasil AI yang masuk produk WAJIB lewat kontrak ini sebelum boleh
ditampilkan sebagai keputusan: confidence (A1) + evidence (A2) adalah gerbang
ganda; di bawah ambang -> needs_review untuk manusia 2-tap (A3). Audit (A4)
dicatat pemanggil via field model/prompt_version/latency_ms.
"""
from dataclasses import dataclass, field

DEFAULT_THRESHOLD = 0.70  # OPEN-QUESTION: kalibrasi per fitur (D2 dst.) sebelum pilot berbayar


@dataclass(frozen=True)
class AiResult:
    verdict: str                      # PASS | WARN | FAIL | label fitur lain
    confidence: float                 # 0..1 (A1)
    evidence: tuple[str, ...] = ()    # uri foto / chunk_id / baris data (A2)
    model: str = ""                   # A4: model id provider terdaftar persis (P1)
    prompt_version: str = ""          # A4: versi prompt agar drift bisa dilacak (A5)
    latency_ms: int = 0               # A4/F10 metering biaya & p95

    def gate(self, threshold: float = DEFAULT_THRESHOLD) -> str:
        """Kembalikan 'auto' | 'needs_review' (A1+A2). Tanpa evidence tidak pernah auto."""
        if not self.evidence:
            return "needs_review"     # A2: output tanpa bukti tidak boleh lolos
        return "auto" if self.confidence >= threshold else "needs_review"
