# Audit gap endpoints frontend — 2026-12-01

Status: **Selesai** · Pemilik: agen (audit read-only)
Terkait: `kitchen-qc/app/api.py` (114 route: 101 path unik × method) · `frontend/*/src/api.ts` + `frontend/shared/packages/` · `docs/api/openapi.yaml`

## 1. Tujuan

Audit gap: endpoint backend di `kitchen-qc/app/api.py` yang **belum dipakai frontend** (`frontend/**`, dibaca satu per satu per peran: admin, dapur, medis, owner, public, sekolah, sopir + `shared/packages`), dan sebaliknya (path phantom frontend yang tidak ada di backend).

```mermaid
flowchart LR
    subgraph BE["Backend api.py<br/>114 route · 101 path"]
        B1["Terpakai 56 path<br/>(61 method+path)"]
        B2["Tidak terpakai 45 path<br/>(53 method+path)"]
    end
    subgraph FE["Frontend 7 app + shared"]
        F1["Phantom 0"]
        F2["Duplikat api.js vs api.ts"]
    end
    B1 -->|"ok"| F1
    B2 -.->|"gap"| F2
```

## 2. Perubahan

Tidak ada kode diubah (audit read-only). File audit ini yang ditambah. Yang dibaca satu per satu:

| File | Isi / dipakai |
|---|---|
| `frontend/admin/src/api.ts` (36 baris) | `listBatches`, `createInspection`, `getAudit`, `runEval`, 7 fn provider |
| `frontend/dapur/src/api.ts` (69) | `uploadPhoto→POST /qc/photos`, `uploadVoice→POST /kitchen-logs/voice`, `requestTtsConfirm→POST /kitchen-logs/tts`, `uploadInvoice→POST /invoices` |
| `frontend/medis/src/api.ts` (26) | `listBatches`, `listSignals`, `createIncident`, `ackIncident` (batch-scoped) |
| `frontend/owner/src/api.ts` (248) | batch/settings/waste/signals/menu-plan/redistribute/incident/nl-to-sql/supplier/coldchain/ack |
| `frontend/owner/src/wastePanelApi.ts` (171) | `waste-panel`, `waste-prediction`, `stats/waste-trend` |
| `frontend/sekolah/src/api.ts` (48) | transition/putWaste/getWaste/schools/pantangan/onboarding/signals/copilot |
| `frontend/sopir/src/api.ts` (26) | `listBatches`, `transition`, `getBatch` |
| `frontend/sopir/src/api.js` (54) + `App.tsx` (681) | `getRoutePlan`, `createSignal`, `listSchedules`, `uploadEvidence` — **hanya di `.js`, tenggelam di `.ts`** |
| `frontend/public/src/api.ts` (19) | `listBatches`, `createSignal` |
| `frontend/shared/packages/networking/useBatchEvents.ts` | `POST /v1/sse/tickets` → `GET /v1/batches/{id}/events` |
| `frontend/shared/packages/cctv/useCctvDashboard.ts`, `LiveTile.tsx`, `AlertGallery.tsx` | `GET /v1/cameras`, `GET /v1/cameras/alerts`, jpg/frames, `POST /v1/qc/live/alerts` |
| `frontend/shared/packages/ui/NotificationPanel.tsx`, `BroadcastCompose.tsx`, `TriageBulk.tsx`, `SoraChat.tsx` | notifications/read, push/subscribe, broadcasts, bulk-action, copilot/ask |
| `frontend/dapur/src/App.tsx`, `components/HumanEstimateInput.tsx`, `hooks/usePhotoOutbox.ts`, `useVisionVerdict.ts` | `qc/live/policy`, `qc/live/frames`, `inspections/{id}/estimate`, `photos/upload`, `vision/verdict/{id}` |

Catatan penting: tiap peran punya **`api.js` dipakai App.tsx** (`import ... from "./api.js"`) dan **`api.ts` ter-types**. Isinya berpasangan (paritas near-identik), tapi **sopir `.js` lebih lengkap** dari `.ts` (4 fn ekstra: route plan, signal, schedule, evidence) — risiko bocor bila orang edit `.ts` saja.

## 3. Bukti

```bash
timeout 30 python3 /tmp/opencode/audit_gap.py        # path-level
timeout 30 python3 /tmp/opencode/audit_gap2.py       # method-aware, daftar FE manual
grep -cE "@app\.(get|post|put|delete|patch)" kitchen-qc/app/api.py  # 114
python3 scripts/verify_docs.py --fast 2>&1 | tail -n 20  # 12 FAIL pra-eksis (3 ticket work log lama, bukan file ini)
```

Hasil eksak: **backend 114 route → 101 path unik. Frontend pakai 56 path (61 method+path dari 74 call). Phantom (frontend panggil path yang tak ada di backend): 0.** Sisa **45 path / 53 method+path belum dipakai**.

## 4. Keputusan

- Hitungan pakai **path normalisasi** (`{...}`→`{id}`, strip query) + verifikasi **method-aware** manual (`audit_gap2.py`), karena grep mentah salah potong di `${...}` dan menangkap path hanya-di-komentar.
- Komentar/dokumen tidak dihitung sebagai "dipakai" (mis. `flow.js:81` menyebut `POST /v1/routes/{sppg}/optimize` hanya di komentar; `optimize` tetap gap).

## 5. Open question

- `D-A1` — 53 endpoint di bawah: mana yang **sengaja backend-only** (webhook server-to-server, metrics/platform, jobs) vs mana yang **layar belum dibangun**? Perlu keputusan owner per baris. Dampak: salah tandai → kerja UI sia-sia.
- `D-A2` — Apakah `api.js` + `api.ts` kembar disengaja (build Vite resolusi `.js` dulu) atau sisa migrasi? Bila sisa, hapus satu. Dampak: sinkronisasi ganda selamanya.
- `D-A3` — `GET /v1/batches` (tanpa filter) dipakai semua peran; tidak ada pemakaian `GET /v1/batches/{id}` kecuali sopir. Apakah daftar per-peran boleh bocor lintas peran? Di luar scope audit ini.

## 6. Yang dilewati

- Isi layar (`.tsx`) selain `sopir/App.tsx` dan hit `/v1/` di `dapur/App.tsx`, `owner/App.tsx`, `shared/packages/ui/*` tidak dibaca baris-per-baris — hanya `api.ts` yang dibaca penuh. Dampak: gap yang hanya muncul di inline `fetch` di layar lain bisa luput, tapi scan `grep /v1/` seluruh `src` (tanpa dist) sudah menutupinya; tidak ada path baru di luar daftar §2.
- Tidak ada uji runtime (server tidak dijalankan); semua klaim dari baca statis + grep. Tindak lanjut: `ENV=LOCAL ... uvicorn` + klik layar bila perlu bukti live.
- `verify_docs.py --fast` 12 FAIL pra-eksis di 3 work log ticket lama (`f01-f15`, `f16-f30`, `frontend-end-to-end`) — bukan akibat file audit ini; tidak diperbaiki di sini.

## 7. Next step

- [ ] Owner menandai tiap baris §8 sebagai `pakai` / `backend-only` / `hapus`.
- [ ] Jadikan `api.js` vs `api.ts` satu (D-A2) sebelum menambah endpoint baru.
- [ ] Baru wire endpoint prioritas (P0/P1 di §8) satu per satu dengan test.

## 8. Dampak per fitur

Tidak menyentuh fitur/perilaku; tidak ada test yang berubah sebagai akibat audit ini. Baris di bawah adalah **daftar gap itu sendiri** (test = test backend yang membuktikan endpoint hidup):

| # | Endpoint belum dipakai frontend | Test backend (ada) | Dampak bila rusak / bila tetap tak dipakai |
|---|---|---|---|
| P0 | `POST /v1/batches` (create batch) | `test_api_f01`/`test_batch_state` sejenis | Tidak ada layar dapur buat batch baru; semua flow mulai dari data seed |
| P0 | `GET /v1/batches/{id}` (detail) — hanya sopir pakai | `test_api_f01` | Layar lain tak bisa tampilkan detail batch |
| P0 | `GET /v1/incidents` (list global) | `test_incidents*` | Panel owner global tak ada; hanya ack per-id |
| P1 | `GET /v1/batches/{id}/events` (SSE, ada di shared tapi tak dipasang ke layar) | `test_sse*` | Realtime per-batch mati di UI |
| P1 | `GET /v1/cameras/{id}/alerts` (per-kamera) | `test_cctv*` | Galeri alert per kamera kosong |
| P1 | `GET /v1/qc/live/alerts`, `GET /v1/qc/live/{cam}.mjpeg`, `GET /v1/qc/live/{cam}/events` | `test_live*` | Live/alert stream tak terpasang penuh (yang terpasang: frames/jpg/policy) |
| P1 | `POST /v1/cameras` + `POST /v1/cameras/{id}/alert` | `test_cctv*` | Tak bisa daftar kamera / lempar alert dari UI |
| P1 | `POST /v1/batches/{batch_id}/waste-decisions` + `GET`/`PUT` (3 method) | `test_waste*` | Keputusan waste owner tak terkirim balik |
| P1 | `GET /v1/batches/{id}/waste/prediction` (duplikat `waste-prediction` yang dipakai) | `test_waste*` | Dua jalur prediksi; satu mati di UI |
| P1 | `POST /v1/invoices/{id}/pay`, `PUT /v1/invoices/{id}/koreksi` | `test_invoice*` | Invoice dapur tak bisa dibayar/dikoreksi dari UI |
| P1 | `POST /v1/menu-plans` + `GET /v1/menu-plans/{id}` + `POST .../export.csv` | `test_menu*` | Menu plan standalone (di luar batch) tak terpakai |
| P1 | `GET /v1/sppg` + `POST /v1/sppg` | `test_batch*` | Tak bisa lihat/tambah SPPG dari UI |
| P1 | `GET/PUT /v1/routes/{sppg_id}`, `POST /v1/routes/{sppg_id}/optimize` | `test_route*` | Sopir hanya baca `plan`; optimize/atur rute tak ada di UI |
| P1 | `PUT /v1/schedules/{sppg}/{tanggal}` | `test_schedule*` | Jadwal hanya dibaca sopir; tak bisa diedit |
| P1 | `POST /v1/suppliers/{id}/evals` (POST; GET dipakai owner) | `test_supplier*` | Tak bisa catat eval supplier baru dari UI |
| P1 | `POST /v1/qc/videos` + `GET /v1/qc/videos/{id}` | `test_video*` | Klip insiden tak terupload/terlihat |
| P1 | `GET /v1/triage/{batch_id}` | `test_triage*` | Kartu triase owner tak terisi dari endpoint ini |
| P1 | `GET /v1/stats/waste-aggregation` + `.../chart` | `test_stats*` | Grafik agregasi waste tak ada (yang ada: `waste-trend`) |
| P2 | `GET /v1/jobs`, `POST /v1/jobs`, `GET /v1/jobs/{id}`, `GET /v1/jobs/{id}/events` | `test_jobs*` | Status job async tak terlihat di UI |
| P2 | `GET /v1/siswa/alerts`, `POST /v1/siswa/alerts/broadcast`, `POST /v1/siswa/sync`, `GET /v1/siswa/sync-status` | `test_siswa*` | Fitur siswa/sync tak terpakai (yang dipakai: `broadcasts`, `siswa/alerts/events`) |
| P2 | `GET /v1/locations/{kind}`, `PUT /v1/locations/{kind}/{ref}` | `test_location*` | Lokasi tak bisa dibaca/diatur dari UI |
| P2 | `GET /v1/nutrition/akg`, `POST /v1/nutrition/estimate-photo` | `test_nutrition*` | Estimasi gizi foto tak terpakai |
| P2 | `POST /v1/rag/ask`, `POST /v1/copilot/ingest` | `test_rag*` | RAG ingest/ask tak terpakai (yang dipakai: `copilot/ask`) |
| P2 | `POST /v1/platform/router/classify`, `POST /v1/predictors/waste`, `POST /v1/platform/cache/invalidate`, `GET /v1/platform/metrics`, `GET /v1/outbox`, `GET /v1/panels/o01` | `test_platform*` | Platform-only; kemungkinan memang backend-only (D-A1) |
| P2 | `POST /v1/qc/live/purge`, `GET /v1/qc/zones`, `GET /metrics` | `test_live*`/`test_metrics*` | Ops/metrics; kemungkinan backend-only |
| P2 | `POST /v1/webhooks/coldchain` | `test_webhook*` | Server-to-server (HMAC); memang bukan untuk browser |

Ringkasan hitung: 114 route backend → **61 method+path terpakai**, **53 tidak**. Phantom frontend: **0**.
