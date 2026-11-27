"""M4 — validasi menu deterministik + solver kecil.

Gizi dan biaya dihitung dari angka per 100 g (bukan teks LLM). Solver sengaja
brute-force 0..3 porsi per item; cukup untuk scaffold, bukan CP-SAT.
"""
from __future__ import annotations

import itertools
from typing import Sequence

from app.ml.types import MenuConstraints, MenuEntry, MenuItem, MenuPlan

KCAL_LOW = "kalori di bawah minimum"
KCAL_HIGH = "kalori di atas maksimum"
PROTEIN_LOW = "protein di bawah minimum"
BUDGET_HIGH = "biaya di atas anggaran"
EMPTY = "menu kosong"
MAX_ITEMS = 6  # shortcut: enumerasi 4^n; pindah ke CP-SAT bila item > 6


def _allergen_message(name: str) -> str:
    return f"alergen terlarang: {name}"


def validate(plan: MenuPlan, constraints: MenuConstraints) -> list[str]:
    if not plan.entries:
        return [EMPTY]
    kcal = sum(e.item.kcal_per_100g * e.qty_g / 100 for e in plan.entries)
    protein = sum(e.item.protein_per_100g * e.qty_g / 100 for e in plan.entries)
    cost = sum(e.item.price_per_100g * e.qty_g / 100 for e in plan.entries)
    reasons = []
    if kcal < constraints.kcal_min:
        reasons.append(KCAL_LOW)
    if kcal > constraints.kcal_max:
        reasons.append(KCAL_HIGH)
    if protein < constraints.protein_min:
        reasons.append(PROTEIN_LOW)
    if cost > constraints.budget_max:
        reasons.append(BUDGET_HIGH)
    for entry in plan.entries:
        for allergen in entry.item.allergens:
            if allergen in constraints.forbidden_allergens:
                reasons.append(_allergen_message(allergen))
    return reasons


def solve(items: Sequence[MenuItem], constraints: MenuConstraints) -> MenuPlan | None:
    if len(items) > MAX_ITEMS:
        raise ValueError("terlalu banyak item untuk solver scaffold")
    for portions in itertools.product(range(4), repeat=len(items)):
        if not any(portions):
            continue
        plan = MenuPlan(entries=tuple(
            MenuEntry(item=item, qty_g=100.0 * n) for item, n in zip(items, portions) if n))
        if not validate(plan, constraints):
            return plan
    return None
