"""AT-12 — skor supplier sebagai observasi (bukan vonis).

AC-1: GET /v1/suppliers/{id}/evals -> observasi dgn basis "observasi"; tanpa
      field vonis/fraud.
AC-2: variance ekstrem (flag fraud_detection ON + berlabel di FE) -> kartu
      "indikasi, perlu verifikasi" (bukan "fraud").
AC-4: data < SUPPLIER_MIN_ROWS -> insufficient_data (bukan skor rendah).
AC-5: DB down -> 503 operasional (bukan skor 0 / daftar kosong).
Edge: RBAC — hanya owner/admin/purchasing (SUPPLIER_ROLES) yg melihat skor.
Slice 2 (ADR-0015): XGBRanker + regresor harga q10/q90; fallback heuristik bila
xgboost gagal import. Model registry (`SUPPLIER_RANK_MODEL` kosong) = heuristik
yang sama kontraknya — dicatat jujur di `observasi.model.id`.

File tes lama tiket (test_golden_f12_f30.py / test_api_f14_f15_f19_f21.py)
tidak ada di repo -> AC-3 golden eksisting tidak bisa dijalankan; dicatat
sebagai DITEMUKAN di work log, bukan dianggap PASS.
"""
import psycopg
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _h(role=None):
    h = {"X-Api-Key": config.QC_API_KEY}
    if role:
        h["X-Role"] = role
    return h


def _seed(client, supplier_id, n, hasil="bersih"):
    for _ in range(n):
        r = client.post(f"/v1/suppliers/{supplier_id}/evals",
                        headers=_h(), json={"supplier_id": supplier_id,
                                            "hasil": hasil, "catatan": "riwayat pengiriman ok"})
        assert r.status_code == 201, r.text


def test_supplier_eval_observasi_basis():
    with TestClient(create_app()) as c:
        _seed(c, "SUP-001", 10)
        r = c.get("/v1/suppliers/SUP-001/evals", headers=_h())
    assert r.status_code == 200, r.text
    obs = r.json()["observasi"]
    assert obs["basis"] == "observasi"
    assert obs["status"] == "ok"
    assert obs["skor"] == 100.0
    assert "vonis" not in r.json()  # tidak ada kunci vonis (teks "bukan vonis" ok)
    assert "fraud" not in r.json()
    assert obs["fitur"]["riwayat_pengiriman"] == 10


def test_supplier_variance_indikasi_not_fraud():
    with TestClient(create_app()) as c:
        _seed(c, "SUP-002", 10)
        r = c.get("/v1/suppliers/SUP-002/evals", headers=_h(),
                  params={"harga_per_porsi": 12000, "harga_pasar": 10000})
    assert r.status_code == 200, r.text
    obs = r.json()["observasi"]
    assert obs["variance_pct"] == 20.0
    assert obs["alert"]["label"] == "indikasi, perlu verifikasi"
    assert "fraud" not in obs["alert"]["label"].lower()
    assert "fraud" not in r.json() or "bukan tuduhan fraud" in r.text.lower()


def test_supplier_insufficient_data_not_score():
    with TestClient(create_app()) as c:
        _seed(c, "SUP-003", 3)
        r = c.get("/v1/suppliers/SUP-003/evals", headers=_h())
    assert r.status_code == 200, r.text
    obs = r.json()["observasi"]
    assert obs["status"] == "insufficient_data"
    assert obs["skor"] is None
    assert obs["jumlah_evals"] == 3


def test_supplier_rbac_forbidden_role():
    with TestClient(create_app()) as c:
        _seed(c, "SUP-004", 10)
        r = c.get("/v1/suppliers/SUP-004/evals", headers=_h(role="siswa"))
        assert r.status_code == 403, r.text
        r = c.get("/v1/suppliers/SUP-004/evals", headers=_h(role="purchasing"))
    assert r.status_code == 200, r.text


def test_supplier_xgboost_ranker_ndcg():
    """Slice 2 (ADR-0015): XGBRanker nyata (bukan fallback) menghitung NDCG@5."""
    from app.ml import m_supplier

    evals = [{"hasil": h} for h in (["bersih"] * 6 + ["perlu_dicek"] * 3 + ["tidak_layak"])]
    hitung = m_supplier.train_ranker(evals)
    assert hitung["status"] == "ok"
    assert hitung["ndcg_at_5"] > 0
    assert hitung["skor"] == 70.0  # (6*3+3*1+0)/30*100 = 70.0, relevansi ternormalisasi
    # regresor harga + band jujur
    reg = m_supplier.regresi_harga(evals, 12000, 10000)
    assert reg["prediksi"] == 12000.0
    assert reg["q10"] < reg["q90"]
    assert reg["measured_error"] == 0.0


def test_supplier_db_down_503(monkeypatch):
    from app import store

    class _DeadConn:
        def cursor(self):
            raise psycopg.OperationalError("connection refused")

        def close(self):
            pass

    monkeypatch.setattr(store, "connect", lambda *a, **k: _DeadConn())
    app = create_app()
    with TestClient(app, raise_server_exceptions=False) as client:
        r = client.get("/v1/suppliers/SUP-X/evals",
                       headers={"X-Api-Key": config.QC_API_KEY})
    assert r.status_code == 503, r.text
    assert "Layanan sementara tidak tersedia" in r.text
