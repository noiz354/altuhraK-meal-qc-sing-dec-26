"""F14/F15/F19/F21 (AT-12 AC-3) — direkonstruksi 2026-11-30.

File sumber test_api_f14_f15_f19_f21.py tidak ada di repo (hanya __pycache__).
Rekonstruksi dari .pyc: test_f19_supplier_eval_tambah_dan_list memanggil
/v1/suppliers/SUP-01/evals. Cakupan F14/F15/F21 sudah teruji di
test_api_layar_backend.py — file ini khusus F19 (kontrak AC-1/AC-3).
"""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _h():
    return {"X-Api-Key": config.QC_API_KEY}


def test_f19_supplier_eval_tambah_dan_list():
    h = _h()
    with TestClient(create_app()) as c:
        r = c.post("/v1/suppliers/SUP-01/evals", headers=h, json={
            "supplier_id": "SUP-01", "hasil": "bersih", "catatan": "rekonstruksi pyc"})
        assert r.status_code == 201, r.text
        assert r.json()["observasi"]["basis"] == "observasi"
        r = c.get("/v1/suppliers/SUP-01/evals", headers=h)
        assert r.status_code == 200, r.text
        body = r.json()
        assert any(i["hasil"] == "bersih" for i in body["items"])
        assert body["observasi"]["basis"] == "observasi"
        # 1 riwayat < SUPPLIER_MIN_ROWS → insufficient_data (bukan skor rendah)
        assert body["observasi"]["status"] == "insufficient_data"
        assert body["observasi"]["skor"] is None
