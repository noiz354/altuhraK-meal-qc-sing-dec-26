from app.ml.m4_menu import BUDGET_HIGH, KCAL_LOW, PROTEIN_LOW, _allergen_message, solve, validate
from app.ml.types import MenuConstraints, MenuEntry, MenuItem, MenuPlan

A = MenuItem("A", kcal_per_100g=200, protein_per_100g=10, price_per_100g=1000)
B = MenuItem("B", kcal_per_100g=150, protein_per_100g=5, price_per_100g=500,
             allergens=("kacang",))
CONS = MenuConstraints(kcal_min=300, kcal_max=400, protein_min=15, budget_max=2000,
                       forbidden_allergens=("kacang",))


def _plan(*entries):
    return MenuPlan(entries=tuple(MenuEntry(item, qty) for item, qty in entries))


def test_valid_plan_has_no_reasons():
    assert validate(_plan((A, 200)), CONS) == []


def test_low_kcal_and_protein_are_reported():
    assert validate(_plan((A, 100)), CONS) == [KCAL_LOW, PROTEIN_LOW]


def test_forbidden_allergen_is_reported():
    reasons = validate(_plan((B, 200)), CONS)
    assert _allergen_message("kacang") in reasons


def test_budget_is_enforced():
    strict = MenuConstraints(kcal_min=300, kcal_max=400, protein_min=15, budget_max=1500)
    assert BUDGET_HIGH in validate(_plan((A, 200)), strict)


def test_solve_returns_valid_plan_without_forbidden_item():
    plan = solve([A, B], CONS)
    assert plan is not None
    assert validate(plan, CONS) == []
    assert [e.item.name for e in plan.entries] == ["A"]
    assert plan.entries[0].qty_g == 200


def test_solve_returns_none_when_impossible():
    impossible = MenuConstraints(kcal_min=300, kcal_max=400, protein_min=50, budget_max=2000)
    assert solve([A, B], impossible) is None
