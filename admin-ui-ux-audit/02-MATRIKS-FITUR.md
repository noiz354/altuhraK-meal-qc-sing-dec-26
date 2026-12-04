# 02 — Matriks Fitur (diuji satu per satu)

Metode: setiap aksi di UI diklik lewat Chrome DevTools MCP (`click`/`fill` → `take_snapshot`),
lalu hasilnya dicocokkan dengan respons backend nyata (`curl` ke `127.0.0.1:8010`) agar bisa
dibedakan **UI rusak** vs **backend rusak**. Data uji: lihat `README.md`.

Status: **JALAN** = aksi berhasil dan hasilnya terbaca · **JALAN·UI** = data benar tetapi
tampil sebagai JSON mentah/kolom kosong · **RUSAK** = gagal, sebab diketahui ·
**TERBATAS** = gagal karena konfigurasi/data belum ada (bukan bug UI) ·
**GAP** = fitur tidak ada di kode.

## Ringkasan

| # | Fitur | Status |
|---|---|---|
| 1 | Notifikasi push | JALAN (belum uji kirim) |
| 2 | A01 Sidak — pilih sekolah | JALAN |
| 3 | A01 Sidak — strata + checklist | JALAN |
| 4 | A01 Sidak — catat sidak | **JALAN** |
| 5 | A02 — pilih batch | JALAN |
| 6 | A02 — verifikasi rantai | JALAN·UI |
| 7 | Eval F10 | JALAN·UI (2 baris, 1 kosong) |
| 8 | Providers — daftar | JALAN |
| 9 | Providers — simpan | JALAN |
| 10 | Providers — jadikan default | JALAN |
| 11 | Providers — cache (duplikat) | JALAN (duplikat) |
| 12 | Jobs — enqueue | JALAN |
| 13 | Jobs — daftar | JALAN |
| 14 | Jobs — detail | JALAN·UI |
| 15 | Jobs — SSE | JALAN (HTTP) |
| 16 | Outbox — daftar | JALAN |
| 17 | Platform — metrics | JALAN·UI |
| 18 | Platform — bersihkan cache | JALAN (tanpa konfirmasi) |
| 19 | Platform — klasifikasi router | JALAN·UI |
| 20 | Triase batch | **RUSAK (500)** |
| 21 | Panel O01 | JALAN·UI |
| 22 | Prediksi waste | **RUSAK (404)** |
| 23 | SPPG — daftar | JALAN |
| 24 | SPPG — tambah | JALAN |
| 25 | Lokasi — daftar | **RUSAK (422)** |
| 26 | Lokasi — simpan | **RUSAK (422)** |
| 27 | RAG — tanya | TERBATAS (503) |
| 28 | RAG — ingest | TERBATAS (503) |
| 29 | Galeri segmen | JALAN (tanpa data) |
| 30 | F12/F13/F15/F20/F21/F33/F34 | **GAP** |

Skor: **20 JALAN** (7 di antaranya UI belum terbaca), **4 RUSAK**, **2 TERBATAS**, **1 GAP**.

---

## Detail per fitur

### 1 · Notifikasi push — JALAN (belum uji kirim)

- Snapshot: `region "Notifikasi"` → teks "Aktifkan notifikasi push untuk eskalasi insiden?"
  + tombol `Aktifkan` / `Nanti`.
- `Aktifkan` gagal kontras **1,8:1** (Lighthouse). Tidak ada `role="alert"` untuk hasil.
- Kirim notifikasi tidak diuji (butuh service worker + izin browser).

### 2–4 · A01 Sidak — JALAN

| Aksi | Hasil eksak |
|---|---|
| Pilih sekolah (`datalist` `#adm-school-list`) | opsi dari `/v1/schools`; dengan data uji opsi `SCH-5B13AE` muncul |
| Strata `select` | `dasar` / `menengah` (default) / `atas` |
| Checklist + penghitung | menampilkan `n/8 item — <isi>` |
| Klik **Catat sidak** | `POST /v1/inspection` → **201** `{"id":"890feed7aac24b8bb99b992d8ed2f27d","alasan":"SCH-92AD5C","checklist":["cuci tangan","suhu"]}` |

Catatan: respons memakai kunci `alasan` untuk menampung `school_id` — penamaan menyesatkan,
tetapi UI hanya membaca `inspection_id || id` sehingga tidak terlihat.
Draft (`mealqc.admin.draft`) tersimpan/terpulihkan; `guardedSubmit` mencegah dobel kirim. **Baik.**

### 5–6 · A02 Jejak audit — JALAN·UI

- `GET /v1/batches/{id}/audit` → **200** `{"chain_ok":true,"rows":[{"seq":28084,"event":"batch_created","prev_hash":"5a340c…","row_hash":"bc280ea980f5…","created_at":"2026-12-02T15:08:34+07:00"}]}`
- UI menampilkan `Chain: ✓ utuh · 1 baris` + tabel 5 kolom.
- **Kolom "Record" kosong** (API tidak punya `record_id`), **`prev_hash` tidak ditampilkan**.
- Header "Seq" muncul **dua kali** (tabel `SafeHtmlRenderer` + `AdminTable`).
- Tidak ada tombol "verifikasi ulang", tidak ada ekspor bukti.

### 7 · Eval F10 — JALAN·UI (bug tampilan)

- `POST /v1/platform/eval/ragas` → **200** `{"recall_at5":1.0,"mrr":0.5,"faithfulness":1.0,"cases":1,"release_gate":"BLOCKED"}`
- UI merender **dua baris**:
  1. `recall@5 0.50 · MRR 0.25 · faithfulness 0.50 · gate BLOCKED` (angka run sebelumnya)
  2. `recall@5 — · MRR — · faithfulness — · gate —` (state basi, selalu "—")
- Penyebab: `setEvalNote(...)` membaca `evalResult` **sebelum** state terisi (`App.tsx:198`).
- `release_gate: "BLOCKED"` tidak diberi warna/ikon — padahal ini gerbang rilis.

### 8–10 · Providers — JALAN

| Aksi | Hasil |
|---|---|
| Muat daftar | `GET /v1/providers` → 200, `items` + `capabilities` 7 modalitas |
| Simpan provider | `POST /v1/providers` → **201** `{"id":"ccde5d32…","name":"prov-uji","kind":"openai_compatible",…}` |
| Jadikan default | `PUT /v1/providers/{id}/default` → **200**, `is_default: true` |
| Ambil model | `POST /v1/providers/{id}/models` → **502** `{"detail":"models_gagal","reason":"ConnectError"}` (base_url uji invalid — perilaku benar) |
| Uji provider | `POST /v1/providers/{id}/test` → **502** `{"detail":"test_gagal","reason":"RouterError"}` |

Catatan: tombol **"Pakai untuk NL"** tampil `disabled` untuk `chat` dan `router` sampai
provider dipilih — tetapi tidak ada teks yang menjelaskan kenapa.

### 11 · Cache (duplikat) — JALAN, dua tempat

`POST /v1/platform/cache/invalidate` → **200** `{"removed":0}`.
Tombol muncul di `Providers.tsx:133` **dan** `App.tsx:295`. Tanpa konfirmasi.

### 12–15 · Jobs — JALAN (UI mentah)

| Aksi | Hasil |
|---|---|
| Enqueue | `POST /v1/jobs` (header `Idempotency-Key`) → **202** `{"job_id":"2b89ba17…","status":"pending","kind":"vision"}` |
| Muat daftar | `GET /v1/jobs` → 200 `{"items":[],"next":null}` → tabel kosong tanpa empty state |
| Detail | `GET /v1/jobs/{id}` → 200 `{"status":"pending","attempts":0,"result":null,…}` → ditampilkan sebagai **string JSON di `status`** (dipotong 200 char) |
| SSE | `GET /v1/jobs/{id}/events` → **200** `event: status` / `data: {"status":"pending"…}` (diverifikasi via curl; di browser butuh tiket `POST /v1/sse/tickets`) |

Field "Job ID" harus **diketik manual** (tidak ada tombol "pilih dari daftar") — padahal
tabel di bawahnya sudah memuat daftar job yang bisa diklik.

### 16 · Outbox — JALAN

`GET /v1/outbox` → 200 `{"items":[]}`; tabel kosong tanpa empty state.

### 17–19 · Platform — JALAN·UI

| Aksi | Hasil |
|---|---|
| Muat metrics | `GET /v1/platform/metrics` → 200 `{"cache_counts":{},"cache_hit_ratio":0.0,"inference_calls":0,"project":"meal-qc"}` → **JSON mentah** |
| Bersihkan cache | 200 `{"removed":0}` |
| Klasifikasi router | `POST /v1/platform/router/classify` → 200 `{"kind":"complex","model":"unconfigured","registered":false}` → **JSON mentah** |

`model: "unconfigured"` adalah sinyal penting (tidak ada model terdaftar) yang hilang di JSON.

### 20 · Triase batch — **RUSAK (HTTP 500)**

```
GET /v1/triage/9d3421cce4bd494eb0ae55b0b80411ba → 500 Internal Server Error
```

Akar masalah (diverifikasi terhadap skema DB): handler `api.py:1116` menjalankan
`SELECT verdict, confidence, evidence FROM qc_records WHERE batch_id=%s`, sedangkan
`information_schema.columns` untuk `qc_records` = `id, created_at, verdict, confidence,
evidence, model, prompt_version, gate` — **tidak ada kolom `batch_id`**.
UI menampilkan `Gagal: HTTP 500` di dekat tombol (pola benar, pesan tidak informatif).

### 21 · Panel O01 — JALAN·UI

`GET /v1/panels/o01?batch_id=…` → **307** → `GET /v1/batches/{id}/waste-panel` → **200**:

```json
{"batch_id":"9d3421…","cards":[
 {"kuadran":"Q1","sisa_pct":null,"status":"belum_dicatat","label":"belum dicatat",
  "bukti":[],"confidence":null,"alasan_confidence_null":"input_manual",
  "needs_review":false,"verifikasi":"belum_diverifikasi"}, …Q2,Q3,Q4]}
```

Empat kartu Q1–Q4 dengan `sisa_pct`/`label`/`confidence` tersedia — **dirender sebagai
satu string JSON** (dipotong 600 karakter, jadi Q3/Q4 bahkan tidak terlihat).

### 22 · Prediksi waste — **RUSAK (HTTP 404)**

`POST /v1/predictors/waste` → **404** `{"detail":"not_found"}`.
Sebab: `api.py:4844` — `if not config.F22_WASTE_PREDICTOR_ENABLED … raise 404`.
Selain itu input `History (JSON array)` di-`JSON.parse` **tanpa `try/catch`**
(`App.tsx:141`): mengetik `{bukan json` memicu
`Uncaught (in promise) SyntaxError: Expected property name or '}' in JSON at position 1`
— **tidak ada pesan apa pun di UI**, kegagalan hanya terlihat di konsol.

### 23–24 · SPPG — JALAN

| Aksi | Hasil |
|---|---|
| Muat | `GET /v1/sppg` → 200; UI menampilkan `SPPG Audit UI · 500/hari` (teks `.hint`, tanpa tabel) |
| Tambah | `POST /v1/sppg` → 201 `{"id":"SPPG-795221","nama":"SPPG Audit UI",…,"status":"terdaftar"}` |

Form tidak punya validasi klien; `kapasitas_per_hari` bisa 0 atau negatif
(`input type=number` tanpa `min`).

### 25–26 · Lokasi — **RUSAK (HTTP 422)**

```
GET  /v1/locations/sekolah → 422 {"detail":"kind_tidak_dikenal"}
PUT  /v1/locations/sekolah/SCH-… → 422
GET  /v1/locations/school  → 200 {"items":[]}      ← backend benar
PUT  /v1/locations/school/SCH-5B13AE → 200 {"kind":"school","id":"SCH-5B13AE","lat":-6.2,"lon":106.8}
```

**Bug murni frontend**: `App.tsx:329` menawarkan `sekolah|sppg|supplier`, backend hanya
menerima `sppg|school` (`api.py:2869, 2876`). Opsi `supplier` tidak pernah valid.
Akibatnya fitur lokasi **100% tidak bisa dipakai** dari UI, padahal backend sehat.

### 27–28 · RAG & ingest — TERBATAS (503)

| Aksi | Hasil |
|---|---|
| Tanya RAG | `POST /v1/rag/ask` → **503** `{"detail":"corpus_unavailable","basis":"korpus_belum_tersedia","message":"Korpus SOP/halal belum tersedia (D3).","gate":"needs_review"}` |
| Ingest dokumen | `POST /v1/copilot/ingest` → **503** `{"detail":"provider_unavailable","basis":"embed_kosong"}` |

Ini **sesuai desain** (D3 open question: korpus belum ada; P1: belum ada provider `embed`).
Yang menjadi temuan UI: pesan 503 ditampilkan sebagai
`Gagal: corpus_unavailable` / `Gagal ingest: provider_unavailable` — kode mesin, bukan kalimat
yang bisa ditindaklanjuti operator ("unggah korpus dulu" / "daftarkan provider embed").

### 29 · Galeri segmen VLM — JALAN (tanpa data)

Kontrak benar dan terverifikasi:

```
GET /v1/qc/videos/xyz            → 404 {"detail":"video_not_found"}
GET /v1/qc/videos/xyz/digest     → 404 {"detail":"video_not_found"}
POST /v1/qc/videos/xyz/segments  → 404 {"detail":"video_not_found"}
```

Endpoint `…/segments`, `…/analyze`, `…/segmen/{n}/snapshot` ada di `openapi.json`.
Modul dimuat lazy (`lazy(() => import("@shared/cctv/SegmentGallery"))`) — **baik**, jangan diubah.

### 30 · Fitur yang ditugaskan ke admin tetapi tidak ada di kode — GAP

`docs/PROMPT-UI-UX-45-FITUR.md` menugaskan ke `frontend/admin/src/`:
F12 Pendaftaran SPPG (multi-step), F13 Pendaftaran sekolah (wizard), F15 Jadwal mingguan
(kalender/gantt), F20 Nota supplier (ledger), F21 Rekap pembayaran, F33 Pencairan supplier,
F34 Kuota Free/Pro/Max. **Tidak satu pun ada di `App.tsx`** — yang ada hanya form satu baris
untuk SPPG. Tidak diuji karena tidak ada UI-nya; dicatat sebagai gap traceability
(`docs/05-TRACEABILITY.md`), bukan bug UI.
