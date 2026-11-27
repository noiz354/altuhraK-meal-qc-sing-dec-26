# API Contract + Bruno + Hook Pengecekan — 2026-11-27

Status: **Selesai** · Pemilik: agen
Terkait: `adr/0006-batch-centric-api.md` · `specs/F11-API-CONTRACT.md` · `03-ARCHITECTURE-SPEC.md` §4 · `02-DOMAIN-SPEC.md` §2

## 1. Tujuan

Satu kontrak wire untuk seluruh kebutuhan program, dengan **batch sebagai resource akar**,
plus koleksi Bruno dan hook yang mencegah kontrak menyimpang dari kode.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/api/openapi.yaml` | BARU — OpenAPI 3.1.0, 18 path, 21 operation, 18 schema |
| `docs/api/bruno/meal-qc/**` | BARU — 21 `.bru` + `bruno.json` + `environments/local.bru` (dibuat generator) |
| `docs/api/bruno/README.md` | BARU — cara pakai Bruno |
| `docs/api/bruno/meal-qc/collection.bru` | BARU — hook level koleksi |
| `scripts/hooks/pre-commit` | BARU — git hook, **warning saja** (exit 0) |
| `scripts/install_hooks.sh` | BARU — pemasang hook (`--check` untuk status) |
| `docs/api/openapi.yaml` | + `POST /v1/kitchen-logs/voice` (`implemented`), schema `ErrorLegacy` + `KitchenLogVoice` |
| `docs/05-TRACEABILITY.md` | + A12 (dua bentuk error), §5A status kontrak |
| `docs/inspiration/index.html` | FIX — simbol `fingerprint` berisi `<use>` menggantung ke `#fingerprint-pattern` yang tidak ada inline; diganti path dari sprite |
| `scripts/gen_bruno.py` | BARU — OpenAPI → Bruno (sumber tunggal, tidak ada drift manual) |
| `scripts/check_api_contract.py` | BARU — hook 3 mode: `--spec` / `--drift` / `--bru` |
| `docs/adr/0006-batch-centric-api.md` | BARU — keputusan batch sebagai resource akar |
| `docs/03-ARCHITECTURE-SPEC.md` §4 | Diperbarui — menunjuk ke kontrak |
| `docs/05-TRACEABILITY.md` | Diperbarui — status kontrak |

## 3. Bukti

```bash
.venv/bin/python -c "import yaml; d=yaml.safe_load(open('docs/api/openapi.yaml'))"
```
Hasil: `openapi 3.1.0`, `paths 18`, `operations 21`, `schemas 18`, `implemented: ['POST /v1/qc/photos']`

```bash
python3 scripts/gen_bruno.py
```
Hasil: `21 request -> docs/api/bruno/meal-qc`

```bash
python3 scripts/check_api_contract.py
```
Hasil: `9 lulus, 0 gagal` (22 request setelah `kitchen-logs/voice` masuk)

**Uji negatif** (hook harus menangkap, bukan hanya lulus):

| Disuntikkan | Hasil |
|---|---|
| Path `/v1/stream/hls.m3u8` | `FAIL /v1/stream/hls.m3u8: 'hls' dilarang oleh ADR-0005` |
| `createBatch` ditandai `implemented` padahal tak ada di kode | `FAIL ditandai implemented tapi tidak ada di kode: POST /v1/batches` |
| `POST /v1/qc/photos` ditandai `planned` padahal ada di kode | `FAIL spec bilang planned tapi kode sudah punya: POST /v1/qc/photos — naikkan x-status` |
| File `.bru` diubah manual | `FAIL koleksi Bruno berbeda dari spec — jalankan scripts/gen_bruno.py lalu commit` |

Setelah dipulihkan: `9 lulus, 0 gagal`.

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: `74 passed` (tidak ada kode aplikasi yang diubah)

### Hook Bruno per request

```bash
node -e 'lang.bruToJsonV2(...)'   # parse 21 file
```
Hasil: `parse OK: 21 | gagal: 0`

Server uji: `uvicorn app.api:create_app --factory --port 8011` → `/openapi.json` `200`.

```bash
npx bru run evidence/uploadQcPhoto.bru --env local --env-var baseUrl=http://localhost:8011
```
Hasil: `422 Unprocessable Entity` → `uploadQcPhoto: 422 (kontrak: 200, 401, 413, 415, 422, 429)`
→ **PASS**. `script:pre-request` menyuntik `X-Api-Key` dari env; `script:post-response`
membandingkan status dengan daftar yang didokumentasikan.

```bash
npx bru run batch/createBatch.bru --env local --env-var baseUrl=http://localhost:8011
```
Hasil: `createBatch: status 404 tidak ada di kontrak; diizinkan 201, 401, 422` → **FAIL**.
Ini perilaku yang diinginkan: endpoint `planned` mengembalikan 404, dan hook menandainya
sebagai ketidaksesuaian kontrak, bukan lolos diam-diam.

### Hook git (warning saja)

```bash
bash scripts/hooks/pre-commit   # dijalankan dari /tmp untuk menguji path resolution
```
Hasil: `9 lulus, 0 gagal` · `semua .bru bisa diparse` · `dokumen konsisten` → `Bersih.`

Uji negatif (spec disuntik path `/v1/bad/rtsp`):
Hasil: `FAIL /v1/bad/rtsp: 'rtsp' dilarang oleh ADR-0005` + `FAIL koleksi Bruno berbeda
dari spec` → `1 peringatan — commit tetap dilanjutkan (mode warning)` → **exit 0**.

```bash
bash scripts/install_hooks.sh --check
```
Hasil: `Bukan git repo` (repo belum di-`git init`) — hook tersedia di `scripts/hooks/`,
tidak hilang; `install_hooks.sh` akan memasang `core.hooksPath` setelah `git init`.

### Verifikasi dokumen penuh

```bash
python3 scripts/verify_docs.py
```
Hasil: `PASS pytest: 87 passed` · `PASS mermaid: blok 56, gagal 0, svg 113` ·
`PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS, pytest, mermaid`

Sebelum perbaikan, verifier gagal dua kali: `work log ... kurang bagian: ## 6. Next step`
(work log F11, sudah sinkron) dan `ikon tidak punya symbol: #fingerprint-pattern`
(diperbaiki di `docs/inspiration/index.html`).

## 4. Keputusan

1. **Batch sebagai resource akar** — `adr/0006-batch-centric-api.md`. Tidak ada endpoint per
   ompreng: mindmap menyatakan `gak ada print`, jadi identitas fisik tidak ada; kebutuhan
   nyata adalah agregat per sekolah per hari.
2. **F11 diikuti, tidak ditimpa.** `specs/F11-API-CONTRACT.md` sudah menetapkan 4 endpoint live
   + rung policy. Kontrak baru memakai bentuk yang sama persis.
3. **Format error `{"detail": "<snake_case>"}`** — bukan `{"error": ...}` seperti di `specs/F01`.
   Yang dipakai adalah bentuk yang benar-benar dikembalikan FastAPI (`api.py:36`).
4. **`POST /v1/qc/photos` dibekukan.** `x-status: implemented`, bentuk respons tidak diubah;
   `batch_id` hanya field opsional tambahan.
5. **Bruno dibuat generator, bukan ditulis tangan.** Kalau ditulis tangan, 21 file akan
   menyimpang dari spec dalam satu minggu.
6. **Hook memeriksa drift dua arah.** Awalnya hanya menangkap "spec bilang implemented tapi
   tidak ada di kode"; uji negatif menunjukkan arah sebaliknya juga perlu.
7. **Hook git = warning, bukan blocking.** Repo ini prototipe dan belum punya CI. Memblokir
   commit karena dokumen belum sinkron menghentikan kerja tanpa mencegah kerusakan nyata.
   Naikkan ke blocking setelah CI ada (`06-SDD-PROCESS.md`).
8. **Bruno memakai nama method huruf kecil** (`get {`, bukan `GET {`). Ditemukan lewat
   `@usebruno/lang` — 21 file gagal parse sebelum diperbaiki.
9. **Hook Bruno bukan sekadar dokumentasi.** `script:post-response` membandingkan status nyata
   dengan daftar di `responses` OpenAPI, jadi request yang menyimpang dari kontrak gagal.

## 5. Open question

- `Q-API1` — Apakah `POST /v1/qc/photos` perlu dipertahankan selamanya, atau di-deprecate setelah
  `/v1/batches/{id}/evidence` dibangun? **Dampak:** 74 test + semua klien demo. Pemutus: pemilik produk.
- `Q-API2` — Auth masih 1 `X-Api-Key` untuk 5 aktor. Kapan pindah ke JWT dengan klaim peran?
  **Dampak:** seluruh endpoint. Pemutus: pemilik produk.
- `Q-API3` — Endpoint `/v1/rag/ask` mengembalikan `503 corpus_unavailable` sampai D3 selesai.
  Apakah lebih baik endpoint tidak didaftarkan sama sekali? **Dampak:** Bruno menampilkan request
  yang selalu gagal. Pemutus: pemilik produk.
- `Q-API4` — `GET /v1/batches/{batch_id}/audit` belum punya batas `limit`; rantai panjang bisa
  lambat. **Dampak:** performa. Pemutus: arsitek.
- `Q-API5` — Dua bentuk error hidup bersama: `{"detail":...}` (baru) dan `{"error":...}`
  (`kitchen-logs/voice`, drift A12). Normalisasi = ubah kode + test. **Dampak:** semua klien.
  Pemutus: pemilik produk.
- `Q-API6` — Hook `check_api_contract.py` hanya memeriksa properti `error` pada schema inline,
  bukan yang lewat `$ref`. Celah ini yang membuat A12 lolos otomatis. **Dampak:** drift error
  bisa tak terdeteksi. Pemutus: arsitek.

## 6. Yang dilewati

- `Q-API1`–`Q-API6` belum diputuskan (lihat §5): alias endpoint, JWT, `503` RAG, batas `limit` audit, normalisasi error, celah `$ref` checker.
- Rincian akumulasi: `docs/work/2026-11-27-yang-dilewati.md` §6.4.

## 7. Next step

- [ ] Implementasi `POST /v1/batches` + `transitions` (fondasi semua endpoint anak).
- [ ] Tambah `--drift` ke pre-commit / CI (`06-SDD-PROCESS.md`).
- [ ] Putuskan `Q-API1` sebelum menambah endpoint baru di atas `/v1/qc/photos`.
- [x] Jalankan Bruno terhadap server nyata — 422 PASS, 404 FAIL (bukti di §3).
- [ ] `git init` lalu `bash scripts/install_hooks.sh` supaya pre-commit aktif.
- [ ] Naikkan hook ke blocking setelah CI tersedia (`06-SDD-PROCESS.md`).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto → verdict | `test_api_f01.py` (semua), `test_golden_f01.py` | Klien integrasi memakai kontrak yang salah; foto tanpa verdict valid |
| F03 voice | `test_api_f03_voice.py` (semua) | Kontrak endpoint audio menyimpang dari dokumen; petugas tidak tahu laporannya gagal |
| Audit hash chain | `test_store.py` | Jejak audit bisa diubah tanpa terdeteksi |
