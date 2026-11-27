"""Prometheus metrics ringan — tanpa dependency baru (AGENTS.md: jangan tambah stack).

Satu middleware mengukur setiap request v1 sebagai counter + histogram,
dengan label low-cardinality (method, route, status) — sesuai skill promql:
rate() dulu, agregasi sesudahnya; histogram_quantile butuh `le` di agregat dalam.
"""
from __future__ import annotations

from starlette.responses import Response

BUCKETS = (0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0)

class MetricsRegistry:
    def __init__(self) -> None:
        self._counters: dict[tuple, int] = {}
        self._hist: dict[tuple, list[float]] = {}

    def inc(self, method: str, route: str, status: int, seconds: float) -> None:
        key = (method, route, str(status))
        self._counters[key] = self._counters.get(key, 0) + 1
        self._hist.setdefault(key, []).append(seconds)

    def render(self) -> str:
        out = ["# HELP http_requests_total Total HTTP requests by method/route/status.",
               "# TYPE http_requests_total counter"]
        for (method, route, status), n in sorted(self._counters.items()):
            out.append(f'http_requests_total{{method="{method}",route="{route}",status="{status}"}} {n}')
        out += ["# HELP http_request_duration_seconds HTTP request latency in seconds.",
                "# TYPE http_request_duration_seconds histogram"]
        for (method, route, status), samples in sorted(self._hist.items()):
            total = len(samples)
            ssum = sum(samples)
            for b in BUCKETS:
                cnt = sum(1 for s in samples if s <= b)
                out.append(
                    f'http_request_duration_seconds_bucket{{method="{method}",route="{route}",status="{status}",le="{b}"}} {cnt}')
            out.append(
                f'http_request_duration_seconds_bucket{{method="{method}",route="{route}",status="{status}",le="+Inf"}} {total}')
            out.append(
                f'http_request_duration_seconds_sum{{method="{method}",route="{route}",status="{status}"}} {ssum:.6f}')
            out.append(
                f'http_request_duration_seconds_count{{method="{method}",route="{route}",status="{status}"}} {total}')
        return "\n".join(out) + "\n"

    def reset(self) -> None:
        self._counters.clear()
        self._hist.clear()
