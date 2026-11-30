"""Golden F19 (AT-12 AC-3) — direkonstruksi 2026-11-30.

File sumber test_golden_f12_f30.py dan test_api_f14_f15_f19_f21.py tidak ada
di repo (hanya __pycache__ .pyc). Rekonstruksi dari .pyc yang masih ada:

- test_golden_f19_supplier_eval_enum: baca golden/f19_supplier_evals.jsonl
  (f19_supplier_evals.jsonl) + "/v1/suppliers/" + expect_supplier.
- test_f19_supplier_eval_tambah_dan_list: POST lalu GET
  /v1/suppliers/SUP-01/evals.

Golden set : tests/golden/f19_supplier_evals.jsonl (8 kasus).
"""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from app import config
from app.api import create_app
from app.ml.m_supplier import build_observation

CASES = Path(__file__).parent / "golden" / "f19_supplier_evals.jsonl"


def _h():
    return {"X-Api-Key": config.QC_API_KEY}


def _load():
    return [json.loads(line) for line in CASES.read_text().splitlines() if line.strip()]


def test_golden_f19_supplier_eval_enum():
    h = _h()
    with TestClient(create_app()) as c:
        for case in _load():
            r = c.post(f"/v1/suppliers/{case['supplier_id']}/evals", headers=h, json={
                "supplier_id": case["supplier_id"], "hasil": case["hasil"],
                "catatan": case.get("catatan", "")})
            assert r.status_code == 201, r.text
            assert r.json()["hasil"] == case["hasil"]
            assert "observasi" in r.json()
            assert r.json()["observasi"]["basis"] == "observasi"
            assert "vonis" not in r.json()
            assert "fraud" not in r.json()


def test_golden_f19_skor_dihasilkan_observasi():
    cases = _load()
    per_supplier: dict[str, list[dict]] = {}
    for case in cases:
        per_supplier.setdefault(case["supplier_id"], []).append(case)
    for sid, evals in per_supplier.items():
        obs = build_observation(evals)
        if len(evals) < config.SUPPLIER_MIN_ROWS:
            assert obs["status"] == "insufficient_data", (sid, obs)
        else:
            assert obs["status"] == "ok", (sid, obs)
            assert obs["basis"] == "observasi", (sid, obs)
            assert obs["skor"] is not None
            assert "vonis" not in obs and "fraud" not in obs


def test_f19_supplier_eval_tambah_dan_list():
    h = _h()
    with TestClient(create_app()) as c:
        r = c.post("/v1/suppliers/SUP-01/evals", headers=h, json={
            "supplier_id": "SUP-01", "hasil": "bersih", "catatan": "golden tambah"})
        assert r.status_code == 201, r.text
        r = c.get("/v1/suppliers/SUP-01/evals", headers=h)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["items"] and body["items"][0]["hasil"] == "bersih"
        assert body["observasi"]["basis"] == "observasi"
        # SUP-01 di golden punya 3 riwayat + 1 ini = 4 < 10 → insufficient_data
        assert body["observasi"]["status"] == "insufficient_data"
