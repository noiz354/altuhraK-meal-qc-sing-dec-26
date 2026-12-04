"""TDD Fase 1 trace supplier: pembelian + bayar supplier + susut bahan.

Seam: HTTP publik via TestClient (pola test_o01_panel.py) — bukan unit internal.
1 invoice = 1 supplier (keputusan owner). Red → Green per slice.
"""
import app.config as cfg
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _c(client):
    return {"X-Api-Key": config.QC_API_KEY}


def _seed_invoice(client):
    import io
    png = (__import__("PIL.Image", fromlist=["new"]).new("RGB", (8, 8), "white"))
    buf = io.BytesIO()
    png.save(buf, format="PNG")
    r = client.post("/v1/invoices", headers={**_c(client), "Idempotency-Key": "idem-sup-1"},
                    files={"photo": ("nota.png", buf.getvalue(), "image/png")})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _app():
    return create_app()


def test_sup1_tambah_supplier_ok():
    c = TestClient(_app())
    r = c.post("/v1/suppliers", headers=_c(c), json={
        "supplier_id": "SUP-01", "nama": "Tani Makmur", "kontak": "0811"})
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["supplier_id"] == "SUP-01" and body["nama"] == "Tani Makmur"


def test_sup1_ikat_invoice_ke_supplier_wajib():
    """Invoice tanpa supplier_id -> 422 supplier_required (sementara: via koreksi)."""
    c = TestClient(_app())
    iid = _seed_invoice(c)
    r = c.put(f"/v1/invoices/{iid}/supplier", headers=_c(c), json={})
    assert r.status_code == 422, r.text
    assert r.json()["detail"] == "supplier_required"


def test_sup1_ikat_invoice_supplier_tak_dikenal_404():
    c = TestClient(_app())
    iid = _seed_invoice(c)
    r = c.put(f"/v1/invoices/{iid}/supplier", headers=_c(c), json={"supplier_id": "SUP-HANTU"})
    assert r.status_code == 404, r.text


def test_sup1_ikat_dan_bayar_supplier_idempoten():
    c = TestClient(_app())
    c.post("/v1/suppliers", headers=_c(c), json={"supplier_id": "SUP-01", "nama": "Tani Makmur"})
    iid = _seed_invoice(c)
    r = c.put(f"/v1/invoices/{iid}/supplier", headers=_c(c), json={"supplier_id": "SUP-01"})
    assert r.status_code == 200, r.text
    assert r.json()["supplier_id"] == "SUP-01"
    b1 = c.post(f"/v1/invoices/{iid}/bayar-supplier", headers=_c(c),
                json={"invoice_id": iid, "metode": "transfer"})
    assert b1.status_code == 200, b1.text
    b2 = c.post(f"/v1/invoices/{iid}/bayar-supplier", headers=_c(c),
                json={"invoice_id": iid, "metode": "transfer"})
    assert b2.status_code == 200, b2.text
    assert b2.json()["status"] == "lunas"


def test_sup1_daftar_nota_tandai_supplier_lunas():
    """Pratinjau Bayar supplier (owner Kelola): GET /v1/invoices memberi
    supplier_lunas agar nota yang sudah dilunasi tidak ditawarkan lagi."""
    c = TestClient(_app())
    c.post("/v1/suppliers", headers=_c(c), json={"supplier_id": "SUP-01", "nama": "Tani Makmur"})
    iid = _seed_invoice(c)
    c.put(f"/v1/invoices/{iid}/supplier", headers=_c(c), json={"supplier_id": "SUP-01"})
    before = {v["id"]: v for v in c.get("/v1/invoices", headers=_c(c)).json()["items"]}
    assert before[iid]["supplier_lunas"] is False
    c.post(f"/v1/invoices/{iid}/bayar-supplier", headers=_c(c), json={"invoice_id": iid, "metode": "transfer"})
    after = {v["id"]: v for v in c.get("/v1/invoices", headers=_c(c)).json()["items"]}
    assert after[iid]["supplier_lunas"] is True


def test_sup1_susut_terima_pakai_sisa():
    """susut = terima − pakai − sisa_opname; trace per supplier+bahan."""
    import time as _t
    kode = f"BRS{_t.time_ns() % 100000:05d}"
    c = TestClient(_app())
    c.post("/v1/suppliers", headers=_c(c), json={"supplier_id": "SUP-01", "nama": "Tani Makmur"})
    r = c.post("/v1/suppliers/SUP-01/susut", headers=_c(c), json={
        "bahan_kode": kode, "satuan": "kg",
        "terima": 100, "pakai": 92, "sisa_opname": 5})
    assert r.status_code == 201, r.text
    assert r.json()["susut"] == 3
    q = c.get(f"/v1/suppliers/SUP-01/susut?bahan_kode={kode}", headers=_c(c))
    assert q.status_code == 200 and len(q.json()["items"]) == 1
