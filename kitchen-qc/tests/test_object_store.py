"""Object storage S3 (SeaweedFS lokal :9000, tanpa Docker): semua upload ke S3.

Kontrak: frame/foto/video/audio/nota tersimpan di bucket S3; bila S3 mati
-> fallback lokal + log, tanpa 500. Test ini butuh S3 lokal hidup
(lihat work log: weed server :9000); skip bila tidak terjangkau.
"""
import pytest
import boto3
from botocore.config import Config
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


def _s3():
    return boto3.client("s3", endpoint_url="http://127.0.0.1:9000",
                        aws_access_key_id="seaweed", aws_secret_access_key="seaweed",
                        region_name="us-east-1",
                        config=Config(signature_version="s3v4", connect_timeout=2, read_timeout=5,
                                      retries={"max_attempts": 0}))


def _h(**extra):
    return {"X-API-Key": config.QC_API_KEY, **extra}


try:
    _s3().list_buckets()
    S3_UP = True
except Exception:
    S3_UP = False

needs_s3 = pytest.mark.skipif(not S3_UP, reason="S3 lokal :9000 tidak hidup")


@needs_s3
def test_frame_monitoring_masuk_s3():
    from app import object_store as obj
    uri = obj.put("frames", "test-frame.jpg", b"\xff\xd8\xff\xe0ok\xff\xd9", "image/jpeg")
    assert uri == "s3://mealqc-frames/test-frame.jpg"
    assert obj.get(uri).startswith(b"\xff\xd8\xff")


@needs_s3
def test_photo_upload_masuk_s3_dan_bisa_diambil():
    import uuid
    from pathlib import Path
    c = TestClient(create_app())
    foto = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "invoice_golden" / "nota-01.jpg"
    data = foto.read_bytes()
    r = c.post("/v1/photos/upload", headers=_h(),
               files={"file": ("q1.jpg", data, "image/jpeg")},
               data={"batch_id": "B1", "quarter_id": "Q1", "client_id": f"s3-cli-{uuid.uuid4().hex[:8]}"})
    assert r.status_code == 201, r.text
    pid = r.json()["id"]
    r = c.get(f"/v1/photos/{pid}", headers=_h())
    assert r.status_code == 200, r.text
    assert r.content.startswith(b"\xff\xd8\xff")


@needs_s3
def test_invoice_foto_masuk_s3():
    from pathlib import Path
    from tests.test_invoice_ocr import FakeVisionInvoice
    c = TestClient(create_app(vision_invoice=FakeVisionInvoice(
        {"klasifikasi": "nota", "supplier_teks": "T", "total_tercetak": "100",
         "rows": [{"nama": "A", "qty": "1", "unit": "pcs", "harga_satuan": "100",
                   "total": "100", "confidence": 0.99}]})))
    foto = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "invoice_golden" / "nota-01.jpg"
    r = c.post("/v1/invoices", headers={**_h(), "Idempotency-Key": "s3-inv-1"},
               files={"photo": ("n.jpg", foto.read_bytes(), "image/jpeg")})
    assert r.status_code == 201, r.text
    assert r.json()["id"]
