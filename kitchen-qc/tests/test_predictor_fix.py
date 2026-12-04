"""TDD perbaikan prediktor (temuan doubt-driven 2026-12-03).

Seam: HTTP publik via TestClient (pola test_o01_panel.py) — bukan unit internal.
Satu slice per siklus: test merah dulu, implementasi minimal menyusul.
"""
import app.config as cfg
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _batch(client):
    r = client.post("/v1/batches", headers=_c(client), json={
        "sppg_id": "SPPG-001", "school_id": "SCH-001", "tanggal": "2026-11-28", "porsi": 310})
    assert r.status_code == 201, r.text
    bid = r.json()["batch_id"]
    client.post(f"/v1/batches/{bid}/transitions", headers=_c(client),
                json={"to": "diterima", "idempotency_key": "idem-predfix-1"})
    return bid


def _enabled_app(**kw):
    app = create_app(**kw)
    app.state.waste_predictor_enabled = True
    return app


def test_predfix_s1_id_tanpa_objek_histori_kurang_tetap_belum_terdaftar():
    """S1 RED: ID terisi + objek None + histori < 7 hari.

    Perilaku kini (salah): cek histori (5027) sebelum cek objek (5030)
    → `riwayat_kurang`, menyiratkan prediktor terdaftar padahal objek None.
    Ekspektasi: objek-None selalu `prediktor_belum_terdaftar` lebih dulu.
    """
    old = cfg.WASTE_PREDICTOR_ID
    cfg.WASTE_PREDICTOR_ID = "label-tanpa-objek"
    try:
        c = TestClient(_enabled_app())
        bid = _batch(c)
        r = c.get(f"/v1/batches/{bid}/waste-prediction", headers=_c(c))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["prediksi"] is None
        assert body["alasan_prediksi_null"] == "prediktor_belum_terdaftar", body
    finally:
        cfg.WASTE_PREDICTOR_ID = old
