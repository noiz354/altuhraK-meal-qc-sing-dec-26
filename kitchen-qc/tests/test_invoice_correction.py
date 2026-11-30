"""Slice 3 AT-06 — D04 tampilan (AC-15) + koreksi/konfirmasi (AC-16/17).
"""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app
from tests.test_invoice_ocr import FakeVisionInvoice, _client, _headers, _png_ok


def _h(**extra):
    return {"X-API-Key": config.QC_API_KEY, **extra}


def _invoice(key="at06-corr-1"):
    data = {"klasifikasi": "nota", "supplier_teks": "Toko A", "total_tercetak": "100",
            "rows": [{"nama": "A", "qty": "1", "unit": "pcs", "harga_satuan": "100",
                      "total": "100", "confidence": 0.99}]}
    fv = FakeVisionInvoice(data)
    c = _client(vision_invoice=fv)
    r = c.post("/v1/invoices", headers=_h(**{"Idempotency-Key": key}),
               files={"photo": ("n.jpg", _png_ok(), "image/jpeg")})
    assert r.status_code == 201, r.text
    return c, r.json()["id"]


def test_invoice_correction_creates_revision_keeps_basis():
    c, iid = _invoice()
    r = c.put(f"/v1/invoices/{iid}/koreksi",
              headers=_h(**{"X-Role": "dapur"}),
              json={"rows": [{"nama": "A (koreksi)", "qty": 2, "unit": "pcs",
                              "harga_satuan": 100, "total": 200}],
                    "total_tercetak": "200", "konfirmasi": False})
    assert r.status_code == 200, r.text
    k = r.json()
    assert k["revisi"] == 2 and k["dikoreksi"] is True
    assert k["basis"] == "ocr"
    with c.app.state.conn.cursor() as cur:
        cur.execute("SELECT revisi FROM invoice_revisions WHERE invoice_id=%s ORDER BY revisi", (iid,))
        revs = [row[0] for row in cur.fetchall()]
    assert revs == [1, 2]


def test_invoice_correction_selisih_server_side():
    c, iid = _invoice("at06-corr-2")
    r = c.put(f"/v1/invoices/{iid}/koreksi",
              headers=_h(**{"X-Role": "dapur"}),
              json={"rows": [{"nama": "A", "qty": 1, "unit": "pcs",
                              "harga_satuan": 100, "total": 100}],
                    "total_tercetak": "120", "konfirmasi": False, "selisih": 999})
    assert r.status_code == 200, r.text
    assert r.json()["selisih"] == 20 and r.json()["mismatch"] is True


def test_invoice_correction_other_kitchen_404():
    c, iid = _invoice("at06-corr-3")
    r = c.put(f"/v1/invoices/{iid}/koreksi",
              headers=_h(**{"X-Role": "supir"}),
              json={"rows": [], "total_tercetak": "0", "konfirmasi": False})
    assert r.status_code == 404, r.text


def test_invoice_confirm_requires_reviewed_rows():
    data = {"klasifikasi": "nota", "supplier_teks": "T", "total_tercetak": "100",
            "rows": [{"nama": "A", "qty": "1", "unit": "pcs", "harga_satuan": "100",
                      "total": "100", "confidence": 0.5}]}
    fv = FakeVisionInvoice(data)
    c = _client(vision_invoice=fv)
    r = c.post("/v1/invoices", headers=_h(), files={"photo": ("n.jpg", _png_ok(), "image/jpeg")})
    iid = r.json()["id"]
    r2 = c.put(f"/v1/invoices/{iid}/koreksi",
               headers=_h(**{"X-Role": "dapur"}),
               json={"rows": [{"nama": "A", "qty": 1, "unit": "pcs",
                               "harga_satuan": 100, "total": 100, "needs_review": True}],
                     "total_tercetak": "100", "konfirmasi": True})
    assert r2.status_code == 422 and r2.json()["detail"] == "baris_belum_ditinjau"
    r3 = c.put(f"/v1/invoices/{iid}/koreksi",
               headers=_h(**{"X-Role": "dapur"}),
               json={"rows": [{"nama": "A", "qty": 1, "unit": "pcs",
                               "harga_satuan": 100, "total": 100,
                               "needs_review": True, "ditinjau": True}],
                     "total_tercetak": "105", "konfirmasi": True})
    assert r3.status_code == 200 and r3.json()["status_total"] == "dikonfirmasi"
    assert r3.json()["selisih"] == 5


def test_invoice_d04_shows_basis_and_mismatch():
    data = {"klasifikasi": "nota", "supplier_teks": "T", "total_tercetak": "120",
            "rows": [{"nama": "A", "qty": "1", "unit": "pcs", "harga_satuan": "100",
                      "total": "100", "confidence": 0.99}]}
    fv = FakeVisionInvoice(data)
    c = _client(vision_invoice=fv)
    r = c.post("/v1/invoices", headers=_h(), files={"photo": ("n.jpg", _png_ok(), "image/jpeg")})
    j = r.json()
    assert j["basis"] == "ocr" and j["mismatch"] is True and j["selisih"] == 20


def test_invoice_d04_unknown_total_not_zero():
    c = _client(vision_invoice=None)
    r = c.post("/v1/invoices", headers=_h(), files={"photo": ("n.jpg", _png_ok(), "image/jpeg")})
    j = r.json()
    assert j["total_diketahui"] is False and j["selisih"] is None


def test_invoice_d04_escapes_row_text():
    data = {"klasifikasi": "nota", "supplier_teks": "T", "total_tercetak": "100",
            "rows": [{"nama": "<script>alert(1)</script>", "qty": "1", "unit": "pcs",
                      "harga_satuan": "100", "total": "100", "confidence": 0.99}]}
    fv = FakeVisionInvoice(data)
    c = _client(vision_invoice=fv)
    r = c.post("/v1/invoices", headers=_h(), files={"photo": ("n.jpg", _png_ok(), "image/jpeg")})
    assert r.status_code == 201
    assert r.json()["rows"][0]["nama"] == "<script>alert(1)</script>"
