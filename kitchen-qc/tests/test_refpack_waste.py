"""AT-11 Slice 2: waste jujur + prediksi (AC-13..17)."""
import psycopg
from fastapi.testclient import TestClient

from app import config, store
from app.api import create_app

H = {"X-Api-Key": config.QC_API_KEY}
NOW_CONF = 0.8


class StubPredictor:
    def __init__(self, p10, p50, p90, sumber_data="nyata", confidence=0.8):
        self.p = (p10, p50, p90)
        self.sumber_data = sumber_data
        self.confidence = confidence
        self.called = 0

    def predict(self, features):
        self.called += 1
        return {"prediksi_sisa_pct": {"p10": self.p[0], "p50": self.p[1], "p90": self.p[2]},
                "model_id": "stub-waste", "sumber_data": self.sumber_data,
                "confidence": self.confidence}


def _received_batch(c, tag="1"):
    r = c.post("/v1/batches", headers=H, json={"sppg_id": f"SPPG-RP{tag}", "school_id": f"SCH-RP{tag}",
                                                 "tanggal": "2026-11-28", "porsi": 100})
    assert r.status_code == 201, r.text
    bid = r.json()["batch_id"]
    r = c.post(f"/v1/batches/{bid}/transitions",
               headers={**H, "Idempotency-Key": f"rp-waste-{tag}-0001"},
               json={"to": "diterima", "idempotency_key": f"rp-waste-{tag}-0001"})
    assert r.status_code == 200, r.text
    return bid


def test_refpack_waste_prediction_contract():
    stub = StubPredictor(10, 30, 50)
    c = TestClient(create_app(waste_predictor=stub))
    bid = _received_batch(c, "c1")
    r = c.get(f"/v1/batches/{bid}/waste/prediction", headers=H)
    assert r.status_code == 200, r.text
    card = r.json()["prediksi"]
    assert card["prediksi_sisa_pct"] == {"p10": 10, "p50": 30, "p90": 50}
    assert card["kuartil"] == "Q2"  # p50=30 -> Q2
    assert card["model_id"] == "stub-waste"
    assert card["sumber_data"] == "nyata"
    assert r.json()["kartu_bukti"]["kuartil"] == "Q2"


def test_refpack_waste_no_model_null_reason():
    c = TestClient(create_app())
    bid = _received_batch(c, "c2")
    r = c.get(f"/v1/batches/{bid}/waste/prediction", headers=H)
    assert r.status_code == 200 and r.json()["prediksi"] is None
    assert r.json()["alasan"] == "model_belum_terdaftar"


def test_refpack_waste_quantile_order_invalid_null():
    stub = StubPredictor(50, 10, 90)  # p10 > p50
    c = TestClient(create_app(waste_predictor=stub))
    bid = _received_batch(c, "c3")
    r = c.get(f"/v1/batches/{bid}/waste/prediction", headers=H)
    assert r.json()["prediksi"] is None and r.json()["alasan"] == "output_model_tidak_valid"


def test_refpack_waste_prediction_card_fields():
    stub = StubPredictor(10, 30, 50, sumber_data="sintetis")
    c = TestClient(create_app(waste_predictor=stub))
    bid = _received_batch(c, "c4")
    card = c.get(f"/v1/batches/{bid}/waste/prediction", headers=H).json()["prediksi"]
    assert card["needs_review"] is True
    assert card["alasan_review"] == "sumber_data_tidak_pasti"
    assert card["verifikasi"] == "belum_diverifikasi"


def test_refpack_waste_kuartil_boundaries():
    cases = [(0, "Q1"), (24.99, "Q1"), (25, "Q2"), (50, "Q3"), (75, "Q4"), (100, "Q4")]
    for i, (p50, expected) in enumerate(cases):
        stub = StubPredictor(0, p50, 100)
        c = TestClient(create_app(waste_predictor=stub))
        bid = _received_batch(c, f"k{i}")
        card = c.get(f"/v1/batches/{bid}/waste/prediction", headers=H).json()["prediksi"]
        assert card["kuartil"] == expected, (p50, card)


def test_refpack_waste_kuartil_uses_p50():
    stub = StubPredictor(0, 10, 100)  # p10 Q1, p50 Q1, p90 Q4
    c = TestClient(create_app(waste_predictor=stub))
    bid = _received_batch(c, "k10")
    assert c.get(f"/v1/batches/{bid}/waste/prediction", headers=H).json()["prediksi"]["kuartil"] == "Q1"
    stub2 = StubPredictor(0, 80, 100)
    c2 = TestClient(create_app(waste_predictor=stub2))
    bid2 = _received_batch(c2, "k11")
    assert c.get(f"/v1/batches/{bid2}/waste/prediction", headers=H).json()["prediksi"]["kuartil"] == "Q1"


def test_refpack_waste_sumber_data_real_vs_synthetic():
    c = TestClient(create_app())
    bid = _received_batch(c, "s1")
    r = c.put(f"/v1/batches/{bid}/waste", headers=H, json={"Q1": 10, "sumber_data": "nyata"})
    assert r.status_code == 200 and r.json()["sumber_data"] == "nyata"
    bid2 = _received_batch(c, "s2")
    r2 = c.put(f"/v1/batches/{bid2}/waste", headers=H, json={"Q1": 10, "sumber_data": "sintetis"})
    assert r2.json()["sumber_data"] == "sintetis"
    assert c.get(f"/v1/batches/{bid2}/waste", headers=H).json()["sumber_data"] == "sintetis"


def test_refpack_waste_sumber_data_default_tidak_diketahui():
    c = TestClient(create_app())
    bid = _received_batch(c, "s3")
    r = c.put(f"/v1/batches/{bid}/waste", headers=H, json={"Q1": 10})
    assert r.json()["sumber_data"] == "tidak_diketahui"
    assert c.get(f"/v1/batches/{bid}/waste", headers=H).json()["sumber_data"] == "tidak_diketahui"


def test_refpack_waste_sumber_data_invalid_422():
    c = TestClient(create_app())
    bid = _received_batch(c, "s4")
    r = c.put(f"/v1/batches/{bid}/waste", headers=H, json={"Q1": 10, "sumber_data": "palsu"})
    assert r.status_code == 422 and r.json()["detail"] == "invalid_sumber_data"


def test_refpack_waste_sintetis_cannot_become_nyata_409():
    c = TestClient(create_app())
    bid = _received_batch(c, "s5")
    assert c.put(f"/v1/batches/{bid}/waste", headers=H,
                 json={"Q1": 10, "sumber_data": "sintetis"}).status_code == 200
    r = c.put(f"/v1/batches/{bid}/waste", headers=H, json={"Q1": 20, "sumber_data": "nyata"})
    assert r.status_code == 409 and r.json()["detail"] == "sumber_data_immutable"
    # data tetap sintetis
    assert c.get(f"/v1/batches/{bid}/waste", headers=H).json()["sumber_data"] == "sintetis"


def test_refpack_waste_prediction_sumber_from_model_card():
    stub = StubPredictor(10, 30, 50, sumber_data="sintetis")
    c = TestClient(create_app(waste_predictor=stub))
    bid = _received_batch(c, "s6")
    card = c.get(f"/v1/batches/{bid}/waste/prediction", headers=H).json()["prediksi"]
    assert card["sumber_data"] == "sintetis"


def test_refpack_waste_aggregation_split_by_sumber():
    c = TestClient(create_app())
    for tag, sd, val in [("a1", "nyata", 10), ("a2", "sintetis", 20), ("a3", "nyata", 30)]:
        bid = _received_batch(c, tag)
        c.put(f"/v1/batches/{bid}/waste", headers=H, json={"Q1": val, "sumber_data": sd})
    r = c.get("/v1/stats/waste-aggregation", headers=H)
    assert r.status_code == 200, r.text
    split = r.json()["per_sumber_data"]
    assert split["nyata"]["n"] == 2 and split["sintetis"]["n"] == 1
    assert split["nyata"]["rata_rata_pct"] == (10 + 30) / 2
    assert r.json()["total_nyata"] == 2
    assert "items" in r.json()  # field lama utuh


def test_refpack_waste_aggregation_empty_null_not_zero():
    c = TestClient(create_app())
    r = c.get("/v1/stats/waste-aggregation", headers=H)
    split = r.json()["per_sumber_data"]
    for k in ("nyata", "sintetis", "tidak_diketahui"):
        assert split[k]["n"] == 0 and split[k]["rata_rata_pct"] is None


def test_refpack_waste_aggregation_nyata_excludes_others():
    c = TestClient(create_app())
    bid = _received_batch(c, "a9")
    c.put(f"/v1/batches/{bid}/waste", headers=H, json={"Q1": 10, "sumber_data": "sintetis"})
    r = c.get("/v1/stats/waste-aggregation", headers=H).json()
    assert r["total_nyata"] == 0 and r["per_sumber_data"]["nyata"]["n"] == 0
    assert r["per_sumber_data"]["sintetis"]["n"] == 1


def test_refpack_waste_db_down_503(monkeypatch):
    class _DeadConn:
        def cursor(self):
            raise psycopg.OperationalError("connection refused")

        def close(self):
            pass

    monkeypatch.setattr(store, "connect", lambda *a, **k: _DeadConn())
    c = TestClient(create_app(), raise_server_exceptions=False)
    bid = _received_batch.__wrapped__ if hasattr(_received_batch, "__wrapped__") else None
    # PUT/GET waste harus 503, jangan menulis apa pun.
    r = c.put(f"/v1/batches/some/waste", headers=H, json={"Q1": 10})
    assert r.status_code == 503 and r.json()["detail"] == "db_unavailable", r.text
    r2 = c.get(f"/v1/batches/some/waste", headers=H)
    assert r2.status_code == 503 and r2.json()["detail"] == "db_unavailable", r2.text


def test_refpack_waste_prediction_db_down_503(monkeypatch):
    stub = StubPredictor(10, 30, 50)
    class _DeadConn:
        def cursor(self):
            raise psycopg.OperationalError("connection refused")

        def close(self):
            pass

    monkeypatch.setattr(store, "connect", lambda *a, **k: _DeadConn())
    c = TestClient(create_app(waste_predictor=stub), raise_server_exceptions=False)
    r = c.get("/v1/batches/some/waste/prediction", headers=H)
    assert r.status_code == 503 and r.json()["detail"] == "db_unavailable", r.text
    assert stub.called == 0  # prediktor tidak dipanggil saat DB down
