# 2026-12-02 — Perbaikan triase 500 + hidupkan RAG/ingest & prediksi waste (admin)

Lanjutan dari `2026-12-02-admin-ui-ux-audit-rombak.md`. Tugas ini menyentuh **backend**
(koreksi atas laporan audit) dan **operasional lokal** (menghidupkan ulang admin dengan
model/provider dari sesi sebelumnya).

## 1. Tujuan

1. Perbaiki `GET /v1/triage/{batch_id}` yang selalu **HTTP 500** — diklaim di audit sebagai
   "kolom `batch_id` tidak ada", perlu akar masalah sebenarnya dan perbaikan yang benar.
2. Hidupkan kembali RAG/ingest memakai provider + model yang sudah dipakai di sesi
   sebelumnya (bukan menebak vendor baru).
3. Hidupkan admin dengan `F22_WASTE_PREDICTOR_ENABLED=true`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/store.py` | `qc_records.batch_id TEXT` di `SCHEMA`; migrasi idempoten `ADD COLUMN IF NOT EXISTS` + index `idx_qc_records_batch (batch_id, created_at DESC)`; `save_result(..., batch_id=None)` memakai **daftar kolom eksplisit** (bukan `INSERT INTO qc_records VALUES` posisional) |
| `kitchen-qc/app/api.py` | `qc_photo` meneruskan `batch_id` ke `save_result`; handler triase menormalkan `evidence` JSONB→list |
| `kitchen-qc/app/workers/tasks.py` | `vision_job` meneruskan `batch_id` (parameter ini **sudah ada** tapi tidak pernah disimpan) |
| `kitchen-qc/tests/test_triage_batch.py` | 3 test regresi baru |

### Akar masalah (bukan sekadar "kolom hilang")

`GET /v1/triage/{batch_id}` (`api.py:1116`) menjalankan
`SELECT verdict, confidence, evidence FROM qc_records WHERE batch_id=%s`, sedangkan tabel
`qc_records` hanya punya `id, created_at, verdict, confidence, evidence, model,
prompt_version, gate`. Jadi ada **dua bug berlapis**:

1. **Kolom tidak ada** → `psycopg.errors.UndefinedColumn` → 500 untuk semua batch
   (bukan hanya batch tanpa hasil QC).
2. **Data tidak pernah dikaitkan ke batch** → `save_result()` tidak punya parameter
   `batch_id`, padahal `vision_job(..., batch_id=None)` dan `qc_photo` sudah menerima
   `batch_id` dari request. Menambah kolom saja akan membuat triase selalu
   `needs_review` selamanya.

Perbaikan karena itu mencakup skema **dan** penulisan datanya.

3. Bug ketiga ditemukan oleh test baru: `evidence` tersimpan `JSONB` sehingga driver
   mengembalikan **string JSON** (`'["foto:Q4 sisa >30%"]'`), bukan array. UI (dan kontrak
   `AiTriageCard`) mengharapkan array. Handler kini mem-parse dengan fallback.

### Kenapa `ADD COLUMN` tanpa default

Sesuai `design-postgres-tables` + `postgres-database-migration`: `ADD COLUMN` nullable tanpa
default = metadata-only (tidak menulis ulang tabel), aman untuk tabel besar. Baris lama
tetap `NULL` (tidak ada batch) dan tidak dipalsukan menjadi batch tertentu. Index dibuat
`IF NOT EXISTS` dengan urutan `(batch_id, created_at DESC)` mengikuti pola query
`WHERE batch_id=%s ORDER BY created_at DESC LIMIT 1`. Repo ini belum memakai constraint
FK (3 FK di seluruh skema), jadi tidak ditambahkan FK baru di sini — konsisten dengan
pola yang ada, dicatat sebagai open question.

## 3. Bukti — perintah + hasil eksak

```bash
# test regresi baru
env ENV=LOCAL DATABASE_URL=postgresql://…@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_triage_batch.py -vv --tb=short
# test_triage_without_qc_result_returns_200_needs_review PASSED
# test_triage_reads_latest_qc_result_of_its_batch        PASSED
# test_triage_unknown_batch_still_404                    PASSED
# 3 passed

# suite terkait (store + civic adopt)
# 8 passed, 2 warnings

# suite penuh
# lihat §3a di bawah
```

Verifikasi live (backend 8012, DB `mealqc_live`) ada di §3a bersama hasil suite penuh.

## 4. Model & provider dari sesi sebelumnya (bukan tebakan)

Sumber: `docs/work/2026-11-30-at-10-rag-sop-halal-router.md` §4/§6 + memori AT-10.

| Hal | Nilai |
|---|---|
| Provider | `openrouter-AT10` (kind `openai_compatible`, `base_url=https://openrouter.ai/api/v1`, `api_key_env=OPENROUTER_KEY`, enabled) |
| Embed | `perplexity/pplx-embed-v1-0.6b` (1024-dim) |
| Chat/router/rerank | `upstage/solar-mini-4-5` |
| Korpus | `mealqc_live`: `sop_documents=8`, `sop_chunks=1234`, `tenant_id='_'` |

Temuan saat menghidupkan ulang: baris provider meminta env **`OPENROUTER_KEY`**, sedangkan
`.env` hanya punya **`OPENROUTER_API_KEY`** — `providers.api_key_for()` membaca nama env
apa adanya (`os.environ.get(row["api_key_env"])`), jadi tanpa alias kunci kosong dan ingest
kembali 503. `config.OPENROUTER_API_KEY` punya fallback ke `OPENROUTER_KEY`, tetapi registry
tidak memakai `config`. Solusi: alias saat menjalankan proses (`OPENROUTER_KEY="$OPENROUTER_API_KEY"`),
tanpa mengubah `.env` dan tanpa menulis secret ke dokumen.

## 5. Keputusan

1. **Kolom `batch_id` di `qc_records`**, bukan tabel join baru: satu hasil QC milik satu
   batch, dan `photo_uploads`/`live_frames` sudah memakai pola kolom `batch_id` langsung.
2. **`INSERT` dengan daftar kolom eksplisit** — urutan fisik kolom berbeda antara DB baru
   (`CREATE TABLE`) dan DB lama (kolom ditambahkan `ALTER` di akhir), sehingga `VALUES`
   posisional akan rusak di salah satu DB.
3. **`batch_id` nullable** — data lama tidak punya batch; memaksakan NOT NULL akan butuh
   nilai palsu.
4. **Tidak menambah FK** — konsisten dengan skema yang ada (3 FK total); dicatat sebagai
   open question Q5.
5. **Tidak mengubah `.env`** — alias env dilakukan di tingkat proses agar tidak
   menduplikasi secret di file.
6. **`F22_WASTE_PREDICTOR_ENABLED=1`** dipakai saat menjalankan backend; `.env` sudah
   memuat nilai ini, tetapi proses yang dijalankan tanpa `source .env` tidak membacanya
   (`config.py` tidak memuat `.env` otomatis).

## 6. Yang dilewati / belum diverifikasi

| # | Item | Alasan |
|---|---|---|
| L1 | Backfill `batch_id` untuk `qc_records` lama | Tidak ada sumber kebenaran (tidak pernah disimpan); mengarang pemetaan = data palsu |
| L2 | FK `qc_records.batch_id → batches(batch_id)` | Repo belum memakai FK untuk batch; perubahan pola skema butuh keputusan tersendiri |
| L3 | Uji `/v1/qc/photos` dengan gambar nyata + batch | Butuh kredensial gateway vision; verifikasi live dilakukan lewat `save_result` langsung |
| L4 | Worker ARQ `vision_job` end-to-end | Butuh Redis/ARQ worker berjalan; yang diuji hanya penerusan parameter |
| L5 | `verify_docs.py` penuh (pytest + mermaid) | Dijalankan `--fast`; suite pytest dijalankan terpisah (§3a) |

## 7. Open question

- **Q5 (skema):** perlukah FK `qc_records.batch_id` → `batches.batch_id`? Dampak: tanpa FK,
  batch yang dihapus meninggalkan referensi yatim (query triase tetap aman karena filter
  `WHERE batch_id=%s`).
- **Q6 (registry):** `api_key_env` di baris provider (`OPENROUTER_KEY`) tidak sama dengan
  nama env di `.env` (`OPENROUTER_API_KEY`). Sebaiknya diseragamkan di `.env`/seed, bukan
  alias per proses.
- **Q7 (prediktor):** `WASTE_PREDICTOR_ID` masih kosong → `POST /v1/predictors/waste`
  menjawab 200 dengan `prediksi: null, alasan_prediksi_null: prediktor_belum_terdaftar`.
  Perlu keputusan: daftarkan prediktor atau sembunyikan kartunya.

## 8. Dampak bila rusak

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Triase batch | `test_triage_batch.py::test_triage_without_qc_result_returns_200_needs_review` | endpoint 500 lagi → fitur AI tidak bisa dipakai dari admin |
| Triase membaca hasil batch yang benar | `test_triage_batch.py::test_triage_reads_latest_qc_result_of_its_batch` | hasil QC batch lain bocor ke batch ini (salah tindakan) |
| Triase batch tak dikenal | `test_triage_batch.py::test_triage_unknown_batch_still_404` | 500 menggantikan 404; UI tidak bisa membedakan "tidak ada" vs "server rusak" |
| Simpan hasil QC + rantai audit | `test_store.py::test_chain_verifies_after_two_saves` | `qc_records`/`audit_logs` tidak konsisten |
| RAG tanya & ingest | `docs/work/2026-11-30-at-10-rag-sop-halal-router.md` (live HTTP 200) | ingest 503 `provider_unavailable`, tanya 503 `corpus_unavailable` |

## 3a. Verifikasi live (2026-12-02, backend 8012 + DB `mealqc_live`)

Backend dijalankan dengan korpus + provider dari sesi AT-10:

```bash
ORK=$(sed -n 's/^export OPENROUTER_KEY=//p' ~/.bashrc | tr -d '"' | head -1)
ENV=LOCAL KC_ENV=dev QC_API_KEY=dev-admin-token F22_WASTE_PREDICTOR_ENABLED=1 \
DATABASE_URL=postgresql://…@127.0.0.1:5433/mealqc_live OPENROUTER_KEY="$ORK" \
  .venv/bin/python -m uvicorn app.api:create_app --factory --host 127.0.0.1 --port 8012
```

| Uji | Perintah | Hasil eksak |
|---|---|---|
| health | `GET /v1/health` | **200** |
| provider terdaftar | `GET /v1/providers` | **200**, 1 item `openrouter-AT10` (embed `perplexity/pplx-embed-v1-0.6b`) |
| triase (dulu 500) | `GET /v1/triage/{batch}` | **200** `{"category":null,"evidence":[],"gate":"needs_review","note":"Tanpa evidence — perlu ditinjau manual"}` |
| RAG tanya (endpoint hidup) | `POST /v1/copilot/ask` `{"question":"standar gizi makan bergizi gratis"}` | **200** `status=ok`, `citations=5`, `gate=auto`, model `pgvector-hybrid` |
| RAG endpoint legacy | `POST /v1/rag/ask` | 503 `corpus_unavailable` — endpoint ini tidak membaca `sop_chunks`; UI admin sudah dipindah ke `/v1/copilot/ask` |
| prediksi waste | `POST /v1/predictors/waste` | **200** `{"prediksi":null,"alasan_prediksi_null":"prediktor_belum_terdaftar"}` (flag ON; `WASTE_PREDICTOR_ID` kosong) |
| ingest (sebelum alias env) | `POST /v1/copilot/ingest` | 503 `provider_unavailable` / `EmbedError LocalProtocolError` karena `OPENROUTER_KEY` kosong di shell non-interaktif |
| ingest/embed (sesudah alias) | `Embedder.embed([...])` | **OK**, dim 1024 |

Bukti UI (Chrome DevTools MCP, `http://127.0.0.1:5178/#/ai`, batch `854d90e9…`):

- Triase: `NEEDS_REVIEW`, "Kategori: belum ada", "Tanpa bukti — perlu ditinjau manual".
- Tanya korpus: `AUTO`, keyakinan **0.85**, **5 sitasi** dengan
  `doc_title_readable` "Peraturan Badan Gizi Nasional Nomor 5 Tahun 2026 …" + `hal. 1`.

### Catatan lingkungan (dua jebakan yang terukur)

1. `.env` memuat `QC_API_KEY=` **kosong**; backend yang `source .env` akan menolak
   `dev-admin-token` (401). Jalankan dengan `QC_API_KEY=dev-admin-token` eksplisit.
2. `OPENROUTER_KEY` ada di `~/.bashrc`, tidak tersedia di shell non-interaktif.
   Tanpa alias, embed gagal `LocalProtocolError` → ingest 503. Ambil nilainya dari
   `~/.bashrc` saat menjalankan proses, jangan menyalin secret ke file.
