# 05 — Traceability & Status

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-30 (AT-05 F06/F29 jadi; status tetap PARTIAL sampai D12 · sinkronisasi tiket adopt AT-01…AT-05)
Sumber: `kitchen-qc/` (kode), `specs/`, `design-system/01-FITUR-DAN-LAYAR.md`,
`research/MEAL-QC-INFERENCE…` (arsip: `archive/MEAL-QC-INFERENCE.md`).

Dokumen ini menjawab satu pertanyaan: **klaim mana yang didukung kode/test, klaim mana yang
masih kertas.** Tidak ada status yang boleh naik tanpa bukti di §4.

## 1. Legenda

| Status | Arti |
|---|---|
| **BUILD** | Ada kode + test, bisa didemokan hari ini |
| **PARTIAL** | Ada logika/perpustakaan, belum ada endpoint/UI/korpus |
| **SPEC_ONLY** | Hanya spec + AC; belum ada kode |
| **CUT** | Dihapus dari lingkup (lihat `specs/SEQUENCES.md`) |
| **FLAG** | Eksperimen lab di prototipe (feature flag dihapus 2026-12-01 — selalu tampil, modul berat lazy-load) |
| **SIAP DIKERJAKAN** | Ada contoh di `adopt/*` — bisa langsung dikerjakan (copy-paste pola / konversi kode). Status naik ke BUILD bila ada kode + test (lihat §4). |

## 2. Matriks fitur

| Fitur | Spec | Layar | Endpoint / modul | Test | Status | Blocker |
|---|---|---|---|---|---|---|
| F01 Vision QC | `specs/F01-vision-qc-sentinel.md` | D01–D02, O01 | `POST /v1/qc/photos` · m1 · `app/adapters/llm_vision.py` | `test_api_f01`, `test_ml_m1_*`, `test_golden_f01.py::test_golden_accuracy_at_least_18_of_20`, `test_at08_vlm_advisory`; golden nyata `tools/golden_openrouter_vision.py` (FAIL 0.9 auto + PASS 0.55 needs_review via `deepseek/deepseek-v4-flash-vision-exp`) | **PARTIAL** (turun dari BUILD — kontrak drift A1 + idempotency mode=qc belum ada) | idempotency mode=qc, retensi, kontrak A1 diputuskan; provider vision `openrouter-vision-AT08` terdaftar (AT-08: VLM advisory + 502 jujur; pola registry Nurby AGPL — hanya pola, bukan salinan kode; `deepseek/deepseek-v4-flash-vision-exp`) |
| F02 SOP/Halal RAG | `specs/F02-sop-halal-compliance-copilot.md` | — | `POST /v1/rag/ask` · `POST /v1/copilot/ingest` · `POST /v1/copilot/ask` · m2 | `test_ml_m2_rag` | **PARTIAL** | D3 korpus nyata belum ada; embedding/rerank menunggu provider/model terdaftar di registry |
| F03 Voice log | `specs/F03-voice-kitchen-log-triage.md` *(v0.3, FR-2 disinkronkan AT-04; endpoint TTS `log_id`+template 2 kalimat+stt_ms/idempotency AT-04; adapter Piper lokal offline + OpenRouter SSE + Google)* | O02 | `POST /v1/kitchen-logs/voice` · `adapters/llm_stt.py` · `POST /v1/kitchen-logs/tts` · `adapters/llm_tts.py` · `adapters/llm_tts_local.py` · `adapters/llm_tts_cloud.py` · `ml/p2_confirm.py` | `test_api_f03_voice`, `test_adapter_stt`, `test_voice_confirm`, `test_voice_tts`, `test_voice_log`, `test_adapter_tts` | **DONE** (FR-1+FR-2 BUILD; Piper `id_ID-news_tts-medium` jalan, OpenRouter SSE pcm16 + Google didukung; flag server-side + AC-8 selesai) | D9 golden set untuk evaluasi lafal (bukan gate rilis) |
| F04 Invoice OCR | `specs/F04-invoice-ocr-to-erp.md` | D04 | `POST /v1/invoices` (rows/total_rp/basis, idempoten, P4) · `PUT /v1/invoices/{id}/koreksi` · `adapters/llm_vision_invoice.py` · `ml/invoice_rules.py` | `test_11_invoice_stub`, `test_invoice_golden` (7), `test_invoice_ocr` (16), `test_invoice_correction` (7), `test_invoice_d04` (4) | **PARTIAL** (storage + endpoint jalan; OCR per baris jalan via stub; model nyata belum terdaftar) | D10, VLM = provider vision terdaftar |
| F05 Menu planner | `specs/F05-menu-2mingguan-planner.md` *(v0.3, FR-0a disinkronkan AT-01; `GET /v1/nutrition/akg` ada, skema `aktual/akg/selisih/capaian` terverifikasi)* | O03 | m4 · `POST /v1/batches/{id}/menu-plan` · `GET /v1/nutrition/akg` · `GET /v1/stats/waste-aggregation` · `POST/GET /v1/bahan` · `GET/PUT/DELETE /v1/bahan/{kode}` · `POST/GET /v1/makanan` · `GET/PUT/DELETE /v1/makanan/{id}` · `PUT .../komposisi` · `GET/PUT /v1/sppg/{id}/bahan` · `POST .../bahan/import-plan` · `POST .../bahan/pakai` · `GET .../stok` | `test_ml_m4_menu`, `test_ml_m4_menu_at01` (8 test AT-01) + `test_bahan_makanan_crud` (4 test) + `test_sppg_bahan_crud` (3 test) | **PARTIAL** | D4/D11 RESOLVED 2026-11-30 (CSV resmi); status kepatuhan tetap `null` sampai ambang per porsi diputuskan; menu 2-minggu tetap tiket terpisah |
| F06 Cold chain | `specs/F06-rantai-coldchain-distribution.md` *(v0.3, FR-0/FR-0b disinkronkan AT-03 + AT-05; skema incident `coldchain_incidents` + ambang 3-status jadi)* | X01 | m7 + `security` · `POST /v1/webhooks/coldchain` · `GET /v1/incidents` · `POST /v1/incidents/{id}/ack` · `GET /v1/coldchain/panel` (AT-05) · outbox `GET /v1/outbox` | `test_ml_m7`, `test_security`, `test_controlroom_*` | **PARTIAL** | D12, webhook keluar durable (outbox ada) |
| F07 NL-to-SQL | `specs/F07-nl-to-sql-analyst.md` *(v0.4, D13 diputuskan 2026-11-30: porsi_turun=rata-rata mingguan vs minggu lalu; allowlist final batches/waste/sppg/schools; boleh rilis; kontrak lama `POST /v1/analyst/query` tidak dipakai, `POST /v1/nl-to-sql` di balik flag `F07_NL_SQL_ENABLED`)* | A01–A02 | `POST /v1/nl-to-sql` · `kitchen-qc/app/nl_sql_guard.py` (Slice 1+2+3) | `test_nl_guard`, `test_nl_sql`, `test_nl_ui`, `test_provider_free_models` | **BUILD** | D13 RESOLVED 2026-11-30 (owner) |
| F08 Complaint triage | `specs/F08-complaint-triage.md` | O02, X01 | m3 · `POST /v1/batches/{id}/signals` · `GET .../signals` · `POST .../signals/{id}/follow-up` | `test_ml_m3_triage` | **PARTIAL** | D14, endpoint triase ML |
| F09 Training media | `specs/F09-kitchen-training-media.md` | — | — | — | **SPEC_ONLY** | D5/D15 |
| F10 Platform | `specs/F10-platform-cache-router-eval.md` | — | m8 · `POST /v1/platform/router/classify` · `POST /v1/platform/cache/invalidate` · `POST /v1/platform/eval/ragas` · `GET /v1/platform/metrics` · `/v1/providers` | `test_ml_m8_eval`, `test_providers_registry` | **PARTIAL** | D16, registry provider + router adapter ada |
| F11 Live pantau | `specs/F11-live-kitchen-monitor.md` | D05 | `GET /v1/qc/live/policy` · `GET .../frames` · `GET .../{id}.jpg` · `GET .../{id}.mjpeg` (multipart) · `POST /v1/qc/photos mode=monitoring` · `POST .../purge` · m9 · `GET /v1/qc/live/alerts` · `POST /v1/qc/live/alerts` (manual) · `GET .../frames/{id}.jpg` | `test_40_live_*` (7 test), `test_ml_m9_live_ladder`, `test_live_backend` (38), `test_live_gallery` (5), `test_live_tile_fe` (14), `scripts/measure_live_frame_sizes.py` (20 kasus, exit 0) | **PARTIAL** | AT-07: tile+galeri jalan tanpa inferensi, label bukan bukti QC, mask dibuang (F40), alert manual SOP; Q-F11-1/Q-F11-3 belum diukur; verdict dari frame belum boleh. Status **tetap PARTIAL** (AC-18) |
| Platform | `specs/F10-platform-cache-router-eval.md` | 29 | `GET /v1/health` · `POST /v1/jobs` · `GET /v1/jobs` · `GET /v1/jobs/{id}` · `GET /v1/jobs/{id}/events` (SSE) · `GET /v1/outbox` · `POST /v1/sse/tickets` · `GET /v1/batches/{id}/events` (SSE) · `GET /v1/qc/live/{id}/events` (SSE) | `test_11_15_async_enqueued`, `test_metrics` | **PARTIAL** | jobs/outbox/SSE jalan; worker ARQ `mealqc-worker Up` (8 fungsi); SSE masih heartbeat polling, bukan Valkey pub/sub |
| Batch/Waste/Audit | — | 01,04–07,13,20,21 | `POST/GET /v1/batches` · `GET /v1/batches/{id}` (cache Valkey) · `POST .../transitions` (cache invalidation) · `PUT/GET .../waste` · `GET .../audit` · `POST .../evidence` · `POST .../redistribute` · `GET /v1/stats/waste-aggregation` | `test_04_20`, `test_05`, `test_13`, `test_22` | **BUILD** | cache invalidation baru ditambah |
| Master data | — | 08,15–17 | `POST/GET /v1/sppg` · `POST/GET /v1/schools` · `POST /v1/pantangan` · `POST /v1/onboarding/schools` · `POST /v1/inspection` | `test_08`, `test_12`, `test_16_17`, `test_15` | **BUILD** | `GET /v1/schools` baru (Q-KELOLA-1) |
| F12 Pendaftaran SPPG | `specs/F12-pendaftaran-sppg.md` | 16 | `POST/GET /v1/sppg` · `GET/PUT/DELETE /v1/sppg/{id}` | `test_16_17` + `test_sppg_school_crud_targets` | **BUILD** | — |
| F13 Pendaftaran sekolah | `specs/F13-pendaftaran-sekolah.md` *(v0.2: + `GET /v1/schools` daftar id+nama untuk dropdown owner, Q-KELOLA-1; + `?q=` ILIKE id/nama untuk picker PWA tanpa ketik ID, 2026-12-02)* | 17 | `POST /v1/schools` · `GET /v1/schools` (+`?sppg_id=`, +`?q=` substring, `?limit=` 1-100) · `GET/PUT/DELETE /v1/schools/{id}` · `GET/PUT .../targets` · `GET .../diet-summary` · kunci sekolah di tab Sekolah PWA (`mealqc.sekolah.locked`) + `scripts/seed_sekolah_siswa.py` (100 sekolah seed) | `test_16_17_sppg_school` (daftar+nama+401) + `test_sppg_school_crud_targets` (7, termasuk `test_school_search_q_filters_by_nama_or_id`) | **BUILD** | Q-KELOLA-1 RESOLVED 2026-12-02; D-halal |
| F14 Rute pasok | `specs/F14-rute-pasok.md` | 18 | `PUT/GET /v1/routes/{sppg_id}` + `POST /v1/routes/{sppg_id}/optimize` + `GET .../plan` + `PUT/GET /v1/locations/{kind}` | `test_golden_f12_f30.py::test_golden_f14_*` + `test_api_f14_f15_f19_f21.py::test_f14_*` + `test_route_optimizer.py` + `test_api_route_optimize.py` | **BUILD** | ADR-0014; Q-RUTE1/2 |
| F15 Jadwal mingguan | `specs/F15-jadwal-mingguan.md` | 19 | `PUT /v1/schedules/{sppg_id}/{tanggal}` + `GET ...` | `test_golden_f12_f30.py::test_golden_f15_*` + `test_api_f14_f15_f19_f21.py::test_f15_*` | **BUILD** | — |
| F16 Pemberangkatan batch | `specs/F16-pemberangkatan-batch.md` | 20 | `POST /v1/batches` + `POST .../transitions` | `test_04_20` | **BUILD** | — |
| F17 Dasar keputusan | `specs/F17-dasar-keputusan.md` | 21 | `GET /v1/stats/waste-aggregation` | agregat jalan | **PARTIAL** | panel evidence belum |
| F18 Pengalihan berlebih | `specs/F18-pengalihan-berlebih.md` | 22 | `POST /v1/batches/{id}/redistribute` | `test_22` | **BUILD** | I5 verifikasi suhu wajib |
| F19 Evaluasi supplier | `specs/F19-evaluasi-supplier.md` | 23 | `POST/GET /v1/suppliers/{id}/evals` | `test_golden_f12_f30.py::test_golden_f19_*` + `test_api_f14_f15_f19_f21.py::test_f19_*` | **BUILD** | observasi, bukan vonis |
| F20 Nota tercatat supplier | `specs/F20-nota-tercatat-supplier.md` | 24 | `POST /v1/invoices` · `PUT /v1/invoices/{id}/koreksi` | `test_11_invoice_stub`, `test_invoice_*` (34) | **PARTIAL** | OCR per baris jalan via stub; model nyata belum |
| F21 Rekap pembayaran | `specs/F21-rekap-pembayaran.md` | 25 | `POST /v1/invoices/{id}/pay` | `test_golden_f12_f30.py::test_golden_f21_*` + `test_api_f14_f15_f19_f21.py::test_f21_*` | **BUILD** | idempoten; tanpa uang nyata |
| F22 Siklus ompreng | `specs/F22-siklus-ompreng.md` | 04–06 | `POST .../transitions` | `test_05` | **BUILD** | selisih = temuan |
| F23 Antrean sinkron | `specs/F23-antrean-sinkron.md` | 07 | `POST .../evidence` + `POST /v1/jobs` + `GET /v1/jobs/{id}` | pola offline + job durable | **PARTIAL** | retry/backoff di mockup (AT-09: Idempotency-Key `/evidence`+`/jobs`, Outbox DLQ; status tetap PARTIAL) |
| F24 Pantangan siswa | `specs/F24-pantangan-siswa.md` | 08 | `POST /v1/pantangan` · `GET .../diet-summary` (agregat) | `test_08` + `test_sppg_school_crud_targets` | **BUILD** | tanpa nama (P4) |
| F25 Retake precheck | `specs/F25-retake-precheck.md` | 10 | — (precheck lokal) | `test_ml_m1_*` | **BUILD** | `vision.calls == 0` |
| F26 Nota supplier dapur | `specs/F26-nota-supplier-dapur.md` | 11 | `POST /v1/invoices` · `PUT /v1/invoices/{id}/koreksi` | `test_11_invoice_stub`, `test_invoice_*` (34) | **PARTIAL** | OCR per baris jalan via stub; model nyata belum |
| F27 Sidak stratifikasi | `specs/F27-sidak-stratifikasi.md` | 12 | `POST /v1/inspection` | `test_12` | **BUILD** | 3 strata + alasan |
| F28 Verifikasi rantai | `specs/F28-verifikasi-rantai.md` | 13 | `GET .../audit` | `test_13` + `test_store.py` | **BUILD** | mendeteksi, bukan tamper-proof |
| F29 Alert eskalasi | `specs/F29-alert-eskalasi.md` *(v0.2, FR-1 disinkronkan AT-05; prioritas leksikografis + state machine; incident dari AT-03)* | 14 | `POST /v1/batches/{batch_id}/incidents` + `POST /v1/incidents/{id}/ack` (lama, tak diubah) + `GET /v1/incidents?kelompok=aktif|riwayat` + `POST /v1/incidents/{id}/ack` + `GET /v1/coldchain/panel` (AT-05, tabel aditif `coldchain_incidents`; job ARQ `escalation_job` + cron) | `test_controlroom_*` (35 test: prioritas/eskalasi/ack/panel/FE/job) | **PARTIAL** | tetap PARTIAL sampai D12; kanal push/SMS tiket terpisah |
| F30 Onboarding sekolah | `specs/F30-onboarding-sekolah.md` | 15 | `POST /v1/onboarding/schools` | `test_15` | **BUILD** | tanpa KTP/SIM (P4) |
| F31 Kitchen Cup | `specs/F31-kitchen-cup.md` | 31 | — (FLAG) | toggle | **SIAP DIKERJAKAN** | ada contoh adopt (Civic `BadgesShowcaseCard`/`CivicChampionLeaderboardCard` + `useCivicGamification`) — convert/pony: profil kru + badge + leaderboard Labs berlabel simulasi, bukan vonis |
| F32 Opt-out realokasi | `specs/F32-optout-realokasi.md` | 32 | — (flag) | toggle | **FLAG** | butuh D6 |
| F33 Pencairan supplier | `specs/F33-pencairan-supplier.md` | 33 | — (flag) | toggle | **FLAG** | tanpa uang nyata |
| F34 Kuota plans | `specs/F34-kuota-plans.md` | 34 | — (flag) | toggle | **FLAG** | angka simulasi |
| F35 Fraud detection | `specs/F35-fraud-detection.md` | 35 | — (flag) | toggle | **FLAG** | indikasi, bukan tuduhan |
| F36 Portal medis | `specs/F36-portal-medis.md` | 36 | — (FLAG) | toggle | **SIAP DIKERJAKAN** | ada contoh adopt (`clinic-cold-chain/frontend/` control room + `frontend/medis/`) — convert pola panel suhu + ACK; seed, tanpa identitas |
| F37 CCTV analytics | `specs/F37-cctv-analytics.md` | 37 | — (FLAG) | toggle | **SIAP DIKERJAKAN** | ada contoh adopt (VI Sentry 12 view, Drishti 6 tab, cctv1 6 halaman, Trace/argus/VisionTrack) — tile CCTV placeholder + event gallery Labs; tidak menilai orang (P4) |
| F38 Native apps | `specs/F38-native-apps.md` | 38 | — (FLAG) | toggle | **SIAP DIKERJAKAN** | ada contoh adopt (`adopt/clones/` netflix/uber-clones = pola PWA/app shell) — link/QR ke PWA existing, bukan app baru |
| F39 Dapur 3D | `specs/F39-dapur-3d.md` | 39 | — (FLAG) | `test_3d_module_contract` | **SIAP DIKERJAKAN** | ada contoh adopt (`docs/inspiration/kitchen-3d.js` vendored + `kitchen3d` AGENTS.md) — dapur 3D 6 zona lazy-load, geometri fiktif |
| F40 Live pantau Lab | `specs/F40-live-pantau-lab.md` | 40 | F11 endpoints | `test_ml_m9_live_ladder` | **PARTIAL** | snapshot T1 (induk F11) |
| F41 Voice note Lab | `specs/F41-voice-note-lab.md` *(v0.2, endpoint TTS + WAV dari jumlah sampel; AT-04)* | 41 | `POST /v1/kitchen-logs/voice` · `POST /v1/kitchen-logs/tts` (AT-04) | `test_api_f03_voice`, `test_voice_log`, `test_voice_tts` | **DONE** (induk F03 DONE) | D9 golden set (evaluasi lafal) |
| F42 Klip insiden | `specs/F42-klip-insiden.md` | 42 | `POST /v1/qc/videos` (202; ekstensi/max 64 MB/120 dtk) · `GET /v1/qc/videos/{id}` · `GET .../digest` | `test_audit_uiux_dapur` (4: config, 202, 415, durasi) + `test_media_module_contract` | **PARTIAL** | rekam+upload jalan (audit 2026-12-02 memperbaiki `AttributeError: ALLOWED_VIDEO_EXTS` → 500); analisis VLM belum |
| F43 Passkey login | `specs/F43-passkey-login.md` | 43 | — (flag) | `test_passkey_lock_contract` | **FLAG** | simulasi 0,9 dtk |
| F44 Face server | `specs/F44-face-server-locked.md` | 44 | `POST /v1/siswa` · `GET /v1/siswa?school_id=` · `POST /v1/siswa/{ref}/enroll-face` (status saja, foto tidak disimpan; tanpa consent → 422) — demo passkey perangkat tetap | `test_passkey_lock_contract` + `test_siswa_register` (2) | **PARTIAL** | ADR-0008 (face server boleh, syarat DPIA/consent); enroll advisory; pencocokan wajah butuh DPIA penuh |
| F46 Pendaftaran siswa | `specs/F46-pendaftaran-siswa.md` | — (tab Sekolah/Siswa) | `POST /v1/siswa` · `GET /v1/siswa?school_id=` · `GET /v1/siswa/{ref}` · `POST .../enroll-face` (tabel `siswa`, migrasi `0005`; pola face-attend-repos tanpa ML) | `test_siswa_register` (2) | **BUILD** | tanpa nama asli (P4); seed 100 sekolah × 100 siswa |
| F47 Trace supplier | `specs/F47-trace-supplier.md` | Owner (Kelola → Supplier & susut + Sheet invoice) | `POST /v1/suppliers` · `GET /v1/suppliers` · `PUT /v1/invoices/{id}/supplier` · `POST /v1/invoices/{id}/bayar-supplier` · `POST+GET /v1/suppliers/{id}/susut` (migrasi `0009`) | `test_supplier_trace` (5) | **BUILD** | 1 invoice = 1 supplier; bayar terpisah dari F21; susut = terima − pakai − sisa; tidak ubah F04/F20/F21/F26 |
| F45 Provider alternatif | `specs/F45-provider-alt-locked.md` | 45 | — (FLAG) | `test_providers_registry` | **SIAP DIKERJAKAN** | ada contoh adopt (`kitchen-rag-repos/` — pola registry Nurby AGPL, bukan salinan) — Labs: ganti vendor via env (P1); model lokal wajib lewat adapter + approval owner |
| Shared libs F–J | lihat §2B | `frontend/shared/packages/{audio,video,camera,networking,sandbox}/` | (tidak ada endpoint baru) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` | **FLAG** (port MIT/Apache; belum terhubung ke app) | Track K–N belum di-scout; integrasi ke app dikerjakan Checkpoint 5 lanjutan |

**Ringkasan fitur:** F01–F11 induk (0 BUILD · 9 PARTIAL · 2 SPEC_ONLY; F01 PARTIAL per sesi paralel — drift A1 + idempotency mode=qc) + F12–F45 inferensi layar: 16 BUILD · 5 PARTIAL · 0 SPEC_ONLY · 5 FLAG · 8 SIAP DIKERJAKAN. Total F01–F45: 16 BUILD · 14 PARTIAL · 2 SPEC_ONLY · 5 FLAG · 8 SIAP DIKERJAKAN.

## 2B. Shared libraries frontend (2026-11-30, Track F–J)

| Paket | Sumber | Flag | Test | Keterangan |
|---|---|---|---|---|
| `packages/audio/` | F01 `react-media-recorder` (MIT) + F02 `react-voice-visualizer` (MIT) | `voice_note` (sudah ada) | `test_api_f03_voice`, `test_wav_encoder_writes_valid_riff_header` | Hook + waveform; STT tetap via adapter (P1) |
| `packages/video/` | G03 `Screen-Recorder` (MIT, React 19+Vite 6) + G02 `react-media-tools` (MIT) + G04 `Video-Trim` (Apache) | `incident_clip` (sudah ada) | `test_media_module_contract`, `test_feature_modules_are_lazy_loaded` | WebCodecs export; 0 byte bila OFF |
| `packages/camera/` | H01 `react-hls-player` (MIT); H02 404 SKIP | `live_monitor` (sudah ada) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` | HlsPlayer tile; overlay skor dari Meal QC (P4: tidak menilai orang) |
| `packages/networking/` | I01 `offline-ts` (MIT, zero-dep) + I02 `connectivity-js` (MIT) | — (banner, bukan flag baru) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` | Probe + backoff + `<Connectivity>`; mutasi retry hanya dengan Idempotency-Key (F23) |
| `packages/sandbox/` | J01 `DOMPurify` (Apache/MPL, **≥ 3.3.2**, CVE-2026-0540) + J02 `isomorphic-dompurify` (MIT) | — (sanitizer, bukan flag baru) | sanitizer kontraktual via `SafeHtmlRenderer` | XSS untuk laporan/menus dari lapangan; iframe dilarang |

Catatan: G01 `kentcdodds/kody-video` adalah RED (FSL-1.1-ALv2) — pola saja, tidak disalin verbatim.
F03–F05 (audio AMBER) juga pola saja. Track K–N (Location/Security/Cookie/Lainnya) belum di-scout.

Level requirement (bukan fitur): 5 komponen **BUILD** — foto→verdict, gate confidence,
precheck blur/gelap, audit hash chain, HMAC library. 5 **PARTIAL** (RAG, triage, menu,
coldchain, ledger per batch). 5 **FAKE/CUT** (portal medis, pencairan, kuota, fraud, opt-out).

## 3. Matriks layar → kode

Wireframe low-fi 17/17 layar: `design-system/wireframes.html` (tabel audit gap di bagian 6).

| Layar | Komponen UI | Data | Status |
|---|---|---|---|
| O01 Audit Q1–Q4 | 4 kartu bukti, pemilih 2×2, chip status, advisory | batch, sisa %, confidence | **BUILD** (`GET /v1/stats/waste-aggregation` + `PUT/GET /v1/batches/{id}/waste`) |
| O02 Triase sinyal | feed, urgensi, ack | signal | **BUILD** (`POST /v1/batches/{id}/signals` + `GET .../signals` + `POST .../signals/{id}/follow-up` + SSE `GET /v1/batches/{id}/events`) |
| O03 Keputusan menu | opsi, bukti, konfirmasi | decision, menu | PARTIAL (`POST /v1/batches/{id}/menu-plan` memakai `akg_status` per zat; status kepatuhan `null` sampai ambang diputuskan; AT-01) |
| SC01–SC06 | siklus ompreng, offline, pantangan | ompreng, school | **BUILD** (`POST/GET /v1/sppg`, `POST /v1/schools`, `POST /v1/pantangan`, `POST /v1/onboarding/schools`) |
| D01 QC foto | kamera, chip verdict, findings | `qc_records` | **BUILD** |
| D02 Retake | alasan precheck, panduan | precheck | **BUILD** (UI belum) |
| D03 APD | snapshot, 4 item | — | MISSING (P1) |
| D04 Nota OCR | upload, field | — | **PARTIAL** (`POST /v1/invoices` storage + basis estimasi; OCR per baris belum nyata) |
| D05 Live pantau | stream, policy | frame live | **PARTIAL** (`GET /v1/qc/live/policy|frames|{id}.jpg|{id}.mjpeg` + `POST /v1/qc/photos mode=monitoring` + `purge` + SSE `GET /v1/qc/live/{id}/events`) |
| A01 Sidak | stratifikasi | — | **BUILD** (`POST /v1/inspection`) |
| A02 Verifikasi rantai | hash, prev_hash | `audit_logs` | **BUILD** (`GET /v1/batches/{id}/audit` + hash chain) |
| X01 Alert | stepper eskalasi | — | **PARTIAL** (`POST /v1/webhooks/coldchain` HMAC + outbox `GET /v1/outbox`; eskalasi instan (AT-05) belum) |

## 4. Bukti verifikasi

| Cek | Perintah | Hasil |
|---|---|---|
| Test suite | `.venv/bin/python -m pytest kitchen-qc/tests -p no:xdist -q` | **174 passed, 1 skipped** (2026-11-28; audit F01–F11 oleh verification-methodology; tanpa `-p no:xdist` flaky 6/168 karena data bersama) |
| Test tanpa jaringan | `httpx.MockTransport` | ya |
| Golden F01 | `test_golden_f01.py::test_golden_accuracy_at_least_18_of_20` | **PASSED** 1 passed, 7,18s |
| Audit chain | `test_store.py` | hash chain + trigger immutability |
| Blur calibration | `blur-calibration.json` | 36 foto, `FOCUS_MIN=1.545` |
| Golden F11 (ukuran frame) | `scripts/measure_live_frame_sizes.py --check` | **20 kasus**, 5/5 rung OK (58–87% anggaran), exit 0 |
| Golden F11 (verdict) | `scripts/measure_live_verdict.py [--with-vision]` | **24 kasus**: M1 raw 4/24 menyimpang → canon 0/24; M2 **6/15** sama (gate GAGAL) |
| Gap register | §9 | F11 blocker diperbarui: endpoint live jalan (PARTIAL), Q-F11-1/Q-F11-3 belum diukur |
| Prototipe | `node --check docs/inspiration/app.js`, HTTP 200 | lihat §7 |
| Diagram | `./render-diagrams.sh` | lihat §7 |

## 5. Drift register

| # | Klaim/dokumen | Kenyataan | Dampak | Tindakan |
|---|---|---|---|---|
| D1 | F07 §2: kolom endpoint "—" (§2 Matriks) | Kode `POST /v1/nl-to-sql` + `kitchen-qc/app/nl_sql_guard.py` ada; test `test_nl_guard`/`test_nl_sql`/`test_nl_ui` ada; flag `F07_NL_SQL_ENABLED` ada di config + `FEATURE-FLAGS.md` | Baris tampak tidak ada kode, padahal Slice 1 selesai | Matriks §2 F07 diperbarui kolom Endpoint + Test di atas (status tetap SPEC_ONLY per AC-4) |
| D2 | F05 §2: "endpoint menu nyata (AT-01) belum dibangun" | Kode `GET /v1/nutrition/akg` + `akg_status` per zat ada; `test_ml_m4_menu_at01` (8 test) ada | Klaim belum dibangun tidak benar lagi | §2 F05 diperbarui (endpoint + test di atas; status tetap PARTIAL per AC-4) |
| D3 | F06 §2: `POST /v1/outbox` (path salah) | Kode outbox memakai `GET /v1/outbox` | Klien salah memanggil path | §2 F06 diperbarui ke `GET /v1/outbox` |
| D4 | F06 §1: endpoint bertuliskan `POST /v1/webhooks/*` (target) | Kode `POST /v1/webhooks/coldchain` (ada) | Spec bertuliskan target padahal kode ada | §2 F06 diperbarui (path nyata) |
| D5 | F03/F41 §2: FR-2 "durasi ≤ 10 detik" | Tiket AT-04 usulkan 15 dtk; kode TTS dulu `text[:500]`/`audio/mpeg`; kini `TTS_MAX_AUDIO_MS=15000` + WAV dari jumlah sampel | Spec & tiket tidak sinkron | §2 F03/F41 diperbarui; kode `config.TTS_MAX_AUDIO_MS` + `_wav_duration_ms` (AT-04) |
| D6 | F03 §2: endpoint TTS memanggil `POST /v1/kitchen-logs/tts` | Kode lama `TtsBody.text`; kini `TtsBody.log_id` (legacy `text` dipertahankan, `log_id` menang) + `GET /v1/kitchen-logs/{log_id}` di `store.get_kitchen_log` | Spec bertuliskan kontrak usulan yang belum ada di kode | RESOLVED AT-04: input `log_id`, skema base64 JSON, `openapi.yaml`+Bruno disinkronkan. |
| D7 | F29 §2: `POST .../incidents` (elipsis) | Kode `POST /v1/batches/{batch_id}/incidents` + `POST /v1/batches/{batch_id}/incidents/{incident_id}/ack` (ada); `GET .../incidents?kelompok=` belum ada | Klien tidak bisa menebak path | §2 F29 diperbarui (path nyata); endpoint baru AT-05 belum ada |
| D8 | AT-03/AT-05: skema incident + state machine | Belum ada di kode (`m7_coldchain.py` hanya `newton_predict`/`minutes_to_threshold`/`hot_holding_ok`; `coldchain/` hanya `webhook.py`) | Tiket menuntut struktur yang tidak ada | Sesuai keputusan: spec menuntut, kode belum membuktikan; status tetap PARTIAL |
| A1 | F01 spec: `POST /v1/qc/checks` + `scores{porsi,higiene,kesegaran}` | Kode: `POST /v1/qc/photos` + `verdict/confidence/gate/evidence` | Klien baru bisa salah integrasi | Revisi spec F01 atau tambah alias endpoint (keputusan arsitektur) |
| A2 | F01 FR-1 idempotency | Tidak ada di kode | Duplikat upload | Tambah `idempotency_key` + unique index |
| A3 | Konstitusi P2 Postgres+pgvector | SQLite | Skala/pilot | ADR-0004, migrasi sebelum pilot |
| A4 | Retensi 30 hari | Belum ada lifecycle | Kepatuhan P4 | Lifecycle Object Storage |
| A5 | `config.py` `D37/D38` | Tidak ada di daftar global | Open question hilang | Ganti ke `Q-ML1/Q-ML2` di 02 |
| A6 | Auth `x_api_key !=` | Bukan constant-time | Timing attack | `hmac.compare_digest` |
| A7 | ~~Prototipe pakai token lama + Inter~~ | **RESOLVED 2026-11-27**: token kanonik + Fira Sans/Code, CTA `#EA580C` | — | Screenshot ulang; jaga saat ubah CSS |
| A8 | Design system layar sekolah `F01–F06` | Bentrok feature ID | Salah rujuk | Sudah dinormalisasi ke `SC01–SC06` |
| A9 | A2: idempotency belum ada di kode | Rencana konkret: `Idempotency-Key` + tabel `idempotency_keys` di F11 FR-3 (berlaku juga untuk jalur F01) | Bila F11 tidak dibangun, A2 tetap terbuka | Bangun FR-3 atau tutup A2 dengan alasan |
| A10 | Flag `cctv_analytics` menjanjikan "skor kru" (CCTV analytics) | F11 **tidak** menilai orang — hanya mengangkut frame; tidak ada deteksi/penilaian kru | Risiko disalahartikan sebagai fitur penilaian orang (P4) | Jaga `cctv_analytics` OFF; rujuk `F11-DATA-PRIVACY.md` §1.1 |
| A11 | `specs/F01` memakai error `{"error":...}` | Kode mengembalikan `{"detail":...}` (FastAPI) | Klien salah integrasi | **RESOLVED 2026-11-27**: kontrak `docs/api/openapi.yaml` memakai `detail`; hook menolak `error` |
| A12 | Kontrak menetapkan error `{"detail":...}` untuk semua endpoint | `POST /v1/kitchen-logs/voice` mengembalikan `{"error":...}` (413/415/502) | Dua bentuk error di satu API; klien harus menangani keduanya | Kontrak mendokumentasikan `ErrorLegacy` apa adanya; normalisasi ditunda sampai 87 test bisa disesuaikan |
| A11 | `FOCUS_MIN = 1.545` dianggap berlaku untuk semua ukuran foto | **Tidak invariant-skala**: bokeh 0,98 (tolak) → 4,84 (lolos) setelah diperkecil ke 320 px; 4/24 kasus salah | Foto kecil/blur bisa lolos precheck → verdict dari frame blur | F11 FR-9: hitung fokus pada 1024 px; `specs/F11-GOLDEN-VERDICT.md` §3 |

## 5B. Deploy & klien

| Hal | Nilai | Bukti |
|---|---|---|
| Image Docker | 314 MB, build sukses | `docker build -t meal-qc .` |
| Container sehat | `Up (healthy)` | HEALTHCHECK `/openapi.json` |
| CORS | `access-control-allow-origin: http://localhost:8033` | `curl -H "Origin: ..."` |
| Prototipe → API | verdict + confidence + model tampil, 0 error halaman | uji end-to-end Chromium |
| URL publik | **belum ada** | `Q-DEPLOY2` |
| Panggilan provider nyata (historis) | **BERHASIL** — verdict WARN, confidence 0,7, gate auto, 8.658 ms | bukti lama sebelum registry; bukan konfigurasi aktif |

## 5A. Kontrak API

Sumber: `docs/api/openapi.yaml` (OpenAPI 3.1.0). Alat: `scripts/check_api_contract.py`.

| Hal | Nilai | Bukti |
|---|---|---|
| Path | 31 | `yaml.safe_load` → `paths 31` |
| Operation | 36 | idem → `operations 36` |
| Schema | 25 | idem → `schemas 25` |
| `implemented` | **31** (semua path, termasuk jobs/outbox/SSE/MJPEG/TTS) | drift check cocok dengan `app/api.py` (50 route) |
| `planned` | 0 | `x-status: planned` tidak ada lagi |
| Koleksi Bruno | 36 request | `python3 scripts/gen_bruno.py` |
| Hook kontrak | 9 pemeriksaan lulus | `python3 scripts/check_api_contract.py` |
| Hook git | pre-commit, warning saja | `bash scripts/install_hooks.sh` |

Kontrak **tidak menaikkan status fitur**. Endpoint `planned` tetap SPEC_ONLY sampai ada
kode + test. Yang berubah hanya: bentuk wire sudah disepakati dan bisa diuji lebih dulu.

## 6. Labs (tanpa feature flag sejak 2026-12-01)

Feature flag dihapus — tidak ada registry, semua fitur lab selalu tampil; modul berat
(live_monitor, perekam voice/klip, kitchen-3d) lazy-load saat dibuka. `face_login_server`
diperbolehkan (DPIA/consent wajib, P4, ADR-0007 direvisi). Eksperimen tetap FLAG sampai punya
AC + golden set; status tidak naik tanpa bukti. Server env `F07_NL_SQL_ENABLED` (AT-02) adalah
konfigurasi server, bukan flag frontend, dan tetap berlaku.

## 7. Log verifikasi 2026-11-27

Diisi setelah konsolidasi:

- `pytest kitchen-qc/tests -q` → **87 passed, 8,93 dtk** (terakhir saat log ditulis; termasuk F03 voice + adapter STT gateway; F11 belum ada kode).
- `./render-diagrams.sh` → **56 blok, 0 gagal, 113 SVG** (termasuk passkey + media paralel; 49/106 sebelum F11).
- `node --check docs/inspiration/app.js` → exit 0.
- `python3 scripts/verify_docs.py` → **PASS penuh** (dokumen, link, spec, work log, traceability, flag, ikon, JS, pytest, mermaid).
- `python3 -m http.server 8765` + `GET /docs/inspiration/` → **200**.
- Link checker `docs/**/*.md` + `inspiration/*.html` → **0 path lokal hilang**.
- Prototipe: 390 px dan 1440 px tanpa overflow horizontal; console DevTools bersih.
- Labs: flag ON/OFF tidak memanggil API; reset mengembalikan semua OFF.
- Work log konsolidasi: `docs/work/2026-11-27-sdd-consolidation.md`.
- Token kanonik (2026-11-27): `--primary #2563EB`, `--accent #EA580C`, `--fg #1E293B`, `--bg #F8FAFC`; Fira Sans/Code ter-load (`document.fonts.check` true). **Digantikan 2026-11-29** oleh tema banner (`design-system/00-MASTER.md` §3); bukti: `docs/work/2026-11-29-tema-banner-pengiriman-jadwal.md`.

- F11 live monitor (dokumen saja): golden set ukuran frame **20 kasus**,
  `scripts/measure_live_frame_sizes.py --check` → 5/5 rung OK (58–87% anggaran), exit 0.
- F11: `scripts/check_live_rung_drift.py` → **6 dokumen, 6 rung, drift 0**; belum ada kode/test.
- F11 golden verdict: M1 `raw` 4/24 menyimpang → `canon` **0/24**; M2 **6/15** sama (18 panggilan model) → gate GAGAL, I11 tetap; drift **A11** dicatat.

## 7B. Log verifikasi 2026-11-28

- `pytest kitchen-qc/tests -q` → **149 passed, 1 skipped, 12,49 dtk** (jobs/outbox/SSE/MJPEG/TTS, worker ARQ, cache Valkey).
- `python3 scripts/gen_bruno.py` → **36 request**.
- `python3 scripts/verify_docs.py` → **PASS penuh** (pytest 13,9 dtk + mermaid 43,2 dtk).
- `docker compose up -d worker` (mealqc-worker) → **Up** (8 fungsi terdaftar, konek Valkey `valkey:6379`).
- Docker API di `ports: ["8022:8000"]` (host 5434 untuk Postgres); container `mealqc-postgres` sehat.
- Observability: `curl http://127.0.0.1:9090/-/ready` → **Prometheus Server is Ready**; `curl http://127.0.0.1:3001/api/health` → **{"database":"ok","version":"11.4.0"}**.

## 7C. Log verifikasi 2026-12-02 — audit UI/UX dapur

Audit Chrome DevTools MCP @412×915 pada `frontend/dapur` dengan backend `ENV=LOCAL`.
Laporan: `dapur-ui-ux-audit/` (5 dokumen + 14 tangkapan layar + Lighthouse).

- **48 kontrol diuji: 17 OK, 19 RUSAK, 2 SUKSES PALSU, 10 DILEWATI** (`02-MATRIKS-FITUR.md`).
- Lighthouse mobile: **a11y 98 · best-practices 96 · SEO 82 · agentic 50**; 6 audit gagal
  (`landmark-one-main`, `meta-description`, `robots-txt`, `errors-in-console`, `llms-txt`, `ard-schema`).
- 7 bug diperbaiki + test regresi: `test_audit_uiux_dapur.py` (**15 lulus**).
  `POST /v1/qc/videos` → **500 → 202** (`ALLOWED_VIDEO_EXTS`/`MAX_VIDEO_MB`/`MAX_VIDEO_SECONDS`/`SINK_ZONES` tidak pernah ada);
  `POST /v1/kitchen-logs/temperature` baru → **201**; `GET /v1/locations/school` → 200.
- Navigasi: grid 11 tombol (≈200 px = 22% viewport) → **bottom nav 5 slot** (56 px + chip 44 px).
- A11y: `<main>` ditambahkan, `<html lang="id">`, EN/ID 40×32 → **44×44**, 11 field tanpa id → ber-id, PIN dalam `<form autocomplete>`.
- Kontrak API: `scripts/check_api_contract.py` **8 lulus / 16 gagal** (baseline sebelum perubahan: 8/18; 2 membaik, 0 regresi).

## 8. Peta dokumen lama → baru

| Lama | Baru | Nasib |
|---|---|---|
| `docs/F01..F10-*_SPEC.md` | `docs/specs/F01..F10-*.md` | canonical + front-matter |
| `docs/MEAL-QC-SEQUENCES.md` | `docs/specs/SEQUENCES.md` | canonical flows |
| `docs/MEAL-QC-INFERENCE.md` | `docs/archive/` | arsip bukti requirement |
| `docs/USER-JOURNEY-AND-UX.md` | `docs/archive/` | arsip journey v1.0 |
| `docs/USER-JOURNEY-MOBILE-CCTV.md` | `docs/archive/` | arsip (CUT/FAKE) |
| `docs/DESIGN-SYSTEM-KITCHEN-QC.md` | `docs/archive/` | digantikan `design-system/` |
| `docs/UI-DESIGN-PENPOT-KITCHEN-QC.md` | `docs/archive/` | arsip mockup |
| `docs/TECH-STACK-NOV2026-RECOMMENDATION.md` | `docs/research/` | riset |
| `docs/ML-CAPABILITY-MAP.md` | `docs/research/` | riset |
| `docs/AI-FIRST-GAP-ANALYSIS-SELLABLE.md` | `docs/research/` | riset |
| `docs/SKILLS-AND-pendekatan lama-BUDGET.md` | `docs/research/` | riset historis (nama file lama dipertahankan sebagai arsip) |
| `docs/RAW-*.md` | `docs/research/` | bukti pengukuran |
| `docs/PROMPT-*.md` | `docs/research/prompts/` | prompt riset |
| `docs/raw/` (mindmap, PDF/zip mentah, hasil ekstraksi) | `docs/archive/raw/` | arsip sumber mentah — baca untuk konteks, bukan sumber kebenaran desain |
| `docs/PROMPT-MOCKUP-NO-API.md` | `docs/` (tetap) | prompt mockup tanpa API (kanonik, diperbarui §1A) |

Aturan: dokumen di `archive/` **tidak boleh** dijadikan acuan baru; hanya bukti sejarah.

## 9. Gap register (prioritas)

1. **F01 spec ↔ kode** (A1) — pilih satu kontrak sebelum integrasi UI.
2. **Idempotency + retensi** (A2/A4) — wajib sebelum pilot.
3. **Q1–Q4 agregat** — `GET /v1/stats/waste-aggregation` jalan (BUILD); butuh UI O01.
4. **Endpoint F02/F03/F05/F06/F08** — logika + endpoint ada; butuh korpus D3/D9 nyata (D4/D11 RESOLVED 2026-11-30 — CSV AKG+TKPI resmi tersedia; status kepatuhan menunggu ambang).
5. **Postgres/Object Storage** (A3) — ADR-0004.
6. **Deploy** — Dockerfile + URL demo belum ada.
7. **Prototipe ↔ API** — belum terhubung (demo statis).
8. **F11 live pantau** — spec + ADR + 2 golden set (ukuran 20 kasus, verdict 24 kasus), **endpoint jalan** (PARTIAL). `Q-F11-2` sebagian terjawab; `Q-F11-5` **dijawab: verdict dari frame belum boleh** (6/15). Blocker: `Q-F11-3` (URL snapshot CCTV nyata), `Q-F11-1` (uplink lapangan), dan bug precheck A11.
