"""F04 pengajuan pemerintah: hitung dari harga bahan + status bayar instansi.

Cover: GET /v1/pengajuan/hitung dihitung dari settings.harga_bahan (422 jujur
tanpa harga), PUT /v1/invoices/{id}/pengajuan menyimpan diajukan/dibayar/
janji_bayar (janji tanpa tanggal = 422), sinkron dibayar -> invoice_payments.
"""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _h(**extra):
    return {"X-API-Key": config.QC_API_KEY, **extra}


def _harga(c):
    r = c.put("/v1/settings/harga_bahan", headers=_h(), json={
        "AP001": 6500, "AP005": 14000, "AP021": 30000, "FR005": 60000,
        "FR026": 120000, "HR002": 45000, "CP077": 35000, "DP002": 15000,
        "ER074": 25000, "ER073": 20000, "JR006": 18000, "MP007": 12000,
    })
    assert r.status_code in (200, 201), r.text


def _client():
    from app import nutrition, store as _store
    c = TestClient(create_app())
    _harga(c)
    conn = _store.connect()
    try:
        _store.seed_bahan_lokal(conn, list(nutrition.tkpi().values()))
    finally:
        conn.close()
    return c


def _invoice(c, key="pengajuan-1"):
    r = c.post("/v1/invoices", headers=_h(**{"Idempotency-Key": key}),
               files={"photo": ("n.jpg", b"\xff\xd8\xff\xe0fake", "image/jpeg")})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_hitung_pengajuan_dari_harga_bahan():
    c = _client()
    r = c.get("/v1/pengajuan/hitung?sppg_id=SPPG-01&hari_sekolah=10&porsi_per_hari=100", headers=_h())
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["basis"] == "harga_bahan+porsi_tkpi"
    assert j["total_rp"] == j["per_porsi_rp"] * 100 * 10
    assert j["total_rp"] > 0


def test_hitung_pengajuan_tanpa_harga_422():
    from app import store as _store
    c = TestClient(create_app())
    conn = _store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM app_settings WHERE key='harga_bahan'")
        conn.commit()
    finally:
        conn.close()
    r = c.get("/v1/pengajuan/hitung?sppg_id=S&hari_sekolah=10&porsi_per_hari=100", headers=_h())
    assert r.status_code == 422
    assert "harga_bahan" in r.json()["detail"]


def test_pengajuan_janji_bayar_wajib_tanggal():
    c = _client()
    iid = _invoice(c)
    r = c.put(f"/v1/invoices/{iid}/pengajuan", headers=_h(), json={"status_bayar": "janji_bayar"})
    assert r.status_code == 422
    r = c.put(f"/v1/invoices/{iid}/pengajuan", headers=_h(),
              json={"status_bayar": "janji_bayar", "janji_bayar_tanggal": "2026-12-20"})
    assert r.status_code == 200, r.text
    assert r.json()["janji_bayar_tanggal"] == "2026-12-20"


def test_pengajuan_dibayar_sinkron_ke_pembayaran():
    c = _client()
    iid = _invoice(c, key="pengajuan-2")
    r = c.put(f"/v1/invoices/{iid}/pengajuan", headers=_h(), json={"status_bayar": "dibayar"})
    assert r.status_code == 200, r.text
    r = c.get(f"/v1/invoices/{iid}", headers=_h())
    assert r.status_code == 200, r.text
    assert r.json()["dibayar"] is True
    assert r.json()["status_bayar"] == "dibayar"


def test_daftar_invoice_memuat_status_pengajuan():
    c = _client()
    iid = _invoice(c, key="pengajuan-3")
    c.put(f"/v1/invoices/{iid}/pengajuan", headers=_h(),
          json={"status_bayar": "janji_bayar", "janji_bayar_tanggal": "2026-12-25"})
    r = c.get("/v1/invoices", headers=_h())
    assert r.status_code == 200, r.text
    row = next((x for x in r.json()["items"] if x["id"] == iid), None)
    assert row is not None
    assert row["status_bayar"] == "janji_bayar"
    assert row["janji_bayar_tanggal"] == "2026-12-25"


def test_hitung_pakai_gram_porsi_resmi():
    """Q-PENGAJUAN-1 RESOLVED: gram per porsi dari porsi_tkpi.csv, bukan 100g."""
    c = _client()
    r = c.get("/v1/pengajuan/hitung?sppg_id=SPPG-01&hari_sekolah=10&porsi_per_hari=100", headers=_h())
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["basis"] == "harga_bahan+porsi_tkpi"
    assert all("gram_per_porsi" in b and b["gram_per_porsi"] > 0 for b in j["bahan"])
    assert all("biaya_per_porsi" in b for b in j["bahan"])


def test_rekap_periode_menjumlahkan_per_status():
    """Q-PENGAJUAN-2 RESOLVED: rekap = per nota dijumlahkan per status."""
    c = _client()
    a = _invoice(c, key="rekap-a")
    b = _invoice(c, key="rekap-b")
    c.put(f"/v1/invoices/{a}/pengajuan", headers=_h(), json={"status_bayar": "dibayar"})
    c.put(f"/v1/invoices/{b}/pengajuan", headers=_h(),
          json={"status_bayar": "janji_bayar", "janji_bayar_tanggal": "2026-12-25"})
    r = c.get("/v1/pengajuan/rekap", headers=_h())
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["basis"] == "per_nota_dijumlahkan"
    assert j["ringkas"]["dibayar"]["n"] >= 1
    assert j["ringkas"]["janji_bayar"]["n"] >= 1


def test_upload_foto_nota_asli_jalur_estimasi():
    """Uji foto sungguhan: nota asli tanpa vision terdaftar -> estimasi 201.

    Tanpa gateway vision, foto asli tetap tersimpan (basis estimasi) dan bisa
    diajukan — OCR penuh menunggu model vision terdaftar (P1).
    """
    from pathlib import Path
    c = _client()
    foto = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "invoice_golden" / "nota-01.jpg"
    assert foto.exists(), "fixture nota-01.jpg hilang"
    with open(foto, "rb") as f:
        r = c.post("/v1/invoices", headers=_h(**{"Idempotency-Key": "foto-asli-1"}),
                   files={"photo": ("nota-01.jpg", f, "image/jpeg")})
    assert r.status_code == 201, r.text
    j = r.json()
    assert j["id"]
    assert j["basis"] in ("estimasi", "ocr", "perlu_dicek")
