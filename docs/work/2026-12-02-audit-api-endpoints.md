# 2026-12-02 — Audit endpoint API vs panggilan frontend (curl `:8017`)

**Angka pokok (semua dari perintah di bawah, bukan dari ingatan):**

| Metrik | Nilai | Perintah |
|---|---|---|
| Panggilan frontend **N** | **172** call-site | `for f in <20 file live>; do grep -n '/v1/' $f \| grep -E '(req\|reqJson\|fetch\|useConnectivity)\(' \| grep -vE '^[0-9]+:\s*(//\|\*)' \| wc -l; done \| awk '{s+=$1} END{print s}'` → `172` (daftar 20 file di §2 catatan) |
| Route backend **M** | **162** | `grep -c '^    @app\.' kitchen-qc/app/api.py` → `162` |
| Pasangan cocok **K** | **125** pasangan unik | `comm -12 fe_sorted.txt be_pairs.txt \| wc -l` → `125` (fe = 125 unik dari 172 call-site, be = 162 dinormalisasi `{id}`) |
| GAP route | **0** | `comm -23 fe_sorted.txt be_pairs.txt \| wc -l` → `0` |
| YATIM | **37** | `comm -13 fe_sorted.txt be_pairs.txt \| wc -l` → `37` |

Catatan metodologi: file `api.ts` di admin/dapur/medis/public/sekolah/sopir **tidak** dipakai — entry meng-import `./api.js` (`admin/src/App.tsx:2`, `medis/src/App.tsx:2`, `sekolah/src/App.tsx:10`, `sopir/src/App.tsx:5`, `public/src/App.tsx:5`, `dapur/src/App.tsx:5`). Yang memakai `api.ts` hanya `owner/`. Inventaris pasangan + call-site: `docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt`.

---

## 1. Tujuan

Memetakan setiap panggilan `/v1/...` di tujuh frontend ke route FastAPI yang benar-benar ada di `kitchen-qc/app/api.py`, lalu menguji dengan curl apakah kontrak auth (401), bentuk ID (422), dan ID tidak dikenal (404) dipenuhi — tanpa pytest, tanpa endpoint baru.

**Status backend sebelum audit:** `GET /health` → `404 {"detail":"Not Found"}`, `GET /healthz` → 404, `GET /health/live` → 404, `GET /health/ready` → 404, tetapi `GET /openapi.json` → `200` dan `GET /v1/health` → `200 {"status":"ok","version":"0.1.0","db":"ok"}`. Server hidup; yang tidak ada hanyalah alias `/health`. Audit dilanjutkan (bukan kondisi berhenti §6: server menjawab).

---

## 2. Perubahan — tabel panggilan frontend → backend

Kolom **Bukti** = `curl -s --max-time 15 -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017<path> -w '\nhttp=%{http_code}'`; untuk POST/PUT body `{}` (atau body valid bila disebut di kolom Catatan). Semua baris punya angka HTTP; tidak ada sel kosong.

Status yang dipakai hanya empat: **ADA**, **KONTRAK-ADA-DATA-KOSONG**, **GAP**, **YATIM**. GAP = 0 baris (semua panggilan punya route). Pelanggaran kontrak ID dicatat di kolom Catatan dan dibedah di §3.

| Pasangan (METHOD path) | Call-site (file:baris) | Status | HTTP | Bukti (1 baris, ≤120 char) | Catatan |
|---|---|---|---|---|---|
| `DELETE /v1/providers/{id}` | admin/src/api.js:23 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"provider_not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/bahan` | sekolah/src/api.js:55 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[]}` | 200 dengan koleksi kosong |
| `GET /v1/batches` | admin/src/api.js:13<br>medis/src/api.js:13<br>sekolah/src/api.js:37<br>sopir/src/api.js:28<br>owner/src/api.ts:71 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[],"next":null}` | 200 dengan koleksi kosong |
| `GET /v1/batches/{id}` | sekolah/src/api.js:86<br>sopir/src/api.js:32<br>owner/src/api.ts:304 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/batches/{id}/audit` | admin/src/api.js:17<br>owner/src/api.ts:553 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/batches/{id}/signals` | medis/src/api.js:15<br>sekolah/src/api.js:77<br>owner/src/api.ts:136 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[]}` | 200 items:[] untuk batch tidak dikenal (§3 ID-1) |
| `GET /v1/batches/{id}/waste` | sekolah/src/api.js:34<br>owner/src/api.ts:119 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/batches/{id}/waste-decisions` | owner/src/api.ts:336 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/batches/{id}/waste-panel` | owner/src/wastePanelApi.ts:65 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/batches/{id}/waste-prediction` | owner/src/wastePanelApi.ts:108 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/batches/{id}/waste/prediction` | owner/src/api.ts:343 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"prediksi":null,"alasan":"model_belum_terdaftar"}` | 200 prediksi:null alasan model_belum_terdaftar |
| `GET /v1/cameras` | dapur/src/api.js:74 | **ADA** | 200 | `{"cameras":[{"id":"zz_unknown_id","dapurId":"SPPG-01","name":"zz_unknown_id","rtspUrl":"rtsp://127.0.0.1:18554` | — |
| `GET /v1/cameras/alerts` | dapur/src/labs/CctvTileReal.tsx:18 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"alerts":[]}` | 200 dengan koleksi kosong |
| `GET /v1/cameras/discover` | owner/src/CctvPage.tsx:125 | **ADA** | 200 | `{"items":[{"id":"zz_unknown_id","dapur_id":"SPPG-01","name":"zz_unknown_id","rtsp_url":"rtsp://127.0.0.1:18554` | — |
| `GET /v1/cameras/{id}/alerts` | dapur/src/api.js:75<br>owner/src/CctvPage.tsx:173 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"alerts":[]}` | 200 alerts:[] |
| `GET /v1/cameras/{id}/publish` | owner/src/CctvPage.tsx:147<br>owner/src/CctvPage.tsx:159<br>dapur/src/hooks/useLiveBroadcast.ts:99 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"camera_id":"zz_unknown_id","whip_url":"http://172.24.20.69:19889/zz_unknown_id/whip","hls_url":"http://127.0` | RUSAK-KONTRAK: 200 + mendaftarkan kamera baru untuk id tak dikenal (§3 ID-4) |
| `GET /v1/coldchain/panel` | owner/src/api.ts:267 | **ADA** | 200 | `{"diperbarui_pada":"2026-12-02T10:59:13.063435+00:00","ambang_status":"belum_diputuskan","eskalasi_status":"be` | — |
| `GET /v1/devices/link/{id}` | sekolah/src/api.js:68 | **ADA** | 410 | `{"detail":"kode_kedaluwarsa_atau_terpakai"}` | DEVIASI: kode tak dikenal -> 410, kontrak minta 404 (§3 ID-8) |
| `GET /v1/health` | dapur/src/App.tsx:363<br>dapur/src/components/OfflinePill.tsx:8<br>sekolah/src/App.tsx:90 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"status":"ok","version":"0.1.0","db":"ok"}` | 200 {"status":"ok","db":"ok"} — jalur health yang benar adalah /v1/health, bukan /health |
| `GET /v1/incidents` | medis/src/api.js:21<br>owner/src/api.ts:508 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"kelompok":"aktif","items":[]}` | 200 dengan koleksi kosong |
| `GET /v1/invoices` | owner/src/api.ts:377 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[]}` | 200 dengan koleksi kosong |
| `GET /v1/invoices/{id}` | owner/src/api.ts:386 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/jobs` | admin/src/api.js:28 | **ADA** | 200 | `{"items":[{"job_id":"2fe5762700074a60a51064af67e4f2f6","kind":"compliance_job","status":"pending","attempts":0` | — |
| `GET /v1/jobs/{id}` | admin/src/api.js:31 | **ADA** | 200 | `{"job_id":"2fe5762700074a60a51064af67e4f2f6","kind":"compliance_job","status":"pending","attempts":0,"result":` | — |
| `GET /v1/jobs/{id}/events` | admin/src/api.js:32 (URL builder untuk EventSource) | **ADA** | 200 | `id: 1\nevent: status\ndata: {"job_id":"2fe5...","status":"pending"}` | SSE stream terbuka (bukan JSON) |
| `GET /v1/locations/{id}` | admin/src/api.js:40<br>dapur/src/api.js:81<br>sopir/src/api.js:50 | **ADA** | 200 | `{"items":[{"id":"!!bad","lat":-6.2,"lon":106.8},{"id":"zz_unknown_id","lat":-6.2,...}]}` | — |
| `GET /v1/menu-plans/{id}` | owner/src/api.ts:410 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/nutrition/akg` | dapur/src/api.js:80<br>medis/src/api.js:36 | **ADA** | 200 | `{"items":[{"jk":"semua","usia_min":1,"usia_max":3,"zat":{"energi":1350.0,"protein":20.0,"lemak":45.0,"kh":215.` | — |
| `GET /v1/outbox` | admin/src/api.js:33 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[],"next":null}` | 200 dengan koleksi kosong |
| `GET /v1/panels/o01` | admin/src/api.js:44<br>owner/src/api.ts:523 | **ADA** | 307 | `` | 307 -> /v1/batches/{id}/waste-panel; tanpa batch_id -> 422 batch_id_required |
| `GET /v1/pengajuan/hitung` | owner/src/api.ts:395 | **ADA** | 200 | `{"sppg_id":"SPPG-SEED","hari_sekolah":20,"porsi_per_hari":100,"bahan":[{"kode":"FR005","nama":"Ayam, daging, s` | — |
| `GET /v1/platform/metrics` | admin/src/api.js:34 | **ADA** | 200 | `{"cache_counts":{},"cache_hit_ratio":0.0,"inference_calls":0,"project":"meal-qc"}` | — |
| `GET /v1/prices/benchmark` | sekolah/src/api.js:59 | **ADA** | 422 | `{"detail":"bahan_tidak_ditemukan"}` | 422 bahan_tidak_ditemukan = tabel bahan kosong di DB dev |
| `GET /v1/providers` | admin/src/api.js:20 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[],"capabilities":["chat","vision","stt","embed","tts","rerank","router"],"kinds":["openai_compatible` | 200 dengan koleksi kosong |
| `GET /v1/qc/live/alerts` | dapur/src/api.js:77 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[],"next":null}` | 200 items:[] |
| `GET /v1/qc/live/frames` | owner/src/CctvPage.tsx:167<br>owner/src/CctvPage.tsx:193<br>dapur/src/App.tsx:420<br>dapur/src/labs/CctvTileReal.tsx:17 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"policy_version":"live-policy-1","items":[],"next":null}` | 200 dengan koleksi kosong |
| `GET /v1/qc/live/frames/{id}.jpg` | owner/src/CctvPage.tsx:35 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/qc/live/policy` | dapur/src/App.tsx:418 | **ADA** | 200 | `{"policy_version":"live-policy-1","rule":"bytes_max = 0.30 * uplink_Bps * interval_s","min_interval_s":20,"hys` | — |
| `GET /v1/qc/videos/{id}` | dapur/src/api.js:67 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"video_not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/qc/videos/{id}/digest` | dapur/src/api.js:68 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"video_not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/qc/zones` | dapur/src/api.js:79 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"batch_id":null,"zones":{"terima":{"tone":"none","evidence":[],"confidence":1.0,"gate":"simulasi","text":null` | 200 gate simulasi, batch_id null |
| `GET /v1/routes/{id}` | owner/src/api.ts:470 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 not_found = rute untuk SPPG-SEED belum disusun |
| `GET /v1/routes/{id}/plan` | sopir/src/api.js:31 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["query","tanggal"],"msg":"Field required","input":null}]}` | 422 butuh query tanggal; dengan tanggal -> 404 (rute belum disusun) |
| `GET /v1/schedules/{id}` | sopir/src/api.js:47 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[]}` | 200 items:[] (jadwal belum disusun) |
| `GET /v1/schools` | admin/src/api.js:14<br>medis/src/api.js:14<br>sekolah/src/api.js:44<br>owner/src/api.ts:427 | **ADA** | 200 | `{"items":[{"id":"SCH-SEED-005","nama":"SDN Cahaya 05","sppg_id":"SPPG-SEED","kuota_porsi_per_hari":120,"status` | — |
| `GET /v1/schools/{id}` | sekolah/src/api.js:48 | **ADA** | 200 | `{"id":"SCH-SEED-005","nama":"SDN Cahaya 05","sppg_id":"SPPG-SEED","kuota_porsi_per_hari":120,"status":"terdaft` | — |
| `GET /v1/settings` | owner/src/api.ts:92 | **ADA** | 200 | `{"settings":{"coldchain":{},"triage":{},"harga_bahan":{"AP001":6500,"AP005":14000,"AP021":30000,"CP077":35000,` | — |
| `GET /v1/siswa` | sekolah/src/api-siswa.js:25 | **ADA** | 200 | `{"items":[{"siswa_ref":"00ZUY","school_id":"SCH-SEED-005","nama_samaran":"Siswa-00ZUY","kelas":"5A","alergi":"` | — |
| `GET /v1/siswa/alerts` | medis/src/api.js:25<br>sekolah/src/api.js:88 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"alerts":[],"next":null}` | 200 alerts:[] |
| `GET /v1/siswa/sync-status` | medis/src/api.js:28 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/siswa/{id}` | sekolah/src/api-siswa.js:28 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/sppg` | admin/src/api.js:38<br>owner/src/api.ts:420 | **ADA** | 200 | `{"items":[{"id":"SPPG-SEED","nama":"SPPG Seed Demo","alamat":"Jl. Seed 1","kapasitas_per_hari":30000,"status":` | — |
| `GET /v1/sppg/{id}/bahan` | owner/src/api.ts:444 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"sppg_id":"SPPG-SEED","items":[]}` | 200 dengan koleksi kosong |
| `GET /v1/sppg/{id}/stok` | owner/src/api.ts:465 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"sppg_id":"SPPG-SEED","items":[]}` | 200 dengan koleksi kosong |
| `GET /v1/stats/waste-aggregation` | owner/src/api.ts:498<br>owner/src/api.ts:567 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[],"basis":"agregat_sisa_tercatat","next":null,"per_sumber_data":{"nyata":{"n":0,"rata_rata_pct":null` | 200 dengan koleksi kosong |
| `GET /v1/stats/waste-aggregation/chart` | owner/src/api.ts:503 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"window":7,"points":[],"sumber_data":"nyata"}` | 200 dengan koleksi kosong |
| `GET /v1/stats/waste-trend` | owner/src/wastePanelApi.ts:151 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"window":7,"points":[],"sumber_data":"nyata"}` | 200 dengan koleksi kosong |
| `GET /v1/suppliers/{id}/evals` | owner/src/api.ts:253 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"items":[],"observasi":{"status":"insufficient_data","basis":"observasi","jumlah_evals":0,"skor":null,"confid` | 200 items:[] status insufficient_data |
| `GET /v1/triage/{id}` | admin/src/api.js:37<br>owner/src/api.ts:309 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `GET /v1/vision/verdict/{id}` | dapur/src/hooks/useVisionVerdict.ts:20 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/batches` | public/src/api.js:17<br>owner/src/api.ts:299 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","sppg_id"],"msg":"Field required","input":{}},{"type":"missing","lo` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/batches/{id}/evidence` | sekolah/src/api.js:96<br>sopir/src/api.js:56 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","kind"],"msg":"Field required","input":null},{"type":"missing","loc` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/batches/{id}/incidents` | medis/src/api.js:17<br>owner/src/api.ts:205 | **KONTRAK-ADA-DATA-KOSONG** | 201 | `{"incident_id":"cb7e46af7a674e559ebb74aae47214dc","batch_id":"zz_unknown_id","status":"open","level":1,"sent_a` | RUSAK-KONTRAK: 201 untuk batch tidak dikenal (§3 ID-1) |
| `POST /v1/batches/{id}/incidents/{id}/ack` | medis/src/api.js:19<br>owner/src/api.ts:215 | **KONTRAK-ADA-DATA-KOSONG** | 200 | `{"incident_id":"zz_unknown_id","batch_id":"zz_unknown_id","status":"acked","acked":true,"acked_at":"2026-12-02` | RUSAK-KONTRAK: 200 ack untuk insiden tidak dikenal (§3 ID-1) |
| `POST /v1/batches/{id}/menu-plan` | owner/src/api.ts:155 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/batches/{id}/redistribute` | owner/src/api.ts:196 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","jumlah_porsi"],"msg":"Field required","input":{}},{"type":"missing` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/batches/{id}/signals` | public/src/api.js:20<br>sekolah/src/api.js:80<br>sopir/src/api.js:43 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","source"],"msg":"Field required","input":{}},{"type":"missing","loc` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/batches/{id}/signals/{id}/follow-up` | owner/src/api.ts:173<br>owner/src/api.ts:185 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","oleh"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/batches/{id}/transitions` | sekolah/src/api.js:28<br>sopir/src/api.js:36 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","to"],"msg":"Field required","input":{}},{"type":"missing","loc":["` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/batches/{id}/waste-decisions` | owner/src/api.ts:331 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","jenis"],"msg":"Field required","input":{}},{"type":"missing","loc"` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/cameras` | dapur/src/api.js:73 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","id"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/cameras/{id}/alert` | dapur/src/api.js:76 | **KONTRAK-ADA-DATA-KOSONG** | 201 | `{"alert_id":"35e43e066c8d4ea7a6001b3ff6b20125","camera_id":"zz_unknown_id"}` | RUSAK-KONTRAK: 201 untuk kamera tidak dikenal (§3 ID-4) |
| `POST /v1/copilot/ask` | sekolah/src/api.js:83 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","question"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/copilot/ingest` | admin/src/api.js:43 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","doc_title"],"msg":"Field required","input":{}},{"type":"missing","` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/devices/link` | sekolah/src/api.js:65<br>owner/src/api.ts:433 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","school_id"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/incidents/{id}/ack` | medis/src/api.js:23<br>owner/src/api.ts:287 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"incident tidak ditemukan"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/inspection` | admin/src/api.js:16 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","school_id"],"msg":"Field required","input":{}},{"type":"missing","` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/inspections/{id}/estimate` | dapur/src/components/HumanEstimateInput.tsx:32 | **ADA** | 422 | `{"detail":"human_band_invalid"}` | RUSAK-KONTRAK: 422 human_band_invalid menutupi ID; band valid -> 201 untuk ID apa pun (§3 ID-18) |
| `POST /v1/invoices` | dapur/src/api.js:59<br>owner/src/api.ts:367 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","photo"],"msg":"Field required","input":null}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/invoices/{id}/pay` | owner/src/api.ts:348 | **ADA** | 500 | `Internal Server Error` | RUSAK-500: `store.pay_invoice` tidak ada (api.py:3021, store.py:1435) — FR-1 |
| `POST /v1/jobs` | admin/src/api.js:30 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","kind"],"msg":"Field required","input":{}},{"type":"missing","loc":` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/kitchen-logs/tts` | dapur/src/api.js:43 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found","code":"not_found"}` | 404 not_found = model TTS belum dikonfigurasi (P1, terbatas konfigurasi) |
| `POST /v1/kitchen-logs/voice` | dapur/src/api.js:39 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","audio"],"msg":"Field required","input":null},{"type":"missing","lo` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/menu-plans` | owner/src/api.ts:405 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","sppg_id"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/menu-plans/{id}/export.csv` | owner/src/api.ts:415 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/nl-to-sql` | owner/src/api.ts:224 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","question"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/nutrition/estimate-photo` | medis/src/api.js:31 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","file"],"msg":"Field required","input":null}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/onboarding/schools` | sekolah/src/api.js:74 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","school_id"],"msg":"Field required","input":{}},{"type":"missing","` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/pantangan` | sekolah/src/api.js:71 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","siswa_ref"],"msg":"Field required","input":{}},{"type":"missing","` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/photos/upload` | dapur/src/hooks/usePhotoOutbox.ts:53 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","file"],"msg":"Field required","input":null}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/platform/cache/invalidate` | admin/src/api.js:35 | **ADA** | 200 | `{"removed":0}` | — |
| `POST /v1/platform/eval/ragas` | admin/src/api.js:19 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","rows"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/platform/router/classify` | admin/src/api.js:36 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","question"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/predictors/waste` | admin/src/api.js:45<br>owner/src/api.ts:533 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 not_found = model prediksi belum terdaftar |
| `POST /v1/price-checks` | sekolah/src/api.js:62 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","bahan_kode"],"msg":"Field required","input":{}},{"type":"missing",` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/providers` | admin/src/api.js:21 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","name"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/providers/{id}/models` | admin/src/api.js:25 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"provider_not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/providers/{id}/test` | admin/src/api.js:26 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"provider_not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/qc/live/purge` | owner/src/api.ts:513 | **ADA** | 403 | `{"detail":"forbidden","code":"forbidden","pesan":"Hanya admin yang dapat menghapus frame"}` | RUSAK-OTORISASI: X-Role owner (dikirim frontend) -> 403; X-Role admin -> 200 — FR-2 |
| `POST /v1/qc/photos` | dapur/src/api.js:30<br>dapur/src/App.tsx:805<br>dapur/src/hooks/useLiveBroadcast.ts:60 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","file"],"msg":"Field required","input":null}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/qc/photos/classify-plate` | dapur/src/api.js:71 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","file"],"msg":"Field required","input":null}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/qc/videos` | dapur/src/api.js:65 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","video"],"msg":"Field required","input":null},{"type":"missing","lo` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/rag/ask` | admin/src/api.js:42 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","question"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/routes/{id}/optimize` | owner/src/api.ts:480 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","tanggal"],"msg":"Field required","input":{}},{"type":"missing","lo` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/schools` | sekolah/src/api.js:51 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","nama"],"msg":"Field required","input":{}},{"type":"missing","loc":` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/siswa` | sekolah/src/api-siswa.js:22 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","siswa_ref"],"msg":"Field required","input":{}},{"type":"missing","` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/siswa/alerts/broadcast` | medis/src/api.js:26 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","batch_id"],"msg":"Field required","input":{}},{"type":"missing","l` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/siswa/sync` | medis/src/api.js:27 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","siswa_id"],"msg":"Field required","input":{}},{"type":"missing","l` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/siswa/{id}/enroll-face` | sekolah/src/api-siswa.js:33 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `POST /v1/sppg` | admin/src/api.js:39<br>owner/src/api.ts:438 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","nama"],"msg":"Field required","input":{}},{"type":"missing","loc":` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/sppg/{id}/bahan/import-plan` | owner/src/api.ts:454 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","plan_id"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/sppg/{id}/bahan/pakai` | owner/src/api.ts:459 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","items"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/sse/tickets` | owner/src/CctvPage.tsx:109<br>dapur/src/DapurLiveCctv.tsx:29<br>admin/src/App.tsx:70 | **ADA** | 200 | `{"ticket":"a1a7ae153a3043e688d0d90d82b0f4e3","ttl_s":60}` | — |
| `POST /v1/suppliers/{id}/evals` | owner/src/api.ts:490 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","supplier_id"],"msg":"Field required","input":{}},{"type":"missing"` | 422 = route hidup, body/query belum lengkap |
| `POST /v1/webhooks/coldchain` | dapur/src/api.js:78 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","batch_id"],"msg":"Field required","input":{}},{"type":"missing","l` | 422 = route hidup, body/query belum lengkap |
| `PUT /v1/batches/{id}/waste` | sekolah/src/api.js:31 | **ADA** | 422 | `{"detail":"waste_empty"}` | 422 = route hidup, body/query belum lengkap |
| `PUT /v1/invoices/{id}/koreksi` | owner/src/api.ts:353 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `PUT /v1/invoices/{id}/pengajuan` | owner/src/api.ts:400 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `PUT /v1/locations/{id}/{id}` | admin/src/api.js:41<br>owner/src/api.ts:518 | **ADA** | 422 | `{"detail":[{"loc":["body","lat"],"msg":"Field required"},{"loc":["body","lon"]...}]}` | RUSAK-KONTRAK: dengan body valid -> 200 menulis baris lokasi untuk id apa pun (§3 ID-12) |
| `PUT /v1/providers/{id}` | admin/src/api.js:22 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","name"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |
| `PUT /v1/providers/{id}/default` | admin/src/api.js:24 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"provider_not_found"}` | 404 = data belum ada / id valid tak dikenal |
| `PUT /v1/routes/{id}` | owner/src/api.ts:475 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","sppg_id"],"msg":"Field required","input":{}},{"type":"missing","lo` | 422 = route hidup, body/query belum lengkap |
| `PUT /v1/schedules/{id}/{id}` | owner/src/api.ts:485 | **ADA** | 422 | `{"detail":[{"loc":["body","sppg_id"],"msg":"Field required"},{"loc":["body","tanggal"]...}]}` | RUSAK-KONTRAK: dengan body valid -> 200 untuk sppg tidak dikenal (§3 ID-13) |
| `PUT /v1/settings/{id}` | owner/src/api.ts:102 | **KONTRAK-ADA-DATA-KOSONG** | 404 | `{"detail":"unknown_setting_key"}` | 404 = data belum ada / id valid tak dikenal |
| `PUT /v1/sppg/{id}/bahan` | owner/src/api.ts:449 | **ADA** | 422 | `{"detail":[{"type":"missing","loc":["body","items"],"msg":"Field required","input":{}}]}` | 422 = route hidup, body/query belum lengkap |

### §2b Tabel YATIM — route backend tanpa pemanggil frontend (37)

Bukti per baris = nomor baris route di `kitchen-qc/app/api.py` **dan** `grep -c` pada inventaris pasangan frontend yang hasilnya **0**. Perintah lengkap ada di sel Bukti; jalankan dari root repo.

| Route (backend) | Lokasi | Bukti grep frontend = 0 |
|---|---|---|
| `DELETE /v1/bahan/{id}` | api.py:1300 | `grep -c '^DELETE /v1/bahan/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `DELETE /v1/makanan/{id}` | api.py:1348 | `grep -c '^DELETE /v1/makanan/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `DELETE /v1/schools/{id}` | api.py:2182 | `grep -c '^DELETE /v1/schools/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `DELETE /v1/sppg/{id}` | api.py:2061 | `grep -c '^DELETE /v1/sppg/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /metrics` | api.py:1190 | `grep -c '^GET /metrics$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/bahan/{id}` | api.py:1281 | `grep -c '^GET /v1/bahan/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/batches/{id}/events` | api.py:933 | `grep -c '^GET /v1/batches/{id}/events$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/makanan` | api.py:1321 | `grep -c '^GET /v1/makanan$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/makanan/{id}` | api.py:1329 | `grep -c '^GET /v1/makanan/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/notifications` | api.py:3453 | `grep -c '^GET /v1/notifications$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/pengajuan/rekap` | api.py:3077 | `grep -c '^GET /v1/pengajuan/rekap$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/photos/{id}` | api.py:3711 | `grep -c '^GET /v1/photos/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/qc/live/{id}.jpg` | api.py:2473 | `grep -c '^GET /v1/qc/live/{id}.jpg$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/qc/live/{id}.mjpeg` | api.py:3110 | `grep -c '^GET /v1/qc/live/{id}.mjpeg$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/qc/live/{id}/events` | api.py:911 | `grep -c '^GET /v1/qc/live/{id}/events$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/qc/videos/{id}/segmen/{id}/snapshot` | api.py:3997 | `grep -c '^GET /v1/qc/videos/{id}/segmen/{id}/snapshot$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/schools/{id}/diet-summary` | api.py:2213 | `grep -c '^GET /v1/schools/{id}/diet-summary$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/schools/{id}/targets` | api.py:2192 | `grep -c '^GET /v1/schools/{id}/targets$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/siswa/alerts/events` | api.py:964 | `grep -c '^GET /v1/siswa/alerts/events$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `GET /v1/sppg/{id}` | api.py:2042 | `grep -c '^GET /v1/sppg/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/bahan` | api.py:1263 | `grep -c '^POST /v1/bahan$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/batches/bulk-action` | api.py:1092 | `grep -c '^POST /v1/batches/bulk-action$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/broadcasts` | api.py:1068 | `grep -c '^POST /v1/broadcasts$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/kitchen-logs/temperature` | api.py:4175 | `grep -c '^POST /v1/kitchen-logs/temperature$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/makanan` | api.py:1310 | `grep -c '^POST /v1/makanan$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/notifications/{id}/read` | api.py:3470 | `grep -c '^POST /v1/notifications/{id}/read$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/push/subscribe` | api.py:3481 | `grep -c '^POST /v1/push/subscribe$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/qc/live/alerts` | api.py:4025 | `grep -c '^POST /v1/qc/live/alerts$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/qc/videos/{id}/analyze` | api.py:3929 | `grep -c '^POST /v1/qc/videos/{id}/analyze$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `POST /v1/qc/videos/{id}/segments` | api.py:3894 | `grep -c '^POST /v1/qc/videos/{id}/segments$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/bahan/{id}` | api.py:1289 | `grep -c '^PUT /v1/bahan/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/batches/{id}/waste-decisions` | api.py:4951 | `grep -c '^PUT /v1/batches/{id}/waste-decisions$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/makanan/{id}` | api.py:1337 | `grep -c '^PUT /v1/makanan/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/makanan/{id}/komposisi` | api.py:1355 | `grep -c '^PUT /v1/makanan/{id}/komposisi$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/schools/{id}` | api.py:2171 | `grep -c '^PUT /v1/schools/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/schools/{id}/targets` | api.py:2202 | `grep -c '^PUT /v1/schools/{id}/targets$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |
| `PUT /v1/sppg/{id}` | api.py:2050 | `grep -c '^PUT /v1/sppg/{id}$' docs/work/2026-12-02-audit-api-endpoints-fe-pairs.txt` -> 0 |

**Kesimpulan §2:** 125/125 pasangan punya route. Tidak ada satu pun panggilan frontend yang menabrak 404 "Not Found" routing — semua 404 yang muncul adalah `not_found` dari handler (data belum ada) atau dari ID yang tidak dikenal.

---

## 3. Bukti — tabel rantai ID (input/pilih di frontend)

Bentuk salah = `!!bad` (gagal `^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$`), valid-tak-ada = `zz_unknown_id`. Kontrak: **salah bentuk → 422**, **valid tak ada → 404 + detail string**.

| # | ID | Nilai dari mana | Endpoint konsumen | Salah bentuk `!!bad` | Valid tak ada `zz_unknown_id` | Vonis |
|---|---|---|---|---|---|---|
| ID-1 | `batch_id` | `GET /v1/batches` → `items[].batch_id` (`admin/src/api.js:13`, `medis/src/api.js:13`, `sekolah/src/api.js:37`, `sopir/src/api.js:28`, `owner/src/api.ts:71`) — **DB dev kosong: `{"items":[],"next":null}`**, jadi rantai tidak bisa dijalankan end-to-end | 17 endpoint batch (§2) | `404 not_found` (bukan 422) di 11 endpoint; `200` di `/signals`, `/waste/prediction`; `201` di `POST /incidents`; `200 acked:true` di `…/incidents/{id}/ack` | `404` di 11; `200 items:[]` di 2; `201` di `POST /incidents`; `200 acked` di ack | **PUTUS** |
| ID-2 | `school_id` | `GET /v1/schools` → `items[].id` (`SCH-SEED-005`) | `GET /v1/schools/{id}`, `PUT /v1/locations/school/{id}`, `POST /v1/onboarding/schools` | `GET` → `404 {"detail":"not_found"}` | `GET` → `404 {"detail":"not_found"}` | **PUTUS** (salah bentuk harus 422) |
| ID-3 | `sppg_id` | `GET /v1/sppg` → `items[].id` (`SPPG-SEED`) | `GET /v1/sppg/{id}/bahan`, `/stok`, `PUT /v1/sppg/{id}/bahan`, `GET/PUT /v1/routes/{id}`, `GET /v1/schedules/{id}`, `PUT /v1/schedules/{id}/{tanggal}` | `/bahan` `404 not_found`; `PUT /schedules/{id}/{tanggal}` dengan body valid → **`200`** (menulis jadwal untuk SPPG yang tidak ada) | `404 not_found` di `/bahan`; `200` di `PUT /schedules/...` | **PUTUS** (2 arah) |
| ID-4 | `camera_id` | `GET /v1/cameras` → `cameras[].id` (`dapur/src/api.js:74`) | `GET /v1/cameras/{id}/alerts`, `POST /v1/cameras/{id}/alert`, `GET /v1/cameras/{id}/publish`, `GET /v1/qc/live/{id}.jpg` | `/alerts` `404 camera_not_found`; `/publish` **`422 invalid_camera_id`** ✔; `/qc/live/!!bad.jpg` `404 unknown_camera` | `/alerts` `200 {"alerts":[]}`; `/publish` **`200` + mendaftarkan kamera baru** (efek samping: muncul di `GET /v1/cameras`); `POST /alert` **`201`** | **PUTUS** |
| ID-5 | `invoice_id` | `GET /v1/invoices` → `items[].invoice_id` — **kosong** | `GET /v1/invoices/{id}`, `POST …/pay`, `PUT …/koreksi`, `PUT …/pengajuan` | `404 not_found`; `POST /pay` → **`500`** | `404 not_found`; `POST /pay` → **`500`** | **PUTUS** |
| ID-6 | `siswa_ref` | `GET /v1/siswa?school_id=SCH-SEED-005` → `items[].siswa_ref` (`00ZUY`) | `GET /v1/siswa/{ref}`, `POST /v1/siswa/{ref}/enroll-face` | `404 not_found` | `404 not_found`; `00ZUY` → `200` ✔ | **PUTUS** (salah bentuk harus 422) |
| ID-7 | `bahan_kode` | `GET /v1/bahan` → `items[].kode` — **kosong** | `GET /v1/bahan/{kode}`, `GET /v1/prices/benchmark?bahan_kode=` | `404 not_found`; benchmark `422 bahan_tidak_ditemukan` | `404 not_found` | **PUTUS** (422 hanya karena tabel kosong, bukan validasi bentuk) |
| ID-8 | kode device link | `POST /v1/devices/link` → `{"code":"9ed74bd6…"}` (`201`) | `GET /v1/devices/link/{code}` | kode nyata → `200 {"sekolah":{…}}` ✔; `!!bad` → `410` | `410 kode_kedaluwarsa_atau_terpakai` (kontrak minta **404**) | **PUTUS** (410 ≠ 404/422) |
| ID-9 | `idempotency_key` | dibuat klien (uuid) | `GET /v1/siswa/sync-status?idempotency_key=` | `404 not_found` | `404 not_found` | **PUTUS** (salah bentuk harus 422) |
| ID-10 | `provider_id` | `GET /v1/providers` → `items[].provider_id` — **kosong** | `PUT/DELETE /v1/providers/{id}`, `…/default`, `…/models`, `…/test` | `404 provider_not_found` | `404 provider_not_found` | **PUTUS** |
| ID-11 | `job_id` | `GET /v1/jobs` → `items[].job_id` (`2fe57627…`) | `GET /v1/jobs/{id}`, `GET /v1/jobs/{id}/events` | `404 job_not_found` | `404 job_not_found`; id nyata → `200` ✔ | **PUTUS** |
| ID-12 | `kind` + `ref_id` lokasi | `kind` = pilihan enum (`school`/`sppg`/…), `ref_id` = id dari select sekolah/SPPG | `GET /v1/locations/{kind}`, `PUT /v1/locations/{kind}/{ref_id}` | `kind` asing → **`422 kind_tidak_dikenal`** ✔; `ref_id` `!!bad` + body `{"lat":-6.2,"lon":106.8}` → **`200`** (menulis baris `{"id":"!!bad"}` ke `GET /v1/locations/school`) | `PUT` dengan `zz_unknown_id` → `200` (menulis baris) | **PUTUS** di `ref_id`; `kind` ✔ |
| ID-13 | `plan_id` menu | `POST /v1/menu-plans` → `id` (belum ada plan di DB) | `GET /v1/menu-plans/{id}`, `POST /v1/menu-plans/{id}/export.csv` | `404 not_found` | `404 not_found` | **PUTUS** |
| ID-14 | `video_id` | `POST /v1/qc/videos` → `202` + id | `GET /v1/qc/videos/{id}`, `…/digest` | `404 video_not_found` | `404 video_not_found` | **PUTUS** |
| ID-15 | `incident_id` | `POST /v1/batches/{id}/incidents` → `incident_id` | `POST /v1/incidents/{id}/ack`, `POST /v1/batches/{id}/incidents/{id}/ack` | global ack → `404 "incident tidak ditemukan"` ✔; batch-scoped ack → **`200 acked:true`** | global ack `404` ✔; batch-scoped **`200 acked:true`** (mengarang ack) | **PUTUS** di jalur batch-scoped |
| ID-16 | `signal_id` | `GET /v1/batches/{id}/signals` → `items[].signal_id` | `POST /v1/batches/{id}/signals/{id}/follow-up` | dengan body `{"oleh":"audit"}` → `404 not_found` | `404 not_found` | **PUTUS** |
| ID-17 | `inspection_id` | `POST /v1/inspection` → `{"id":"ea4dbbca…"}` (`201`) | `POST /v1/inspections/{id}/estimate` | body `{"human_band":"sedikit"}` → **`201 {"id":"!!bad"}`** (menulis estimasi untuk inspeksi yang tidak ada) | **`201 {"id":"zz_unknown_id"}`** | **PUTUS** (2 arah) |
| ID-18 | `tanggal` | date picker (`owner/src/api.ts:485`, `sopir/src/api.js:31`) | `GET /v1/routes/{id}/plan?tanggal=`, `PUT /v1/schedules/{id}/{tanggal}` | tanpa `tanggal` → `422` field required ✔ | `tanggal=2026-12-02` + SPPG nyata → `404 not_found` (rute belum disusun) | **SEBAGIAN** — bentuk tanggal tidak divalidasi (OPEN-QUESTION OQ-2) |
| ID-19 | `batch_id` di `panels/o01` | select batch (owner/admin) | `GET /v1/panels/o01?batch_id=` | **`307`** redirect ke `/v1/batches/!!bad/waste-panel` (validasi tidak jalan) | `307` → `/v1/batches/zz_unknown_id/waste-panel` | **PUTUS** (307 ≠ 422/404) |

**Rantai yang putus = 18 dari 19** (ID-1…ID-17, ID-19); 1 sebagian (ID-18). Satu-satunya input yang benar-benar patuh adalah `kind` enum lokasi (ID-12, `422 kind_tidak_dikenal`) dan `GET /v1/cameras/{id}/publish` untuk *bentuk* saja (`422 invalid_camera_id`) — perilaku "tidak ada" tetap salah.

Bukti mentah tiap sel dihasilkan skrip `docs/work/2026-12-02-audit-api-endpoints-idmatrix.sh` (57 baris `label<TAB>METHOD path<TAB>respons bentuk salah<TAB>respons id tak dikenal`). Jalankan: `bash docs/work/2026-12-02-audit-api-endpoints-idmatrix.sh` — menulis `/tmp/opencode/idmatrix.tsv`, lalu `awk -F'\t' '{print $1, $3, $4}' /tmp/opencode/idmatrix.tsv`.

---

## 4. Keputusan — yang perlu dibuat/diperbaiki (MAKS 5, urut likelihood × dampak)

**Endpoint baru: 0.** GAP route = 0 (`comm -23` → 0 baris), dan kontrak §4 melarang endpoint baru. Lima item di bawah adalah perbaikan pada route yang sudah ada.

**FR-1 — `POST /v1/invoices/{id}/pay` 500.** Likelihood: pasti (setiap klik "Bayar" owner) × dampak: tinggi (alur bayar mati).
- Given nota `INV-X` ada, When owner menekan Bayar, Then `200 {"status":"lunas"}`; Given nota tidak ada, Then `404 {"detail":"not_found"}` — bukan 500.
- Akar: `api.py:3021` memanggil `store.pay_invoice(conn, invoice_id)`, fungsi itu **tidak ada** di `kitchen-qc/app/store.py` (`grep -n "def pay_invoice" kitchen-qc/app/store.py` → 0 hasil; `store.py:1435` juga memanggil nama telanjang `pay_invoice(...)`).
- Verifikasi: `curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" -d '{"invoice_id":"zz_unknown_id"}' http://127.0.0.1:8017/v1/invoices/zz_unknown_id/pay -w '\nhttp=%{http_code}'` → sekarang `Internal Server Error http=500`, harus `{"detail":"not_found"} http=404`.

**FR-2 — `POST /v1/qc/live/purge` menolak peran yang dikirim frontend.** Likelihood: pasti (tombol purge owner) × dampak: sedang (fitur mati, data tidak rusak).
- Given `X-Role: owner` (persis yang dikirim `owner/src/api.ts:513`), When purge dipanggil, Then `200 {"purged":N}`; Given peran tanpa izin, Then `403` dengan pesan yang menyebut peran yang diizinkan.
- Verifikasi: `curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" -H "X-Role: owner" -d '{}' http://127.0.0.1:8017/v1/qc/live/purge -w '\nhttp=%{http_code}'` → sekarang `403 forbidden "Hanya admin yang dapat menghapus frame"`; dengan `-H "X-Role: admin"` → `200 {"purged":0}`.

**FR-3 — Validasi bentuk ID sekali di pintu masuk (422), bukan 404/200.** Likelihood: pasti (setiap path param) × dampak: tinggi (kontrak API + keamanan: 404 untuk input rusak menyamarkan kesalahan klien).
- Given path param gagal `^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$`, When endpoint dipanggil, Then `422 {"detail":"invalid_id"}`; Given bentuk valid tapi baris tidak ada, Then `404` dengan detail spesifik (`unknown_camera`, `camera_not_found`, …) — bukan `not_found` generik.
- Cakupan minimum (17 endpoint yang sekarang 404/200): `batches/{id}`, `batches/{id}/audit`, `batches/{id}/waste`, `triage/{id}`, `jobs/{id}`, `providers/{id}`, `cameras/{id}/alerts`, `qc/videos/{id}`, `vision/verdict/{id}`, `invoices/{id}`, `menu-plans/{id}`, `schools/{id}`, `siswa/{ref}`, `routes/{id}`, `sppg/{id}/bahan`, `bahan/{kode}`, `siswa/sync-status`.
- Verifikasi (satu contoh, ulangi per endpoint): `curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/batches/!!bad -w '\nhttp=%{http_code}'` → sekarang `404 not_found`, harus `422`.

**FR-4 — Endpoint tulis wajib 404 bila induknya tidak ada.** Likelihood: tinggi (input lapangan salah ketik) × dampak: tinggi (data palsu masuk DB: insiden, ack, alert, lokasi, jadwal, estimasi).
- Given `batch_id`/`camera_id`/`inspection_id`/`sppg_id` tidak ada, When POST/PUT dijalankan, Then `404` dan **tidak ada baris baru**; Given ada, Then status sekarang tetap.
- Terbukti membuat data untuk ID palsu: `POST /v1/batches/zz_unknown_id/incidents` → `201 {"incident_id":"cb7e46af…"}`, `POST …/incidents/zz_unknown_id/ack` → `200 acked:true`, `POST /v1/cameras/zz_unknown_id/alert` → `201 {"alert_id":"35e43e06…"}`, `PUT /v1/locations/school/zz_unknown_id` → `200` + baris baru, `PUT /v1/schedules/zz_unknown_id/2026-12-02` → `200`, `POST /v1/inspections/zz_unknown_id/estimate` → `201`.
- Verifikasi: `curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" -d '{}' http://127.0.0.1:8017/v1/batches/zz_unknown_id/incidents -w '\nhttp=%{http_code}'` → sekarang `201`, harus `404`; lalu `curl -s -H "X-Api-Key: dev-admin-token" "http://127.0.0.1:8017/v1/incidents" -w '\nhttp=%{http_code}'` untuk memastikan tidak bertambah.

**FR-5 — `GET /v1/cameras/{id}/publish` tidak boleh mendaftarkan kamera.** Likelihood: sedang (hanya dibuka saat live CCTV) × dampak: sedang (tabel kamera tercemar, CCTV hantu).
- Given `camera_id` tidak ada, When publish dipanggil, Then `404 camera_not_found`; Given ada, Then `200 {"whip_url","hls_url"}` tanpa efek samping tulis.
- Verifikasi: `curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras/zz_baru_1/publish -w '\nhttp=%{http_code}'` → sekarang `200` dengan `whip_url` untuk kamera yang belum pernah dibuat, lalu `curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras` menampilkan `zz_baru_1`.

---

## 5. Open question

| ID | Pertanyaan | Dampak bila salah |
|---|---|---|
| OQ-1 | Apakah kontrak "salah bentuk → 422" memang diinginkan untuk **semua** path param, termasuk yang hari ini 404 (`batches/{id}`)? Mengubah ke 422 mengubah perilaku 17 endpoint sekaligus. | Klien lama yang mengandalkan 404 akan melihat 422; test yang ada (bila nanti ditulis) harus mengikuti keputusan ini. |
| OQ-2 | Format `tanggal` (`YYYY-MM-DD`) tidak divalidasi; nilai `2026-13-45` belum diuji. Perlu 422? | Salah format bisa masuk ke query DB dan menghasilkan 500. |
| OQ-3 | `GET /v1/panels/o01?batch_id=` → `307` ke `/v1/batches/{id}/waste-panel`. Apakah redirect ini disengaja (alias) atau sisa refactor? | Frontend `fetch` mengikuti redirect sehingga tampak jalan; klien non-browser bisa gagal. |
| OQ-4 | `X-Role: owner` vs `admin` untuk purge: siapa yang berhak? Frontend mengirim `owner` (`owner/src/api.ts:513`). | Salah satu sisi harus diubah; sekarang tombol owner selalu 403. |
| OQ-5 | `detail` 404 generik `not_found` (bukan `unknown_camera`/`camera_not_found`) dipakai 11 endpoint. Apakah detail spesifik diwajibkan kontrak? | Pesan ke pengguna tidak bisa dibedakan antara "ID salah" dan "data kosong". |

---

## 6. Yang dilewati (jujur)

1. **pytest tidak dijalankan** — dilarang user (fixture truncate). Tidak ada test regresi untuk FR-1…FR-5; verifikasi hanya curl. Wajib ditambahkan setelah larangan dicabut.
2. **`POST` dengan body lengkap tidak diuji untuk semua endpoint** — 47 baris §2 dibuktikan lewat `422` validasi body (`{}`), yang membuktikan route hidup tetapi bukan alur sukses. Yang diuji dengan body valid hanya: `transitions`, `follow-up`, `waste-decisions`, `schedules PUT`, `locations PUT`, `invoices/pay`, `inspections/{id}/estimate`, `incidents`, `inspection`, `devices/link`, `redistribute` (kena `422 verifikasi_suhu_required`).
3. **Rantai batch tidak bisa dijalankan end-to-end** — `GET /v1/batches` → `{"items":[],"next":null}`; tidak ada satu batch pun di DB dev. 17 endpoint batch hanya terbukti "route hidup", bukan "data mengalir".
4. **Unggah berkas (multipart) tidak diuji dengan berkas nyata** — `qc/photos`, `qc/videos`, `kitchen-logs/voice`, `invoices`, `photos/upload`, `nutrition/estimate-photo`, `batches/{id}/evidence`, `siswa/{ref}/enroll-face` hanya `422 file required`.
5. **SSE hanya dibuka 1x** (`/v1/jobs/{id}/events` → frame pertama), tidak diuji putus-sambung atau `/v1/siswa/alerts/events`.
6. **Gateway AI nyata tidak dipanggil** — `kitchen-logs/tts` → `404 not_found` (model TTS belum dikonfigurasi), `predictors/waste` → `404 not_found`. Tidak ada bukti inferensi nyata di audit ini.
7. **Data dev tercemar oleh audit ini** (DB dev dipakai bersama): baris `locations` id `!!bad` dan `zz_unknown_id`; kamera `zz_unknown_id` (dibuat oleh efek samping `GET /publish`); insiden + ack untuk `zz_unknown_id`; alert kamera `zz_unknown_id`; 1 baris jadwal `zz_unknown_id`; 2 baris estimasi inspeksi (`!!bad`, `zz_unknown_id`); 1 device link; 1 job `compliance_job`. Tidak dihapus (tidak ada endpoint hapus untuk sebagian besar; menghapus manual lewat psql di luar lingkup audit).
8. **`/v1/health` yang dipakai frontend bukan `/health`** — dokumentasi/healthcheck lama menyebut `/health`; itu 404. Tidak diubah di audit ini (bukan lingkup endpoint).
9. **Rate limit 60/menit** (`config.py:141`) membuat sweep harus di-pace 1,15 dtk/req; 4 baris kena `429` dan diulang setelah 20 dtk. Angka HTTP final yang dicatat adalah hasil setelah retry.
10. **Worktree** `~/abc26-audit-api` (branch `audit/api-endpoints`) hanya berisi `kitchen-qc/` + `frontend/` (sparse-checkout). Work log ini ditulis di repo utama `docs/work/` karena `docs/` sengaja tidak di-checkout di worktree.
11. **15 blok mermaid gagal dirender — bukan dari tugas ini.** `./render-diagrams.sh` → `blok: 115, gagal: 15, svg: 159`; diagram audit ini **berhasil** (`docs/diagrams/2026-12-02-audit-api-endpoints-01-flowchart.svg`). 15 kegagalan semuanya di `docs/work/2026-12-01-ticket-*.md` (`f01-f15` 9 blok, `f31-f45` 5 blok, `frontend-end-to-end` 1 blok) — file itu tidak saya sentuh (`git status --porcelain docs/work/` tidak menampilkan satu pun `2026-12-01-ticket-*`). Tidak diperbaiki: di luar lingkup audit endpoint.
12. **`scripts/verify_docs.py` dijalankan mode `--fast`** (mode penuh menjalankan pytest, dilarang). Hasil: `FAIL: 21 masalah` — **nol** di antaranya menyebut file ini (`grep -c "2026-12-02-audit-api-endpoints.md"` → `0`); ke-21 masalah ada di work log lain (`2026-12-01-ticket-*`, `2026-12-02-audit-ui-ux-owner`, `-cctv-discover-join`, `-dapur-live-preview`, `-owner-hifi-master`, `-stream-nyata-whip`, `-triage-500-rag-hidup`). Tidak diperbaiki: di luar lingkup.

---

## 7. Next step

1. Terapkan FR-1 (`store.pay_invoice`) — satu fungsi, bukti `POST /v1/invoices/{id}/pay` → `404`/`200`, bukan `500`.
2. Terapkan FR-4 dulu untuk endpoint yang **membuat** baris (insiden, ack, alert, lokasi, jadwal, estimasi): cek induk ada sebelum tulis.
3. Baru FR-3 (validator bentuk ID global) setelah OQ-1 dijawab, karena mengubah 17 endpoint sekaligus.
4. Isi DB dev dengan 1 batch nyata (`POST /v1/batches`) supaya 17 endpoint batch bisa diuji 200, bukan hanya 404.
5. Tulis test regresi FR-1…FR-5 begitu larangan pytest dicabut.

## 8. Dampak per fitur

| Fitur | Bukti/Test yang dipakai | Dampak bila rusak |
|---|---|---|
| F01 foto ompreng → verdict | `POST /v1/qc/photos` → `422 file required`; `GET /v1/vision/verdict/{id}` → `404 not_found` (§2) | Dapur tidak bisa mengunggah/verdict; hero flow mati |
| F03 voice note | `POST /v1/kitchen-logs/voice` → `422 audio required`; `POST /v1/kitchen-logs/tts` → `404 not_found` | Log suara tidak masuk; konfirmasi TTS tidak berbunyi (model belum dikonfigurasi) |
| F04 nota/invoice | `GET /v1/invoices` → `200 items:[]`; `POST …/pay` → **`500`** | Owner tidak bisa menandai lunas; FR-1 |
| F05 rencana menu | `POST /v1/menu-plans` → `422 sppg_id required`; `GET /v1/menu-plans/{id}` → `404`; `POST …/export.csv` → `404` | Ekspor CSV menu gagal untuk plan yang tidak ada |
| F06 rute & jadwal sopir | `GET /v1/routes/SPPG-SEED/plan?tanggal=…` → `404 not_found`; `GET /v1/schedules/SPPG-SEED` → `200 items:[]` | Sopir tidak dapat rencana rute hari ini (data belum disusun) |
| F07 sinyal lapangan | `POST /v1/batches/{id}/signals` → `422 source required`; `GET …/signals` → `200 items:[]` | Sinyal sekolah/sopir tidak tercatat bila batch kosong |
| Insiden & triase | `POST …/incidents` → **`201` untuk batch palsu**; `POST …/ack` → **`200` untuk insiden palsu**; `GET /v1/triage/{id}` → `404` | Data insiden palsu masuk DB; medis bisa meng-ack insiden yang tidak ada (FR-4) |
| Live CCTV owner | `POST /v1/sse/tickets` → `200`; `GET /v1/qc/live/frames` → `200 items:[]`; `POST /v1/qc/live/purge` → **`403`**; `GET /v1/cameras/{id}/publish` → **`200` + auto-daftar** | Purge mati untuk owner (FR-2); tabel kamera tercemar (FR-5) |
| Dapur 3D / zona | `GET /v1/qc/zones` → `200 gate simulasi` | Zona tampil "simulasi" — jangan diklaim nyata |
| Admin platform (provider/job/outbox) | `GET /v1/providers` → `200 items:[]`; `GET /v1/jobs` → `200` dengan 1 job; `GET /v1/outbox` → `200 items:[]` | Registry provider kosong: tidak ada model aktif, semua fitur AI "terbatas konfigurasi" |
| Sekolah & siswa | `GET /v1/schools/{id}` → `200`; `GET /v1/siswa?school_id=` → `200` (siswa `00ZUY`); `GET /v1/siswa/{ref}` → `404` untuk id asing | Data siswa nyata ada; enrol-face & alert tetap jalan |
| Device link | `POST /v1/devices/link` → `201` + `code`; `GET /v1/devices/link/{code}` → `200 {"sekolah":…}` | Pairing perangkat jalan; kode kedaluwarsa balas `410` bukan `404` |
| Kontrak auth | 6 endpoint tanpa `X-Api-Key` → `401` (`/v1/batches`, `/v1/cameras`, `/v1/schools`, `/v1/invoices`, `/v1/providers`, `/v1/qc/live/policy`) | Bila satu endpoint lupa `_authed`, data terbuka tanpa key |

---

## Perintah reproduksi (semua sudah dijalankan, hasil di atas)

```bash
# 0. backend hidup?
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8017/openapi.json      # 200
curl -s http://127.0.0.1:8017/v1/health                                          # {"status":"ok",...}

# 1. N call-site frontend (172)
cd ~/abc26-audit-api/frontend
for f in admin/src/api.js dapur/src/api.js medis/src/api.js public/src/api.js \
         sekolah/src/api.js sekolah/src/api-siswa.js sopir/src/api.js owner/src/api.ts \
         owner/src/CctvPage.tsx owner/src/wastePanelApi.ts dapur/src/App.tsx \
         dapur/src/labs/CctvTileReal.tsx dapur/src/hooks/useVisionVerdict.ts \
         dapur/src/hooks/usePhotoOutbox.ts dapur/src/hooks/useLiveBroadcast.ts \
         dapur/src/components/HumanEstimateInput.tsx dapur/src/components/OfflinePill.tsx \
         dapur/src/DapurLiveCctv.tsx admin/src/App.tsx sekolah/src/App.tsx; do
  grep -n '/v1/' "$f" | grep -E '(req|reqJson|fetch|useConnectivity)\(' \
    | grep -vE '^[0-9]+:\s*(//|\*)' | wc -l
done | awk '{s+=$1} END{print s}'

# 2. M route backend (162)
grep -c '^    @app\.' ~/abc26-audit-api/kitchen-qc/app/api.py

# 3. K pasangan cocok (125) / GAP (0) / YATIM (37)
sed -E 's/\{[a-z_]+\}/{id}/g' routes.txt | awk -F'|' '{print toupper($2)" "$3}' | sort -u > be_pairs.txt
comm -12 fe_sorted.txt be_pairs.txt | wc -l
comm -23 fe_sorted.txt be_pairs.txt | wc -l
comm -13 fe_sorted.txt be_pairs.txt | wc -l
```

## Diagram alur audit

```mermaid
flowchart TD
  A[frontend/*/src grep /v1/] --> B[172 call-site]
  B --> C[normalisasi path -> 125 pasangan unik]
  D[api.py grep @app.] --> E[162 route]
  C --> F{comm cocok?}
  E --> F
  F -->|125| G[ADA / KONTRAK-ADA-DATA-KOSONG]
  F -->|0| H[GAP route]
  F -->|37| I[YATIM]
  G --> J[curl :8017 per pasangan]
  J --> K{bentuk ID salah?}
  K -->|404 atau 200| L[PUTUS -> FR-3/FR-4/FR-5]
  K -->|422| M[patuh]
```
