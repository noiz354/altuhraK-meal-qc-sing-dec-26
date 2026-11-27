"""Tipe data bersama scaffold ML (M1-M8). Tanpa I/O, tanpa model."""
from dataclasses import dataclass


@dataclass(frozen=True)
class PrecheckResult:
    ok: bool
    reasons: tuple[str, ...] = ()
    dhash: int = 0


@dataclass(frozen=True)
class Chunk:
    chunk_id: str
    text: str
    start: int


@dataclass(frozen=True)
class Cluster:
    members: tuple[int, ...]


@dataclass(frozen=True)
class MenuItem:
    name: str
    kcal_per_100g: float
    protein_per_100g: float
    price_per_100g: float
    allergens: tuple[str, ...] = ()


@dataclass(frozen=True)
class MenuEntry:
    item: MenuItem
    qty_g: float


@dataclass(frozen=True)
class MenuPlan:
    entries: tuple[MenuEntry, ...]


@dataclass(frozen=True)
class MenuConstraints:
    kcal_min: float
    kcal_max: float
    protein_min: float
    budget_max: float
    forbidden_allergens: tuple[str, ...] = ()


@dataclass(frozen=True)
class RiskFeatures:
    porsi_z: float = 0.0
    suhu_violations: float = 0.0
    aduan_cluster: float = 0.0
    audit_fail: float = 0.0


@dataclass(frozen=True)
class RiskScore:
    total: float
    components: tuple[tuple[str, float], ...]


@dataclass(frozen=True)
class EvalCase:
    case_id: str
    relevant: tuple[str, ...]


@dataclass(frozen=True)
class EvalReport:
    recall_at5: float
    mrr: float
    cases: int


@dataclass(frozen=True)
class EvalWithFaithfulness:
    report: EvalReport
    faithfulness: float          # 0..1, proporsi klaim didukung sitasi (F10 FR-3)
    release_gate: str            # PASS | BLOCKED (MRR turun > 0,05 -> BLOCKED)
