"""M3 — triage aduan + klaster gejala (deteksi dini wabah).

Klaster murni deterministik; klasifikasi teks lewat client (P1).
"""
from __future__ import annotations

from typing import Protocol, Sequence

from app.ai_contract import AiResult

from app.ml.types import Cluster

SIMILARITY_MIN = 0.90  # OPEN-QUESTION (D37)


class TriageClient(Protocol):
    def classify(self, complaint: str, prompt_version: str) -> AiResult: ...


def _cosine(a: Sequence[float], b: Sequence[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    return 0.0 if na == 0 or nb == 0 else dot / (na * nb)


def cluster(items: Sequence[tuple[float, Sequence[float]]], window_hours: float) -> list[Cluster]:
    """items = (jam, vektor). Satu klaster bila jam masih dalam jendela dan mirip ke anggota pertama."""
    ordered = sorted(enumerate(items), key=lambda pair: pair[1][0])
    groups: list[list[int]] = []
    for idx, (hour, vec) in ordered:
        for group in groups:
            first_idx = group[0]
            first_hour, first_vec = items[first_idx]
            if hour - first_hour <= window_hours and _cosine(vec, first_vec) >= SIMILARITY_MIN:
                group.append(idx)
                break
        else:
            groups.append([idx])
    return [Cluster(members=tuple(g)) for g in groups]


def classify(client: TriageClient, complaint: str, *, prompt_version: str) -> AiResult:
    return client.classify(complaint, prompt_version)
