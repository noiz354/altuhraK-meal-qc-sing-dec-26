"""Test metrics registry + /metrics endpoint (skill monitoring-expert).

- Rat listrik
- Tanpa jaringan
- Tanpa Grafana nyata
"""
import time

from app.metrics import MetricsRegistry

def test_render_contains_counter_and_histogram():
    m = MetricsRegistry()
    m.inc("POST", "/v1/qc/photos", 200, 0.12)
    m.inc("GET", "/v1/batches", 200, 0.03)
    m.inc("GET", "/v1/batches", 404, 0.01)
    text = m.render()
    assert 'http_requests_total{method="POST",route="/v1/qc/photos",status="200"} 1' in text
    assert 'http_requests_total{method="GET",route="/v1/batches",status="404"} 1' in text
    assert "http_request_duration_seconds_bucket" in text
    assert 'le="0.5"' in text
    assert "http_request_duration_seconds_count" in text

def test_render_empty_is_fast():
    m = MetricsRegistry()
    t0 = time.time()
    text = m.render()
    assert time.time() - t0 < 0.05
    assert "http_requests_total" in text

def test_metrics_endpoint_via_client():
    from fastapi.testclient import TestClient
    from app import config
    from app.api import create_app
    c = TestClient(create_app())
    r = c.get("/metrics")
    assert r.status_code == 200, r.text
    assert r.headers.get("content-type", "").startswith("text/plain")
    r = c.get("/v1/health", headers={"X-Api-Key": config.QC_API_KEY})
    assert r.status_code == 200
    r = c.get("/metrics")
    assert 'http_requests_total{method="GET",route="/v1/health",status="200"}' in r.text
