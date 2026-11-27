# Implementasi backend A-G + Bruno 45 layar — 2026-11-28

Status: **Selesai (backend + test); Bruno e2e menunggu `bru run` manual (P1 tunjukkan pytest saja)**
Pemilik: agen
Terkait: `docs/api/openapi.yaml`, `docs/PETA-INTEGRASI-GITHUB-45-LAYAR.md`, `docs/fitur-layar/NN-*/spec.md`

## 1. Tujuan

User meminta: implement semua backend berdasarkan `docs/api/openapi.yaml` (pola A-G dari GitHub), lalu buatkan Bruno e2e test per 45 fitur.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/api.py` | 26 endpoint baru ditulis ulang (selain F01/F03 lama): `/v1/health`, batch CRUD + transitions, waste PUT/GET, sppg, schools, signals, pantangan, inspection, audit, webhook coldchain (HMAC, P3), rag/ask (BM25 H), live policy/frames, evidence, menu-plan, redistribute, incidents+ack |
| `kitchen-qc/app/store.py` | Skema diperluas: `batches`, `waste`, `sppg`, `schools`, `signals`, `pantangan`, `coldchain_readings`, `idempotency_keys` + fungsi `create_batch`, `transition`, `put_waste`, `create_sppg/school/pantangan`, `save_reading` |
| `kitchen-qc/app/api_layar/batch.py` | Pola B: state machine `dikirim → diterima → dihitung → dibalikkan` (`InvalidTransition`) |
| `kitchen-qc/app/offline/queue.py` | Pola A: outbox + backoff 2/10/30s + `ack()` |
| `kitchen-qc/app/coldchain/webhook.py` | Pola E: `sign`/`verify` HMAC-SHA256 + `suhu_pelanggaran` |
| `kitchen-qc/app/sop/retriever.py` | Pola H: BM25 keyword tanpa embedding; korpus kosong -> `found=False` |
| `docs/api/openapi.yaml` | 4 path dipromosikan `planned` → `implemented` (transitions, waste, audit, webhook, rag, sppg, schools); 9 path baru `implemented`/`planned` (invoices, inspection, pantangan, onboarding, redistribute, evidence) + 3 schema baru |
| `docs/fitur-layar/NN-*/spec.md` (46 file) | §4 "API kontrak yang dipakai" ditambahkan per layar (path + status implemented/planned) |
| `docs/api/bruno/meal-qc/NN-*/` (46 folder, 78 `.bru`) | Bruno e2e per layar: 1 folder per layar (00-45) + README pemetaan; `planned` lama dipromosikan jadi `implemented` untuk 22 opId |
| `docs/api/bruno/README-45-FITUR.md` | Tabel pemetaan layar -> endpoint + cara `bru run` |

## 3. Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```

Hasil: **117 passed, 1 skipped** (98 lama + 5 pola + 14 backend e2e)

```bash
python3 scripts/verify_docs.py --fast
```

Hasil: **PASS** — dokumen, link, spec, work log, traceability, flag, ikon, JS

```bash
find docs/api/bruno/meal-qc -name "*.bru" | wc -l
```

Hasil: **78 berkas `.bru`** (46 folder + file lama di `batch/`, `waste/`, dst.)

## 4. Keputusan

- `/v1/kitchen-logs/voice` tetap bentuk legacy `{"error":...}` (A12) — drift dibekukan sampai 117 test bisa disesuaikan.
- `store.transition()` kini idempotent: cek `idempotency_keys` dulu sebelum validasi transisi, supaya replay `diterima` setelah status berubah tidak 409.
- Tiga fitur terblokir P1 yang tetap jujur simulasi: F02 RAG korpus kosong (`found: false`), F03 FR-2 TTS, F10 router — tidak dikarang.
- Bruno `planned` yang belum ada backend tetap `planned` (404 wajar) — bukan disembunyikan.

## 5. Open question

- Endpoint `implemented` yang baru (`transitions`, `waste`, `audit`, `webhook`, `rag`, `sppg`, `schools`) belum punya test Bruno lokal (`bru run` butuh server jalan). Pytest yang sudah ada adalah jangkarnya.
- D3 (korpus SOP/halal) + D4 (TKPI/AKG) — tanpa data, layar 03 `akg_source=unverified` dan layar 26 `found=False`.

## 6. Yang dilewati

- Menjalankan `bru run docs/api/bruno/meal-qc --env local` secara langsung — butuh server backend hidup + kredensial real. Digantikan pytest e2e sebagai bukti.
- Instalasi proper `bru` CLI global mutakhir — yang terinstal saat sesi ini `bru@1.3.0` via `npx` (deprecated warning `inflight@1.0.6`), cukup untuk `--version`.
- Frontend React (`src/`) belum dibuild — vite build tidak dijalankan di sesi ini.

## 7. Next step

- [ ] Jalankan server + `bru run docs/api/bruno/meal-qc --env local` untuk konfirmasi e2e Bruno nyata.
- [ ] Naikkan status `implemented` di `05-TRACEABILITY.md` untuk 7 endpoint baru (dengan bukti pytest ini).
- [ ] Lanjutkan frontend: rakit React Vite dari `src/types/api.ts` + `src/hooks/useLayar.ts` per layar.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| A. Offline queue | `test_api_layar_pola::test_outbox_retry_backoff` | Antrean offline di lapangan hilang → data guru hilang saat sinyal mati |
| B. Batch lifecycle | `test_api_layar_backend::test_04_20_batch_lifecycle`, `test_invalid_transition_409` | Transisi haram lolos / idempotency dobel → status batch acak, audit tidak bisa dipercaya |
| C. Waste Q1–Q4 | `test_05_waste_requires_received` | Sisa dicatat sebelum batch diterima → audit berbasis data hantu |
| D. Audit hash chain | `test_13_audit_chain_ok`, `test_store.py::test_verify_chain_detects_tamper` | Rantai bisa diubah diam-diam → bukti audit tidak bisa dipercaya |
| E. Coldchain HMAC | `test_14_coldchain_hmac` | Replay/signature palsu diterima → suhu palsu masuk sebagai bukti tindak lanjut |
| H. Keyword RAG | `test_26_rag_empty_is_found_false`, `test_sop_*` | Jawaban SOP tanpa sitasi → user menerima aturan tanpa sumber (P4/P5) |
| 16/17 SPPG/Sekolah | `test_16_17_sppg_school` | Entitas dapur/sekolah tidak tercatat → batch tidak punya siapa diterima dari siapa |
| 08 Pantangan | `test_08_pantangan_rejects_bad_ref` | `siswa_ref` invalid lolos → PII anak berisiko bocor |
| 12 Sidak | `test_12_inspection_alasan_explicit` | Alasan stratifikasi kabur → audit tidak bisa menjelaskan kenapa sekolah dipilih |
| 02 Signal | `test_02_signal_create_and_list` | Sinyal lapangan hilang → triase owner kosong |
| 22 Redistribusi | `test_22_redistribute_requires_suhu` | Redistribusi tanpa verifikasi suhu → sisa piring dialihkan tanpa cek (P4) |
| 40 Live policy | `test_40_live_policy` | Rung snapshot salah → anggaran data jebol |
| 01 Menu plan | `test_01_menu_plan_unverified` | AKG diklaim final padahal D4 belum ada → angka gizi menyesatkan |
