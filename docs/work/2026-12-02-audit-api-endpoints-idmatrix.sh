#!/usr/bin/env bash
# Matriks kontrak ID: (method, path) x {bentuk salah -> harus 422, valid-tapi-tidak-ada -> harus 404}
B=http://127.0.0.1:8017
K="X-Api-Key: dev-admin-token"
J="Content-Type: application/json"
BAD='!!bad'
UNK='zz_unknown_id'

run() { # method path [body]
  local m=$1 p=$2 body=${3:-}
  if [ -n "$body" ]; then
    curl -s --max-time 10 -X "$m" -H "$K" -H "$J" -d "$body" "$B$p" -w '\nhttp=%{http_code}'
  else
    curl -s --max-time 10 -X "$m" -H "$K" "$B$p" -w '\nhttp=%{http_code}'
  fi | tr '\n' ' ' | cut -c1-130
}

row() { # label method path-template [body]
  local label=$1 m=$2 tmpl=$3 body=${4:-}
  local pb=${tmpl//@ID/$BAD}
  local pu=${tmpl//@ID/$UNK}
  printf '%s\t%s\t%s\t%s\n' "$label" "$m ${tmpl}" "$(run "$m" "$pb" "$body")" "$(run "$m" "$pu" "$body")"
}

{
row "batches/{id}"            GET  "/v1/batches/@ID"
row "batches/{id}/audit"      GET  "/v1/batches/@ID/audit"
row "batches/{id}/signals"    GET  "/v1/batches/@ID/signals"
row "batches/{id}/waste"      GET  "/v1/batches/@ID/waste"
row "batches/{id}/transitions" POST "/v1/batches/@ID/transitions" '{"to":"DIKIRIM","actor":"audit"}'
row "batches/{id}/incidents"  POST "/v1/batches/@ID/incidents" '{"reported_by":"audit","symptoms":["mual"],"severity":"low"}'
row "batches/{id}/incidents/{id}/ack" POST "/v1/batches/@ID/incidents/@ID/ack" '{"acked_by":"audit"}'
row "batches/{id}/signals/{id}/follow-up" POST "/v1/batches/@ID/signals/@ID/follow-up" '{"note":"x"}'
row "batches/{id}/menu-plan"  POST "/v1/batches/@ID/menu-plan" '{"items":[]}'
row "batches/{id}/redistribute" POST "/v1/batches/@ID/redistribute" '{"target_school_id":"x","porsi":1}'
row "batches/{id}/evidence"   POST "/v1/batches/@ID/evidence"
row "batches/{id}/waste-panel" GET "/v1/batches/@ID/waste-panel"
row "batches/{id}/waste-prediction" GET "/v1/batches/@ID/waste-prediction"
row "batches/{id}/waste/prediction" GET "/v1/batches/@ID/waste/prediction"
row "batches/{id}/waste-decisions" POST "/v1/batches/@ID/waste-decisions" '{"keputusan":"x"}'
row "triage/{id}"             GET  "/v1/triage/@ID"
row "panels/o01?batch_id"     GET  "/v1/panels/o01?batch_id=@ID"
row "jobs/{id}"               GET  "/v1/jobs/@ID"
row "jobs/{id}/events"        GET  "/v1/jobs/@ID/events"
row "providers/{id}"          PUT  "/v1/providers/@ID" '{"name":"x"}'
row "providers/{id}/default"  PUT  "/v1/providers/@ID/default" '{}'
row "providers/{id}/models"   POST "/v1/providers/@ID/models" '{}'
row "providers/{id}/test"     POST "/v1/providers/@ID/test" '{}'
row "locations/{kind}"        GET  "/v1/locations/@ID"
row "locations/{kind}/{ref}"  PUT  "/v1/locations/@ID/@ID" '{"nama":"x"}'
row "cameras/{id}/alerts"     GET  "/v1/cameras/@ID/alerts"
row "cameras/{id}/alert"      POST "/v1/cameras/@ID/alert" '{"kind":"x"}'
row "cameras/{id}/publish"    GET  "/v1/cameras/@ID/publish"
row "qc/videos/{id}"          GET  "/v1/qc/videos/@ID"
row "qc/videos/{id}/digest"   GET  "/v1/qc/videos/@ID/digest"
row "vision/verdict/{id}"     GET  "/v1/vision/verdict/@ID"
row "inspections/{id}/estimate" POST "/v1/inspections/@ID/estimate" '{"porsi":1}'
row "invoices/{id}"           GET  "/v1/invoices/@ID"
row "invoices/{id}/pay"       POST "/v1/invoices/@ID/pay" '{"invoice_id":"x"}'
row "invoices/{id}/koreksi"   PUT  "/v1/invoices/@ID/koreksi" '{"items":[]}'
row "invoices/{id}/pengajuan" PUT  "/v1/invoices/@ID/pengajuan" '{"items":[]}'
row "menu-plans/{id}"         GET  "/v1/menu-plans/@ID"
row "menu-plans/{id}/export.csv" POST "/v1/menu-plans/@ID/export.csv"
row "schools/{id}"            GET  "/v1/schools/@ID"
row "siswa/{ref}"             GET  "/v1/siswa/@ID"
row "siswa/{ref}/enroll-face" POST "/v1/siswa/@ID/enroll-face"
row "suppliers/{id}/evals"    GET  "/v1/suppliers/@ID/evals"
row "routes/{id}"             GET  "/v1/routes/@ID"
row "routes/{id}/plan"        GET  "/v1/routes/@ID/plan?tanggal=2026-12-02&mode=antar"
row "schedules/{id}"          GET  "/v1/schedules/@ID?date_from=2026-12-01&date_to=2026-12-02"
row "schedules/{id}/{tanggal}" PUT "/v1/schedules/@ID/2026-12-02" '{"items":[]}'
row "sppg/{id}/bahan"         GET  "/v1/sppg/@ID/bahan"
row "sppg/{id}/stok"          GET  "/v1/sppg/@ID/stok"
row "bahan/{kode}"            GET  "/v1/bahan/@ID"
row "devices/link/{code}"     GET  "/v1/devices/link/@ID"
row "siswa/alerts?siswa_id"   GET  "/v1/siswa/alerts?siswa_id=@ID"
row "siswa/sync-status?idem"  GET  "/v1/siswa/sync-status?idempotency_key=@ID"
row "pengajuan/hitung?sppg_id" GET "/v1/pengajuan/hitung?sppg_id=@ID&hari_sekolah=20&porsi_per_hari=100"
row "qc/live/frames/{id}.jpg" GET  "/v1/qc/live/frames/@ID.jpg"
row "qc/live/{camera_id}.jpg" GET  "/v1/qc/live/@ID.jpg"
row "qc/live/alerts?camera_id" GET "/v1/qc/live/alerts?camera_id=@ID"
row "qc/zones?batch_id"       GET  "/v1/qc/zones?batch_id=@ID"
} > /tmp/opencode/idmatrix.tsv
wc -l < /tmp/opencode/idmatrix.tsv
