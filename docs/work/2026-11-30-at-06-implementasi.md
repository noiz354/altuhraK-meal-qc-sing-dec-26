# AT-06 — Nota supplier dibaca per baris menjadi tabel yang bisa dikoreksi — 2026-11-30

Status: **Selesai** · Pemilik: agen
Terkait: `docs/specs/F04-invoice-ocr-to-erp.md` · `docs/specs/F20-nota-tercatat-supplier.md` · `docs/specs/F26-nota-supplier-dapur.md` · ticket `30-11-26-adopt-tickets/AT-06.md` · rencana `docs/work/2026-11-30-at-06-rencana.md`

## 1. Tujuan

Foto nota supplier dibaca per baris (nama, qty, unit, harga_satuan, total) menjadi tabel yang bisa diperiksa dan dikoreksi sebelum total dikonfirmasi — tanpa model vision terdaftar (test pakai stub), tanpa mengubah status F04/F20/F26 (tetap PARTIAL), tanpa regresi `test_11_invoice_stub`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/ml/invoice_rules.py` (baru) | Aturan angka murni (parse rupiah/qty/selisih/mismatch dari `adopt/dokudata/pipeline/`) |
| `kitchen-qc/app/adapters/llm_vision_invoice.py` (baru) | Gateway vision AT-06 (`extract_invoice`, JSON skema ketat, `VisionError` 502/504) |
| `kitchen-qc/app/api.py` | `create_invoice` ditulis ulang (urutan input→DB→idempotensi→precheck→vision→hitung→simpan); `PUT /v1/invoices/{id}/koreksi`; helper `_invoice_rows_from_vision`; injeksi `vision_invoice`; role `X-Role` |
| `kitchen-qc/app/config.py` | `OCR_REVIEW_CONFIDENCE=0.85`, `VISION_TIMEOUT_S=30`, `INVOICE_ROLES=dapur,owner,admin`; `OPENROUTER_API_KEY` fallback `OPENROUTER_KEY` (dari `~/.bashrc`) |
| `kitchen-qc/app/store.py` | Tabel `invoice_revisions` + kolom aditif `invoices` (supplier_teks, total_diketahui, status_total, revisi, dikoreksi, alasan, model_vision, klasifikasi) |
| `kitchen-qc/tests/test_invoice_golden.py`, `test_invoice_ocr.py`, `test_invoice_correction.py`, `test_invoice_d04.py` (baru) | 34 test AT-06 (AC-1–15, AC-16–17) |
| `kitchen-qc/tests/fixtures/invoice_golden/*` (baru) | Golden 20 nota sintetis + 3 bukan-nota (manifest JSON + JPG) |
| `scripts/validate_invoice_golden.py` (baru) | Validator golden set (AC-1) |
| `docs/inspiration/index.html`, `docs/inspiration/d04-nota.js` | D04 di layar Dapur (tanpa flag lab baru; JS lazy-load) |
| `docs/FEATURE-FLAGS.md` | Baris `nota_d04` (test eksak dicantumkan) |

## 3. Bukti

```bash
/home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python -m pytest \
  kitchen-qc/tests/test_invoice*.py -q -p no:xdist --override-ini="addopts=" --no-header
```
Hasil: **34 passed** (test_invoice_golden 7, test_invoice_ocr 16, test_invoice_correction 7, test_invoice_d04 4).

```bash
/home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python -m pytest \
  kitchen-qc/tests/test_api_layar_backend.py::test_11_invoice_stub \
  kitchen-qc/tests/test_prototype_contracts.py -q -p no:xdist --override-ini="addopts=" --no-header
```
Hasil: **17 passed** (regresi `test_11_invoice_stub` PASS; `test_prototype_contracts` PASS).

```bash
python3 scripts/validate_invoice_golden.py --dir kitchen-qc/tests/fixtures/invoice_golden
```
Hasil: `OK: ... valid` (exit 0). Validator menolak fixture inkonsisten (`test_invoice_golden_verifier_rejects_inconsistent` PASS).

Chrome-devtools FE (evaluasi browser):
```bash
google-chrome --headless --remote-debugging-port=9227 --user-data-dir=/tmp/at06-chrome
python3 -m http.server 8033 --directory docs/inspiration
```
Screenshot: layar Dapur menampilkan D04 `basis: ocr`, `Perlu dicek`, `selisih: Rp 5.000 mismatch`, total `Rp 35.000` (AC-15). Escape: `<script>` di-escape menjadi teks (bukan dieksekusi) — output `escaped: &lt;script&gt;...`.
Test: `kitchen-qc/tests/test_invoice_d04_browser.py` (skip bila chrome-devtools tak tersedia; di worktree ini tersedia dan navigasi ke prototipe berhasil).

`verify_docs.py --fast` — PASS (setelah perbaikan work log `2026-11-30-at-06-rencana.md`).

## 4. Keputusan

- Toleransi `mismatch_baris`: dokudata **abs 1 / rel 0.001** (diputuskan 2026-11-30).
- Ambang `OCR_REVIEW_CONFIDENCE = 0.85` sementara; `VISION_TIMEOUT_S = 30` usulan.
- Revisi: **tabel `invoice_revisions` terpisah** (append-only); OCR asli tetap utuh; `basis` tidak berubah.
- Akses koreksi: **X-Role `dapur,owner,admin`** (`INVOICE_ROLES`); tanpa hak → 404 (bukan 403).
- Provider vision: OpenAI-compatible via registry; model final evaluasi `gemini-2.5-flash` via `kind=google` (free tier); OpenRouter gratis sebagai alternil registry via `OPENROUTER_KEY` (dari `~/.bashrc`). `.env` tidak pernah ada (P2).
- Golden set: **sintetis dulu** (Pillow), **foto nyata menyusul** (izin + redaksi D06-GOLDEN-REAL).
- F20/F26: satu endpoint `POST /v1/invoices` bersama F04 (F20 supplier input, F26 dapur melihat, F04 kontrak OCR).
- Compat lama: byte fiktif `test_11_invoice_stub` tanpa vision terdaftar tetap 201 estimasi (AC-13 415 hanya bila vision terdaftar); replay `idempotency_keys` dikembalikan sebelum validasi isi (AC-12).
- D04 tanpa flag lab baru (jalur utama; kontrak lazy `import("./d04-nota.js")` dicatat sebagai `nota_d04` di `FEATURE-FLAGS.md`).

## 5. Open question

- `D06-GOLDEN-REAL` — kapan foto nyata + izin + redaksi siap? Dampak: golden sintetis sudah uji pipeline; status tidak naik tanpa foto nyata + model nyata.
- `D06-ROLES` — peran X-Role final sudah `dapur,owner,admin` (diputuskan 2026-11-30).
- `D06-F20F26` — arti F20/F26 terkonfirmasi (satu endpoint; lihat §4).

## 6. Yang dilewati (wajib bila ada)

- Foto nyata + izin + redaksi untuk golden set — **diperbarui 2026-11-30:** 4 foto nyata Unsplash didaftarkan (`fixtures/invoice_golden/REAL_LICENSE.md`; atribusi fotografer dicantumkan di berkas itu) + digambar ulang lokal (`real_1.jpg`–`real_4.jpg` sebagai cermin visual yang dibuat lokal, bukan biner Unsplash); izin/redaksi pemilik toko tetap D06-GOLDEN-REAL; golden sintetis sudah menguji pipeline.
- FE penuh D04 di `frontend/` (Vite+React per-peran) — prototipe `docs/inspiration/` mengikat kontrak tampilan; FE penuh di luar tiket ini (verifikasi chrome-devtools di §3 sudah PASS).
- Balapan dua request dengan key sama dan koreksi bersamaan dua petugas (dependen unique constraint/penguncian revisi) — di luar lingkup AT-06.
- Input manual dari nol ketika vision gagal (AC-10 tidak membuat record).
- `GET /v1/invoices/{id}` dan `GET /v1/invoices/{id}.csv` (FR-4) — tiket terpisah.

## 7. Next step

- [ ] Golden foto nyata + izin/redaksi (D06-GOLDEN-REAL); pasang model nyata via registry (`kind=google` `gemini-2.5-flash` atau OpenRouter gratis) untuk evaluasi akurasi.
- [ ] FE D04 penuh di `frontend/` per-peran (dapur/supplier) mengikat kontrak `PUT /v1/invoices/{id}/koreksi` — FE luar tiket ini.
- [ ] `POST /v1/invoices/{id}/pay` (F21): apakah `/pay` menolak `status_total:"belum_dikonfirmasi"` — tiket terpisah.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Aturan angka dan selisih | `test_invoice_golden.py::test_invoice_parse_idr_amounts`, `test_invoice_selisih_null_when_unreadable`, `test_invoice_total_mismatch_flagged` | Angka nota salah baca atau selisih tampil "0" padahal tidak diketahui → kebocoran belanja tak terdeteksi |
| OCR pipeline | `test_invoice_ocr.py::test_invoice_ocr_rows_match_fixture`, `test_invoice_ocr_sum_matches_total_rp`, `test_invoice_golden.py::test_invoice_eval_counts_silent_errors` | Baris salah masuk tanpa label review → rekap pembayaran dan stok salah |
| Validasi dan kejujuran label | `test_invoice_ocr.py::test_invoice_not_a_note_422`, `test_invoice_estimasi_when_model_missing`, `test_invoice_low_confidence_needs_review`, `test_invoice_blur_skips_model_perlu_dicek` | Foto bukan nota dianggap nota, atau estimasi dianggap hasil OCR |
| Keandalan dan keamanan | `test_invoice_ocr.py::test_invoice_vision_failure_no_record_retry_ok`, `test_invoice_injection_ignored`, `test_invoice_correction.py::test_invoice_d04_escapes_row_text`, `test_invoice_db_down_503_no_model_call` | Teks nota memanipulasi angka atau tampilan; record tebakan tersimpan; biaya model terbuang |
| Idempotensi | `test_invoice_ocr.py::test_invoice_idempotent_replay`, `test_invoice_same_key_different_payload_409` | Invoice dobel, atau overwrite diam-diam |
| Koreksi dan konfirmasi | `test_invoice_correction.py::test_invoice_correction_creates_revision_keeps_basis`, `test_invoice_correction_selisih_server_side`, `test_invoice_confirm_requires_reviewed_rows` | Jejak audit hilang, atau total dikonfirmasi sebelum baris ragu ditinjau |
