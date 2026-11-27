"""Eval precheck F01 terhadap golden set 20 kasus (P5: nilai eksak).

Label bersifat objektif: foto dapur asli = ok, foto bokeh/negatif = retake.
"""
import json
from pathlib import Path

from app.ml.m1_vision_qc import precheck

ROOT = Path(__file__).resolve().parents[2]
CASES = Path(__file__).parent / "golden" / "f01_precheck.jsonl"


def test_golden_accuracy_at_least_18_of_20():
    cases = [json.loads(line) for line in CASES.read_text().splitlines() if line.strip()]
    correct, misses = 0, []
    for case in cases:
        pre = precheck((ROOT / case["path"]).read_bytes())
        got = "ok" if pre.ok else "retake"
        if got == case["expect"]:
            correct += 1
        else:
            misses.append(f"{case['path']} expect={case['expect']} got={got}")
    assert correct >= 18, misses
