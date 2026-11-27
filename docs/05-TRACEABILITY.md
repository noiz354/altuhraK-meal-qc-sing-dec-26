# 05 — Traceability & Status

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-27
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
| **FLAG** | Eksperimen di balik feature flag (`FEATURE-FLAGS.md`) |

## 2. Matriks fitur

| Fitur | Spec | Layar | Endpoint / modul | Test | Status | Blocker |
|---|---|---|---|---|---|---|
| F01 Vision QC | `specs/F01-vision-qc-sentinel.md` | D01–D02, O01 | `POST /v1/qc/photos` · m1 | `test_api_f01`, `test_ml_m1_*`, `test_golden_f01` | **BUILD** | idempotency, retensi, golden 20 |
| F02 SOP/Halal RAG | `specs/F02-sop-halal-compliance-copilot.md` | — | m2 | `test_ml_m2_rag` | **PARTIAL** | D3 korpus, endpoint, **dan terblokir penyedia: aivokey tidak punya embedding/rerank (ADR-0008)** |
| F03 Voice log | `specs/F03-voice-kitchen-log-triage.md` | O02 | `POST /v1/kitchen-logs/voice` · `adapters/aivokey_stt.py` | `test_api_f03_voice`, `test_adapter_stt` | **PARTIAL** (FR-1 BUILD; TTS/triase/webhook belum) | D9 golden set, `Q-MED-1`, **TTS terblokir: tidak ada model TTS di aivokey (ADR-0008)** |
| F04 Invoice OCR | `specs/F04-invoice-ocr-to-erp.md` | D04 | — | — | **SPEC_ONLY** | D10, VLM = aivokey |
| F05 Menu planner | `specs/F05-menu-2mingguan-planner.md` | O03 | m4 | `test_ml_m4_menu` | **PARTIAL** | D4/D11, endpoint |
| F06 Cold chain | `specs/F06-rantai-coldchain-distribution.md` | X01 | m7 + `security` | `test_ml_m7`, `test_security` | **PARTIAL** | D12, endpoint webhook |
| F07 NL-to-SQL | `specs/F07-nl-to-sql-analyst.md` | A01–A02 | — | — | **SPEC_ONLY** | D13, read-only policy |
| F08 Complaint triage | `specs/F08-complaint-triage.md` | O02, X01 | m3 | `test_ml_m3_triage` | **PARTIAL** | D14, endpoint |
| F09 Training media | `specs/F09-kitchen-training-media.md` | — | — | — | **SPEC_ONLY** | D5/D15 |
| F10 Platform | `specs/F10-platform-cache-router-eval.md` | — | m8 | `test_ml_m8_eval` | **PARTIAL** | D16, cache/router belum, **dan decision router tidak ada di aivokey (ADR-0008)** |
| F11 Live pantau | `specs/F11-live-kitchen-monitor.md` | D05 | `GET /v1/qc/live/*` · m9 | golden ukuran frame: `scripts/measure_live_frame_sizes.py` (20 kasus) | **SPEC_ONLY** | ADR-0005, `Q-F11-1`/`Q-F11-3`, endpoint belum ada |

**Ringkasan fitur:** 1 BUILD · 6 PARTIAL · 4 SPEC_ONLY.

Level requirement (bukan fitur): 5 komponen **BUILD** — foto→verdict, gate confidence,
precheck blur/gelap, audit hash chain, HMAC library. 5 **PARTIAL** (RAG, triage, menu,
coldchain, ledger per batch). 5 **FAKE/CUT** (portal medis, pencairan, kuota, fraud, opt-out).

## 3. Matriks layar → kode

Wireframe low-fi 17/17 layar: `design-system/wireframes.html` (tabel audit gap di bagian 6).

| Layar | Komponen UI | Data | Status |
|---|---|---|---|
| O01 Audit Q1–Q4 | 4 kartu bukti, pemilih 2×2, chip status, advisory | batch, sisa %, confidence | PARTIAL — UI prototipe, API belum Q1–Q4 |
| O02 Triase sinyal | feed, urgensi, ack | signal | PARTIAL — `m3` ada |
| O03 Keputusan menu | opsi, bukti, konfirmasi | decision, menu | PARTIAL — `m4` ada |
| SC01–SC06 | siklus ompreng, offline, pantangan | ompreng, school | MISSING |
| D01 QC foto | kamera, chip verdict, findings | `qc_records` | **BUILD** |
| D02 Retake | alasan precheck, panduan | precheck | **BUILD** (UI belum) |
| D03 APD | snapshot, 4 item | — | MISSING (P1) |
| D04 Nota OCR | upload, field | — | MISSING (F04) |
| D05 Live pantau | stream, policy | frame live | SPEC_ONLY (F11) |
| A01 Sidak | stratifikasi | — | MISSING |
| A02 Verifikasi rantai | hash, prev_hash | `audit_logs` | PARTIAL — API belum |
| X01 Alert | stepper eskalasi | — | MISSING — N OPEN |

## 4. Bukti verifikasi

| Cek | Perintah | Hasil |
|---|---|---|
| Test suite | `.venv/bin/python -m pytest kitchen-qc/tests -q` | **87 passed** (2026-11-27; naik dari 74 — F03 voice + adapter STT/aivokey ditambahkan) |
| Test tanpa jaringan | `httpx.MockTransport` | ya |
| Golden F01 | `test_golden_f01.py` | ada, 20 kasus (P5) |
| Audit chain | `test_store.py` | hash chain + trigger immutability |
| Blur calibration | `blur-calibration.json` | 36 foto, `FOCUS_MIN=1.545` |
| Golden F11 (ukuran frame) | `scripts/measure_live_frame_sizes.py --check` | **20 kasus**, 5/5 rung OK (58–87% anggaran), exit 0 |
| Golden F11 (verdict) | `scripts/measure_live_verdict.py [--with-vision]` | **24 kasus**: M1 raw 4/24 menyimpang → canon 0/24; M2 **6/15** sama (gate GAGAL) |
| Prototipe | `node --check docs/inspiration/app.js`, HTTP 200 | lihat §7 |
| Diagram | `./render-diagrams.sh` | lihat §7 |

## 5. Drift register

| # | Klaim/dokumen | Kenyataan | Dampak | Tindakan |
|---|---|---|---|---|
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
| Panggilan aivokey nyata | **BERHASIL** — verdict WARN, confidence 0,7, gate auto, 8.658 ms | ADR-0008 |

## 5A. Kontrak API

Sumber: `docs/api/openapi.yaml` (OpenAPI 3.1.0). Alat: `scripts/check_api_contract.py`.

| Hal | Nilai | Bukti |
|---|---|---|
| Path | 18 | `yaml.safe_load` → `paths 18` |
| Operation | 21 | idem → `operations 21` |
| Schema | 18 | idem → `schemas 18` |
| `implemented` | **1** (`POST /v1/qc/photos`) | drift check cocok dengan `app/api.py` |
| `planned` | 20 | `x-status: planned` |
| Koleksi Bruno | 21 request | `python3 scripts/gen_bruno.py` |
| Hook kontrak | 9 pemeriksaan lulus | `python3 scripts/check_api_contract.py` |
| Hook git | pre-commit, warning saja | `bash scripts/install_hooks.sh` |

Kontrak **tidak menaikkan status fitur**. Endpoint `planned` tetap SPEC_ONLY sampai ada
kode + test. Yang berubah hanya: bentuk wire sudah disepakati dan bisa diuji lebih dulu.

## 6. Feature flag

Registry: `FEATURE-FLAGS.md`. Ringkas: 13 flag lab (default OFF; `live_monitor` tanpa kamera nyata, perekam voice/klip lazy-load) + `face_login_server`/`alt_provider` **LOCKED** (P4/P1, ADR-0007).
Flag tidak menaikkan status fitur; eksperimen tetap FLAG sampai punya AC + golden set.

## 7. Log verifikasi 2026-11-27

Diisi setelah konsolidasi:

- `pytest kitchen-qc/tests -q` → **87 passed, 8,93 dtk** (terakhir; termasuk F03 voice + adapter STT/aivokey; F11 belum ada kode).
- `./render-diagrams.sh` → **56 blok, 0 gagal, 113 SVG** (termasuk passkey + media paralel; 49/106 sebelum F11).
- `node --check docs/inspiration/app.js` → exit 0.
- `python3 scripts/verify_docs.py` → **PASS penuh** (dokumen, link, spec, work log, traceability, flag, ikon, JS, pytest, mermaid).
- `python3 -m http.server 8765` + `GET /docs/inspiration/` → **200**.
- Link checker `docs/**/*.md` + `inspiration/*.html` → **0 path lokal hilang**.
- Prototipe: 390 px dan 1440 px tanpa overflow horizontal; console DevTools bersih.
- Labs: flag ON/OFF tidak memanggil API; reset mengembalikan semua OFF.
- Work log konsolidasi: `docs/work/2026-11-27-sdd-consolidation.md`.
- Token kanonik: `--primary #2563EB`, `--accent #EA580C`, `--fg #1E293B`, `--bg #F8FAFC`; Fira Sans/Code ter-load (`document.fonts.check` true).

- F11 live monitor (dokumen saja): golden set ukuran frame **20 kasus**,
  `scripts/measure_live_frame_sizes.py --check` → 5/5 rung OK (58–87% anggaran), exit 0.
- F11: `scripts/check_live_rung_drift.py` → **6 dokumen, 6 rung, drift 0**; belum ada kode/test.
- F11 golden verdict: M1 `raw` 4/24 menyimpang → `canon` **0/24**; M2 **6/15** sama (18 panggilan model) → gate GAGAL, I11 tetap; drift **A11** dicatat.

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
| `docs/SKILLS-AND-VULTR-BUDGET.md` | `docs/research/` | riset |
| `docs/RAW-*.md` | `docs/research/` | bukti pengukuran |
| `docs/PROMPT-*.md` | `docs/research/prompts/` | prompt riset |
| `docs/raw/` (mindmap, PDF/zip mentah, hasil ekstraksi) | `docs/archive/raw/` | arsip sumber mentah — baca untuk konteks, bukan sumber kebenaran desain |
| `docs/PROMPT-MOCKUP-NO-API.md` | `docs/` (tetap) | prompt mockup tanpa API (kanonik, diperbarui §1A) |

Aturan: dokumen di `archive/` **tidak boleh** dijadikan acuan baru; hanya bukti sejarah.

## 9. Gap register (prioritas)

1. **F01 spec ↔ kode** (A1) — pilih satu kontrak sebelum integrasi UI.
2. **Idempotency + retensi** (A2/A4) — wajib sebelum pilot.
3. **Q1–Q4** belum ada di AI/API — fitur inti hero flow.
4. **Endpoint F02/F03/F05/F06/F08** — logika ada, API belum.
5. **Postgres/Object Storage** (A3) — ADR-0004.
6. **Deploy** — Dockerfile + URL demo belum ada.
7. **Prototipe ↔ API** — belum terhubung (demo statis).
8. **F11 live pantau** — spec + ADR + 2 golden set (ukuran 20 kasus, verdict 24 kasus), **0 endpoint**. `Q-F11-2` sebagian terjawab; `Q-F11-5` **dijawab: verdict dari frame belum boleh** (6/15). Blocker: `Q-F11-3` (URL snapshot CCTV), `Q-F11-1` (uplink lapangan), dan bug precheck A11.
