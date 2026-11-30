# MATRIKS ASYNC vs SYNC + MESSAGE QUEUE — Semua Flow (45 Layar + Kontrak OpenAPI)

Tanggal: 2026-11-28 · Status: **Draft untuk putuskan** · Terkait: `app/api.py`, `docs/api/openapi.yaml`, `docs/05-TRACEABILITY.md`, `docs/TECH-STACK-TERPASANG.md`
Diminta: "ada beberapa flow, bisa dibuat async dibandingkan sync ? buatkan matriks yang bisa pakai sistem message queue"

Dokumen ini menjawab pertanyaan itu. Prinsipnya: **hanya flow yang (a) panggilan eksternal lambat, (b) bisa retry safely, atau (c) berat CPU, yang layak jadi async.** Flow CRUD + audit tetap sync.

## 0. Kondisi sekarang (terverifikasi, bukan tebakan)

| Hal | Nilai |
|---|---|
| Endpoint terpasang | 26 handler `async def` di `app/api.py` + 2 lama F01/F03 |
| Yang sebenarnya async | **Hanya 2**: `adapters/provider gateway_vision.classify` (httpx sync, retry 2x, timeout 30s) dan `adapters/llm_stt.transcribe+extract` (httpx sync, timeout 60s) |
| Yang sudah queue-ready | `store.append_audit` (hash chain atomik), HMAC webhook `security.verify()`, idempotency di `/v1/batches/{id}/transitions` |
| Broker terpasang | **tidak ada**. `arq`, `celery`, `dramatiq`, `huey` hanya terpasang (`TECH-STACK-TERPASANG.md` §3) — tidak ada worker, tidak ada koneksi Redis/Valkey |
| Konstitusi | `AGENTS.md` §4: rule-nya adalah "jangan menambah framework/stack baru kecuali diminta eksplisit". **Message queue = stack baru.** |

```mermaid
flowchart TB
    subgraph SYNC["Sync tetap (jangan di queue)"]
        CRUD["CRUD batch/sppg/school/pantangan<br/>GET waste/audit/signals"]
        AUDIT["append_audit hash chain"]
        HMACW["webhook coldchain HMAC verify"]
        CRUD --> AUDIT
    end
    subgraph ASYNC["Async / queue (layak)"]
        AI["vision provider terdaftar + STT chat<br/>30-60 detik, retry 2x"]
        VLM["OCR nota (F04) planned<br/>estimasi > 2 detik"]
        RAG["RAG embed + retrieve<br/>planned, korpus D3 belum ada"]
        WEBHOOK["webhook keluar WEBHOOK_OUT_URL<br/>retry 3x per security.send_webhook"]
        JOB["Batch job: agregasi 100 foto,<br/>export PDF/XLSX, forecast"]
    end
    SYNC -. "bukan queue" .-> AI
```

## 1. Matriks keputusan utama (satu baris per flow)

> Kolom **Layak async?** = putusan. **Queue** = nama queue yang paling murah yang sudah terpasang. **Alternatif** = cara tanpa queue bila tidak mau tambah stack.

| # | Flow (layar) | Endpoint | Latency terukur | Layak async? | Queue yang dipakai | Alasan |
|---|---|---|---|---|---|---|
| 1 | QC foto F01 (09, 10) | `POST /v1/qc/photos` | **30 dtk** timeout, retry 2x (2dtk, 6dtk) | **YA** | `qc-vision` (arq/Redis, atau Valkey bila dipilih) | Panggilan eksternal lambat; bisa retry safely; precheck + dHash lokal tetap sync (murah) |
| 2 | Voice note F03 (41) | `POST /v1/kitchen-logs/voice` | **60 dtk** timeout, 2 panggilan berurutan (STT + extract) | **YA** | `stt-extract` (arq) | Paling lambat; urutan STT→extract bisa dipecah jadi 2 job |
| 3 | SOP RAG F02 (26) | `POST /v1/rag/ask` | **planned**, belum ada | **YA** (saat korpus ada) | `rag-embed` + `rag-retrieve` | Embed batch + retrieve; **sekarang kosong**: D3 korpus belum ada, BM25-sync cukup |
| 4 | OCR nota F04 (11, 24) | `POST /v1/invoices` (planned) | estimasi **> 2 dtk** | **YA** | `ocr` | Sama polanya dengan vision; field confidence rendah → `Perlu dicek` |
| 5 | Webhook keluar eskalasi (14, 22) | `security.send_webhook()` | 10 dtk timeout × 3 retry | **YA** | `webhook-out` | Outbound lambat/flaky; jangan blokir respons 202; **masuk tetap sync** (HMAC) |
| 6 | Batch agregasi / ekspor (01, 03, 29) | `POST /v1/batches/{id}/menu-plan`, export PDF/XLSX | > 2 dtk CPU | **YA** | `batch-jobs` | WeasyPrint/OpenPyXL terpasang teruji render; sesi demo tetap butuh hasil sinkron untuk 1 foto |
| 7 | Eskalasi N menit (14) | timer/lazy-check | konstitusi bilang: **hitung saat dibaca**, bukan timer | **TIDAK** | `apscheduler` tidak dipakai | Tambah proses timer = menambah titik gagal; lazy-count selalu benar — lihat PETA-INSPIRASI #4 |
| 8 | CRUD batch/waste/sppg/sekolah (04, 05, 06, 16, 17) | `POST /v1/batches`, `PUT .../waste`, `POST /v1/sppg` | **< 50 dtk** (Postgres lokal) | **TIDAK** | — (tetap sync) | Kecil, atomik, butuh hasil langsung untuk UI; queue hanya menambah kompleksitas |
| 9 | Audit hash chain (13) | `store.append_audit` | single row write | **TIDAK** | — | Harus atomik dengan mutasi (satu transaksi sama); di queue = jendela audit hilang |
| 10 | Antrean offline klien (07) | IndexedDB + `Idempotency-Key` | lokal | **TIDAK** (server) | — | Ini sudah queue di **klien** (mauk outbox); server tugasnya hanya idempoten |
| 11 | Live frame F11 (40) | `GET /v1/qc/live/*` | streaming/T1 | **TIDAK** | — | Frame bukan job; kebijakan rung di `GET /v1/qc/live/policy` sudah cukup |

## 2. Matriks per layar (45 layar, statusnya sekarang)

| Layar | Nama | Flow utama | Async/Sync sekarang | Rekomendasi |
|---|---|---|---|---|
| 00 | Peta fitur | `GET /v1/health` | sync | sync |
| 01 | Audit sisa Q1–Q4 | `GET waste` + `GET audit` | sync | sync (baca) |
| 02 | Triase sinyal | `POST /signals` + `GET /signals` | sync (`m3_triage` API belum ada) | **queue `triage`** saat m3 disambungkan (embedding + cluster) |
| 03 | Keputusan menu | `POST /menu-plan` | stub `akg_source: unverified` | **queue `menu-plan`** bila dipanggil chat provider terdaftar (> 2 dtk) |
| 04 | Terima ompreng | `POST /transitions` | sync + idempoten | sync |
| 05 | Hitung sisa | `PUT /waste` | sync | sync |
| 06 | Balikin ompreng | `POST /transitions` | sync | sync |
| 07 | Antrean sinkron | outbox klien + idempoten server | sync server | sync (queue di klien, sesuai Pola A) |
| 08 | Pantangan siswa | `POST /pantangan` | sync | sync |
| 09 | QC foto | `POST /qc/photos` | sync 30 dtk | **queue `qc-vision`** (pengguna tetap dapat hasil sinkron untuk demo) |
| 10 | Retake | precheck lokal | sync (`vision.calls == 0`) | sync |
| 11 | Nota supplier | `POST /invoices` (planned) | — | **queue `ocr`** |
| 12 | Sidak | `POST /inspection` | sync | sync |
| 13 | Verifikasi rantai | `GET /audit` | sync | sync |
| 14 | Alert + eskalasi | `POST /webhooks/coldchain` (HMAC) + `send_webhook` | masuk sync; keluar retry 3x | masuk sync; **keluar → queue `webhook-out`** |
| 15 | Onboarding sekolah | `POST /onboarding/schools` (planned) | — | sync |
| 16 | Pendaftaran SPPG | `POST /sppg` | sync | sync |
| 17 | Pendaftaran sekolah | `POST /schools` | sync | sync |
| 18 | Rute pasok | sub-request jadwal | — | sync |
| 19 | Jadwal mingguan | sub-request menu-plan | — | sync |
| 20 | Pemberangkatan batch | `POST /batches` + `POST /transitions` | sync | sync |
| 21 | Dasar keputusan | `GET waste` + `GET menu-plan` | sync | sync |
| 22 | Pengalihan berlebih | `POST /redistribute` | sync | sync |
| 23 | Supplier | `GET /sppg` + nota | sync | sync |
| 24 | Nota tercatat | `POST /invoices` | sync | **queue `ocr`** (sama #11) |
| 25 | Rekap & pembayaran | baca batch + nota | sync | sync |
| 26 | SOP & Halal | `POST /rag/ask` | sync BM25, korpus kosong | **queue `rag-embed` + `rag-retrieve`** saat D3 korpus ada |
| 27 | NL-to-SQL | planned | — | **queue `nl2sql`** bila dibangun (F07 SPEC_ONLY) — LLM lambat |
| 28 | Pelatihan | planned | — | **queue `training-media`** bila dibangun (F09 SPEC_ONLY) — text-to-image/video lambat |
| 29 | Platform | `GET /health`, `GET /live/policy` | sync | sync |
| 30 | Labs & flag | `mealqc.flags.v1` (klien) | sync | sync |
| 31–36 | Labs KUOTA/kitchen-cup/dll | planned | — | sync |
| 37 | Labs CCTV | `GET /live/policy` | sync | sync |
| 38 | Labs Aplikasi native | planned | — | sync |
| 39 | Labs Dapur 3D | three.js vendor | sync | sync |
| 40 | Labs Live pantau | `GET /live/*` | sync | sync |
| 41 | Labs Voice note | `POST /kitchen-logs/voice` | sync 60 dtk | **queue `stt-extract`** |
| 42 | Labs Klip insiden | MediaRecorder | sync | sync |
| 43 | Labs Login passkey | passkey perangkat | sync | sync |
| 44 | Labs Face server | LOCKED P4 | — | **tidak ada (dilarang)** |
| 45 | Labs Provider alternatif | LOCKED P1 | — | **tidak ada (dilarang)** |

## 3. Pilihan queue (semua sudah terpasang, tinggal dinyalakan)

| Pilihan | Paket | Kapan pilih | Konsekuensi |
|---|---|---|---|
| **A. ARQ + Redis/Valkey** | `arq 0.28.0` + `redis 5.3.1` + Valkey `valkey/valkey:8-alpine` (docker-compose sudah ada) | **Rekomendasi pertama** | Paling ringan; cocok untuk job 2–60 dtk; satu broker yang sama untuk rate-limit/cache |
| B. Celery + Redis | `celery 5.7.0` | Butuh scheduler/beat untuk eskalasi terjadwal | 3 proses baru untuk pekerjaan yang sekarang bisa lazy-count; lebih berat |
| C. Dramatiq / Huey | `dramatiq 2.2.1`, `huey 3.5.4` | Alternatif ringan bila arq tidak cocok | API berbeda; bukan masalah besar |
| D. Tanpa tambah stack | `BackgroundTasks` FastAPI | Job boleh hilang (best-effort) | Tidak durable; request hilang bila worker mati — **bukan untuk hasil yang audit-able** |

Keputusan yang sudah tercatat di `TECH-STACK-TERPASANG.md` §5: **redis 5.3.1** (bukan 8.2.0) karena `arq` mensyaratkan `<6`. Jadi pilihan A sudah dipin dan tidak bisa di-upgrade seenaknya.

## 4. Apa yang berubah bila async dipakai

| Hari ini (sync) | Setelah queue |
|---|---|
| `POST /v1/qc/photos` → 200 dalam ≤ 30 dtk, lalu simpan | `POST /v1/qc/photos` → **202 `job_id`**; hasil di `GET /v1/qc/photos/{job_id}` (atau `GET /v1/batches/{id}/evidence` sudah mencakup polling) |
| Timeout ditangani retry 2x lalu fail-open ke manusia | Retry otomatis dengan backoff 2/10/30 dtk + `Idempotency-Key`; kegagalan 3x → status `failed` + antre manual |
| Upload 100 foto = 100 request berurutan lambat | Enqueue 100 job, worker paralel, hasil datanya siap per batch |

**Kontrak OpenAPI musti diperbarui** untuk flow async: tambah `202` + `GET /v1/jobs/{job_id}` dan dokumentasikan `Idempotency-Key` wajib untuk semua POST yang masuk queue.

## 5. Yang TIDAK boleh di-async-kan (batas konstitusi)

| Flow | Alasan |
|---|---|
| `append_audit` hash chain | Atomik dengan mutasi; kalau di queue, audit bisa hilang antara mutasi dan tulis rantai |
| Eskalasi N menit | Konstitusi: hitung saat dibaca (`now - sent_at > ESCALATION_*_MIN`), bukan timer |
| Webhook **masuk** coldchain | Harus 202 cepat + verifikasi HMAC sinkron (P3); queue hanya untuk webhook **keluar** |
| CRUD + audit yang dibaca UI langsung | Butuh hasil seketika; queue = UI menunggu tanpa hasil |

## 6. Rekomendasi urutan (paling murah dulu)

1. **Tanpa queue dulu**: pisahkan `precheck` (lokal, murah) dari `vision` (30 dtk) sebagai dua fase — sudah ada di kode; precheck tetap sync, vision dibungkus timeout yang lebih pendek dan status `needs_review` bila timeout. Nol stack baru.
2. **Pasang ARQ + Valkey**: `docker compose up -d valkey`, tambah satu worker `python -m arq app.workers.WorkerSettings`. Package `arq` + `redis 5.3.1` sudah terpasang (`TECH-STACK-TERPASANG.md` §3). Tanpa upgrade pin (konflik §5).
3. **Pindahkan `vision` dan `stt-extract` ke queue** (flow #1, #2). Endpoint terima upload, simpan `job_id`, kembalikan **202**. Polling pakai `GET /v1/batches/{id}/evidence` yang sudah ada — tidak butuh endpoint baru.
4. **Queue webhook keluar** (#5): `send_webhook` — yang sekarang retry 3x sync jadi job durable dengan retry + backoff; 202 tetap cepat.
5. **Baru sentuh RAG/OCR/NL-to-SQL/training** (#3, #4, #27, #28) saat korpus/model tersedia (D4 RESOLVED 2026-11-30 — CSV resmi tersedia); itu alur SPEC_ONLY.

## 7. Open question (butuh putusan pemilik produk)

| ID | Pertanyaan | Dampak |
|---|---|---|
| Q-ASYNC-1 | Pilih queue: **ARQ** (rekomendasi), Celery, atau tetap sync + timeout? | Menentukan 1 broker baru; konflik versi terpin (`redis 5.3.1` karena arq) |
| Q-ASYNC-2 | Boleh tambah stack baru? `AGENTS.md` §3 bilang framework baru dilarang kecuali diminta eksplisit | Kalau tidak boleh: dipakai `BackgroundTasks` (best-effort, tidak durable) |
| Q-ASYNC-3 | Upload foto 100x: paralel worker berapa? | Menentukan biaya provider gateway per batch |
| Q-ASYNC-4 | Webhook keluar: pakai `WEBHOOK_OUT_URL` yang sudah ada, atau tambah Valkey untuk antrian? | Menentukan apakah `docker compose up -d valkey` wajib sebelum submit |

## 8. Verifikasi cepat

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q   # baseline 117 test hijau
docker compose config --quiet                     # compose valid (Valkey sudah di compose)
python3 scripts/verify_docs.py --fast             # link + work log
```

