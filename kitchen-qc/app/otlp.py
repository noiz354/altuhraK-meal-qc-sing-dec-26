"""OpenTelemetry — kirim trace + log ke Grafana (OTLP) bila OTEL_EXPORTER_OTLP_ENDPOINT diisi.

Tanpa dependensi baru: pakai opentelemetry bila tersedia; bila tidak, log JSON tetap jalan.
Atur OTEL_SERVICE_NAME, OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_EXPORTER_OTLP_HEADERS di .env.
"""
from __future__ import annotations

import logging
import os

def init() -> bool:
    endpoint = (os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT") or "").strip()
    if not endpoint:
        return False
    try:
        from opentelemetry import trace
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor
        from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
        from opentelemetry.sdk.resources import Resource
    except ImportError:
        return False
    service = os.environ.get("OTEL_SERVICE_NAME", "meal-qc-api")
    resource = Resource.create({"service.name": service})
    provider = TracerProvider(resource=resource)
    headers = os.environ.get("OTEL_EXPORTER_OTLP_HEADERS", "")
    hdr = {}
    if headers:
        for pair in headers.split(","):
            if "=" in pair:
                k, v = pair.split("=", 1)
                hdr[k.strip()] = v.strip()
    exporter = OTLPSpanExporter(endpoint=endpoint, headers=hdr or None)
    provider.add_span_processor(BatchSpanProcessor(exporter))
    trace.set_tracer_provider(provider)
    return True

def json_logging():
    """Formatter JSON satu baris untuk Loki: {ts, level, logger, msg, request_id?}."""
    import json as _json
    from datetime import datetime, timezone

    class _Json(logging.Formatter):
        def format(self, record: logging.LogRecord) -> str:
            try:
                msg = record.getMessage()
                payload = _json.loads(msg)
                if not isinstance(payload, dict):
                    payload = {"msg": msg}
            except Exception:
                payload = {"msg": record.getMessage()}
            payload.update({
                "ts": datetime.now(timezone.utc).isoformat(),
                "level": record.levelname,
                "logger": record.name,
            })
            return _json.dumps(payload, separators=(",", ":"), ensure_ascii=False)

    handler = logging.StreamHandler()
    handler.setFormatter(_Json())
    logging.basicConfig(level=logging.INFO, handlers=[handler])
    return logging.getLogger("kitchen-qc.api")
