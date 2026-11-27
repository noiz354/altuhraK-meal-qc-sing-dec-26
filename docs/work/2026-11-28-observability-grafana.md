# Observability Meal QC — 2026-11-28

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/metrics.py` · `kitchen-qc/app/api.py` · `docker-compose.yml` (profil `obs`) · `.env.example`

## 1. Tujuan

Observability Grafana untuk semua API yang dibangun: metrics Prometheus, log Loki, trace OTLP, dashboard RED. Ringan untuk dev, switch ke Grafana Cloud di production tanpa ubah kode.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/metrics.py` | `MetricsRegistry` tanpa dependency: counter `http_requests_total{method,route,status}` + histogram `..._duration_seconds_bucket{le}` (0.05–10s). Label low-cardinality. |
| `kitchen-qc/app/api.py` | Middleware ukur tiap request v1 (path saja sebagai `route`, bukan status mentah); `GET /metrics` scrape endpoint; `init()` OTel saat start (no-op bila env kosong). |
| `kitchen-qc/app/otlp.py` | `init()` OTLP gRPC + `json_logging()` formatter JSON satu baris untuk Loki. |
| `kitchen-qc/app/config.py` | 6 env: `LIVE_ENABLED`, `LIVE_CAMERA_TIMEOUT_S`, dsb (F11) — sudah ada. |
| `docker-compose.yml` | Service `meal-qc-api` (image `meal-qc:local`, depends postgres) + profil `obs`: `prometheus:v3.6.0` scrape 15s, `grafana:11.4.0` port 3001, `loki:3.3.2` port 3100. |
| `grafana/prometheus/prometheus.yml` | scrape `meal-qc-api:8000/metrics` 15s. |
| `grafana/prometheus/rules.yml` | Recording rule `job:http_request_duration_p95:rate5m` + alert `HighErrorRate` (>5%/2m) dan `HighLatencyP95` (>2s/5m). |
| `grafana/loki/loki.yml` | `auth_enabled: false`, `retention 24h`. |
| `grafana/grafana/provisioning/datasources/datasources.yml` | Prometheus (default) + Loki. |
| `grafana/grafana/dashboards/red.json` | Dashboard RED: rate per status, error rate guard div-by-zero, p95 per route (`le` di agregat dalam), log Loki. |
| `.env.example` | Blok Observability: `GRAFANA_ADMIN_PASSWORD`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `DATABASE_URL`. |
| `kitchen-qc/tests/test_metrics.py` + `test_otlp.py` | 5 test (counter/histogram, `/metrics` endpoint, OTEL no-op bila env kosong). |

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_metrics.py kitchen-qc/tests/test_otlp.py -v 2>&1 | tail -8
```
Hasil: **5 passed in 0.42s**

```bash
docker compose --profile obs up -d prometheus grafana loki
# Container mealqc-grafana Started, mealqc-loki Started, mealqc-prometheus Started

curl -s http://127.0.0.1:9090/-/ready
# Prometheus Server is Ready.

curl -s http://127.0.0.1:3001/api/health
# {"database":"ok","version":"11.4.0","commit":"b58701869e1a11b696010a6f28bd96b68a2cf0d0"}

curl -s http://127.0.0.1:9090/api/v1/targets
# {"status":"success","data":{"activeTargets":[{"discoveredLabels":{"__address__":"meal-qc-api:8000",...}}]}}

timeout 120 env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc python3 scripts/verify_docs.py 2>&1 | tail -5
# PASS — pytest penuh + mermaid 100%
```

PromQL yang dipakai (sesuai skill promql):

```promql
sum(rate(http_requests_total{status=~"5.."}[5m])) / (sum(rate(http_requests_total[5m])) > 0)
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, route))
```

## 4. Keputusan

- Tanpa `prometheus_client` baru — `MetricsRegistry` sendiri cukup untuk RED; hindari tambah dependency produksi.
- Prometheus scrape via `GET /metrics` (tanpa auth di balik reverse-proxy internal), bukan OTel metrics.
- Trace OTLP opsional: isi `OTEL_EXPORTER_OTLP_ENDPOINT` untuk kirim ke Grafana Cloud/Tempo; kosong = no-op.

## 5. Open question

- `Q-OBS-1` — Grafana Cloud prod: isi `OTEL_EXPORTER_OTLP_ENDPOINT` + `OTEL_EXPORTER_OTLP_HEADERS` dari secret manager; belum diisi (butuh kredensial Grafana Cloud).
- `Q-OBS-2` — Alert routing (Alertmanager/PagerDuty) belum dikonfigurasi; rule ada, belum dikirim ke mana pun.

## 6. Yang dilewati

- p95/latency end-to-end dari browser: butuh deploy + user nyata; angka `X-Camera-Latency-Ms` baru tervalidasi dengan mock.
- Alertmanager + routing notifikasi: butuh webhook PagerDuty/Slack yang belum ada.
- Build image `meal-qc:local` untuk API di compose: image lokal sudah dibangun (`docker build -t meal-qc:local .` 323 MB), tapi compose belum dijalankan end-to-end (butuh DATABASE_URL postgres host).

## 7. Next step

- [ ] `docker compose --profile obs up -d` lalu buka `http://localhost:3001` (admin/admin) dan verifikasi dashboard RED menampilkan data dari `/metrics`.
- [ ] Isi `OTEL_EXPORTER_OTLP_ENDPOINT` + headers Grafana Cloud saat deploy production; hapus profil `obs` lokal.
- [ ] Tambah Alertmanager service + rule routing bila ingin alert terkirim.

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Metrics registry + scrape | `test_metrics.py::test_render_contains_counter_and_histogram` | Prometheus tidak melihat request → dashboard kosong |
| /metrics endpoint | `test_metrics.py::test_metrics_endpoint_via_client` | Scrape gagal → target `meal-qc-api:8000` DOWN |
| OTEL no-op bila env kosong | `test_otlp.py::test_init_without_endpoint_returns_false` | Start gagal diam-diam saat OTLP endpoint kosong |
