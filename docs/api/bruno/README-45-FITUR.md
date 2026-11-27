# Bruno End-to-End — 45 Layar (A-G)

Folder `meal-qc/NN-nama-layar/` = satu folder per layar (00-45), berisi koleksi
`.bru` untuk endpoint yang dipakai layar itu. Sumber kontrak:
`docs/api/openapi.yaml` (batch-first, 18 path, 22 operationId).

## Menjalankan lokal

```bash
# 1. Jalankan backend (di terminal lain)
cd kitchen-qc
../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8000

# 2. Instal bruno CLI (sekali)
npm i -g @usebruno/cli

# 3. Jalankan semua koleksi (env lokal)
bru run docs/api/bruno/meal-qc --env local
```

Env `local.bru`: `baseUrl=http://localhost:8000`, `apiKey=dev-admin-token`,
`batchId` + `idempotencyKey` diisi per run (dari respons `createBatch`).

## Pemetaan layar -> endpoint

| Layar | Endpoint (opId) |
|---|---|
| 00 | `getHealth` |
| 01 | `putWaste`, `getBatchAudit` |
| 02 | `createSignal`, `listSignals` |
| 03 | `proposeMenu` |
| 04, 06, 20 | `transitionBatch` (diterima/dibalikkan/dikirim) |
| 05 | `putWaste` |
| 07 | `transitionBatch` + `putWaste` (idempotency replay) |
| 08 | `createPantangan` |
| 09, 10 | `uploadQcPhoto` (F01, implemented) |
| 11, 23, 24 | `createInvoice` (planned; VLM F04) |
| 12 | `createInspection` |
| 13 | `getBatchAudit` |
| 14 | `webhookColdchain` + `ackIncident` |
| 15 | `verifySchoolPhotos` |
| 16, 17 | `createSppg`, `createSchool` |
| 18, 19, 25 | `createSchool`, `proposeMenu`, `listBatches` (subset) |
| 21 | `putWaste` + `proposeMenu` |
| 22 | `redistributePorsi` |
| 26 | `askRag` (implemented, BM25) |
| 27, 28, 30-36, 38, 39, 43-45 | Tanpa endpoint terpisah — `getHealth` sebagai penanda hidup (flag/simulasai) |
| 37, 40 | `getLivePolicy`, `listLiveFrames` (planned) |
| 41 | `createKitchenLogVoice` (implemented) |
| 42 | `uploadEvidence` |

## Batasan

- Hanya jalur `implemented` (`/v1/qc/photos`, `/v1/kitchen-logs/voice`,
  `/v1/batches/**`, `/v1/sppg`, `/v1/rag/ask`, `/v1/webhooks/coldchain`,
  `/v1/qc/live/*`) yang boleh diklaim end-to-end hari ini.
- `planned` (F02 embedding/rerank, TTS FR-2, F10 router, F04 invoice nyata,
  Live F11) tetap `planned` — Bruno akan menerima 404 dan itu wajar.
