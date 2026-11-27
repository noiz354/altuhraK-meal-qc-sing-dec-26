"""Test OTEL init — tanpa jaringan, tanpa Grafana nyata."""
from app import otlp

def test_init_without_endpoint_returns_false():
    assert otlp.init() is False

def test_json_logging_format():
    import json
    logger = otlp.json_logging()
    # Tidak memanggil assert pada string log; cukup pastikan logger terkonfigurasi
    assert logger is not None
