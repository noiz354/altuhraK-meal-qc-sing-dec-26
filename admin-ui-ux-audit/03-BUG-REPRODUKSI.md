# 03 — Bug & Reproduksi

Setiap bug punya langkah reproduksi yang bisa diulang, hasil eksak, dan `file:line`.
Kolom **Pemilik** menentukan apakah perbaikan masuk worktree frontend (boleh) atau backend
(tidak diubah — hanya dilaporkan).

Basis kode: `frontend/admin/src/App.tsx` (356 baris) dan `frontend/admin/src/Providers.tsx`.
Backend: `kitchen-qc/app/api.py`, `kitchen-qc/app/store.py`.

## Ringkasan

| ID | Bug | Pemilik | Severity |
|---|---|---|---|
| B01 | Lokasi selalu 422 — enum `sekolah` vs `school` | **frontend** | P0 |
| B02 | Eval menampilkan 2 baris, baris kedua semua "—" | **frontend** | P1 |
| B03 | `JSON.parse` tanpa guard → crash senyap | **frontend** | P1 |
| B04 | Kolom "Record" kosong, `prev_hash` hilang | **frontend** | P1 |
| B05 | Umpan balik 810 px dari aksi, warna `muted` | **frontend** | P0 |
| B06 | "Bersihkan cache" duplikat 2 tempat | **frontend** | P2 |
| B07 | Tabel "Seq" kosong ganda via `SafeHtmlRenderer` | **frontend** | P2 |
| B08 | Modul ganda `api.js`/`api.ts`, `Providers.jsx`/`tsx` | **frontend** | P2 |
| B09 | 24 input tanpa `id`/`name` | **frontend** | P1 |
| B10 | Triase HTTP 500 — kolom `batch_id` tidak ada | backend | P0 |
| B11 | Prediksi waste HTTP 404 — flag mati | backend | P2 |
| B12 | Kontras 1,8:1 tombol "Aktifkan" | shared UI | P1 |
| B13 | Strata UI `dasar/atas` ≠ skema `rendah/tinggi` → sidak gagal | **frontend** | P0 |
| B14 | Pilihan sekolah menampilkan ID batch, bukan nama | **frontend** | P2 |
| B15 | Input "Video ID" tanpa `id` | shared UI | P3 |

Semua bug **frontend** sudah diperbaiki di worktree `feat/admin-ui-modern`; bukti
sebelum/sesudah di `04-REDESIGN-MODERN.md`. Bug **backend** sengaja tidak diubah.

---

## B01 · Lokasi selalu 422 — enum `sekolah` vs `school`

**Pemilik:** frontend · **P0**

Reproduksi:

1. Buka `http://127.0.0.1:5178/`, scroll ke seksi **Lokasi**.
2. `Kind` = `sekolah` (default), klik **Muat lokasi**.
3. Amati: tidak ada perubahan di dekat tombol. Gulir ±810 px ke bawah → `Gagal: kind_tidak_dikenal`.

Hasil backend:

```
GET /v1/locations/sekolah  → 422 {"detail":"kind_tidak_dikenal"}
GET /v1/locations/school   → 200 {"items":[]}
```

Sebab: `App.tsx:329` menawarkan `<option>sekolah</option><option>sppg</option><option>supplier</option>`,
backend hanya menerima `("sppg", "school")` (`api.py:2869`, `api.py:2876`).
Opsi `supplier` tidak pernah valid untuk endpoint ini.

Perbaikan (frontend): pakai nilai kanonik `school` dan buang `supplier`, atau petakan
label→nilai di satu tempat. **Terverifikasi sesudah rombak:** `PUT /v1/locations/school/SCH-…`
→ 200.

---

## B02 · Eval menampilkan dua baris, baris kedua semua "—"

**Pemilik:** frontend · **P1**

Reproduksi: klik **Jalankan eval** → snapshot berisi **dua** node teks:

```
uid=152_0..7 "recall@5 0.50 · MRR 0.25 · faithfulness 0.50 · gate BLOCKED"
uid=152_8    "recall@5 — · MRR — · faithfulness — · gate —"
```

Sebab: `App.tsx:197-198` memanggil `setEvalResult(...)` lalu `setEvalNote(...)` yang membaca
`evalResult` dari closure **run sebelumnya** (masih `null`/basi). `evalResult` dan `evalNote`
menampilkan data yang sama, jadi salah satunya pasti salah.

Perbaikan (frontend): satu sumber data — render langsung dari `evalResult`, hapus `evalNote`.

---

## B03 · `JSON.parse` tanpa guard → crash senyap

**Pemilik:** frontend · **P1**

Reproduksi:

1. Seksi **Prediksi waste (eksperimen)** → isi `History (JSON array)` dengan `{bukan json`.
2. Klik **Prediksi**.
3. UI **tidak berubah sama sekali**. Konsol: `Uncaught (in promise) SyntaxError: Expected
   property name or '}' in JSON at position 1 (line 1 column 2)`.

Sebab: `App.tsx:141` → `const history = predHist ? JSON.parse(predHist) : [];` tanpa `try/catch`.

Perbaikan (frontend): bungkus parse, tampilkan pesan validasi di dekat field.

---

## B04 · Kolom "Record" kosong, `prev_hash` tidak pernah tampil

**Pemilik:** frontend · **P1**

Reproduksi: pilih batch di A02 → **Verifikasi rantai** → tabel muncul.
Snapshot: `28084 | (kosong) | batch_created | bc280ea980f5… | 2026-12-02T15:08:34+07:00`.

API mengembalikan `rows[].{seq,event,prev_hash,row_hash,created_at}` — tidak ada `record_id`.
`App.tsx:253` merender `r.record_id` sehingga selalu kosong, sementara `prev_hash`
(dasar pembuktian rantai) tidak dirender di kolom mana pun.

Perbaikan (frontend): ganti kolom "Record" → "Prev hash" (8 karakter + tooltip penuh),
dan tampilkan `row_hash` utuh di kolom sendiri.

---

## B05 · Umpan balik aksi 810 px di bawah tombol, berwarna `muted`

**Pemilik:** frontend · **P0**

Reproduksi: mobile 412×915 → seksi **Lokasi** → **Muat lokasi** → ukur:

```json
{"locButtonTop":3767,"statusTop":4577,"distancePx":810,"distanceScreens":0.9,
 "statusColor":"oklch(0.63 0.038 172)"}
```

Sebab: `App.tsx:349` → `{status && <p className="hint" role="status">{status}</p>}` adalah
**satu-satunya** tempat status dirender, dan posisinya di akhir `<main>` setelah 12 seksi.
`className="hint"` membuat error berwarna sama dengan teks bantuan.

Perbaikan (frontend): status per-aksi (inline di kartu yang bersangkutan) + `role="alert"`
untuk kegagalan + warna `--status-alert`; status global hanya untuk hal lintas-halaman.

---

## B06 · "Bersihkan cache" duplikat di dua seksi

**Pemilik:** frontend · **P2**

Reproduksi: snapshot memuat dua tombol dengan label sama —
`App.tsx:295` (seksi "Platform") dan `Providers.tsx:133` (sub-seksi "Cache").
Keduanya memanggil `invalidateCache()`; tidak ada konfirmasi pada keduanya.

Perbaikan (frontend): satu tempat (kartu Platform), tambah konfirmasi.

---

## B07 · Tabel "Seq" kosong ganda via `SafeHtmlRenderer`

**Pemilik:** frontend · **P2**

Reproduksi: A02 → **Verifikasi rantai** → snapshot memuat `"Seq"` **dua kali**
(`uid=157_5`, `uid=157_6`).

Sebab: `App.tsx:248` merender
`<SafeHtmlRenderer html={`<table><thead><tr><th>Seq</th></tr></thead></table>`} />`
tepat di atas `<AdminTable>`. Tabel pertama tidak punya `<tbody>` dan tidak membawa data.

Perbaikan (frontend): hapus baris itu — menghilangkan satu jalur `dangerouslySetInnerHTML`
tanpa kehilangan informasi.

---

## B08 · Modul ganda: `api.js`/`api.ts` dan `Providers.jsx`/`Providers.tsx`

**Pemilik:** frontend · **P2**

- `App.tsx:2` mengimpor `./api.js` (45 baris, tanpa tipe, tanpa Zod).
- `Providers.tsx:5` mengimpor `./api.ts` (57 baris, bertipe, respons dijaga Zod).
- `Providers.jsx` (164 baris) **tidak diimpor siapa pun** — kode mati.

Dampak: setiap perbaikan API harus dikerjakan dua kali; bug Zod hanya tertutup di satu jalur.

Perbaikan (frontend): pertahankan `api.ts`, hapus `api.js` dan `Providers.jsx`,
ubah impor `App.tsx` → `./api`.

---

## B09 · 24 dari 28 input tanpa `id`/`name`

**Pemilik:** frontend · **P1**

Reproduksi: buka halaman → konsol Chrome:
`[issue] A form field element should have an id or name attribute (count: 24)`.
`evaluate_script` → `inputsWithoutIdOrName: 24` dari `inputCount: 28`.

Contoh: `App.tsx:273` (`Kind` job), `:276` (`Job ID`), `:297` (pertanyaan router),
`:311` (history JSON), `:320-322` (nama/alamat/kapasitas SPPG), `:333-335` (ref/lat/lon),
`:341,343,344` (RAG). Semua memakai `<label className="field"><span>…</span><input/></label>`
tanpa `htmlFor`/`id`.

Perbaikan (frontend): pakai `Field`/`TextField` dari `@shared/ui` yang sudah mendukung
`htmlFor` + `hint` + `error`.

---

## B10 · Triase HTTP 500 — kolom `batch_id` tidak ada di `qc_records`

**Pemilik:** backend (tidak diubah) · **P0**

Reproduksi:

```bash
curl -s -H "X-Api-Key: dev-admin-token" \
  http://127.0.0.1:8010/v1/triage/9d3421cce4bd494eb0ae55b0b80411ba
# → 500 Internal Server Error
```

Akar: `api.py:1116` → `SELECT verdict, confidence, evidence FROM qc_records WHERE batch_id=%s`.
Skema nyata (`information_schema.columns`, `qc_records`):
`id, created_at, verdict, confidence, evidence, model, prompt_version, gate` — **tanpa `batch_id`**.

Perbaikan yang disarankan (backend, di luar worktree ini): tambah kolom `batch_id` +
migrasi, atau join lewat `id`/`detection_sessions`. UI hanya perlu pesan yang jujur
sampai bug ini ditutup.

---

## B11 · Prediksi waste HTTP 404 — fitur dimatikan flag

**Pemilik:** backend (tidak diubah) · **P2**

```bash
curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" \
  -d '{"history":[{"q4":30}]}' http://127.0.0.1:8010/v1/predictors/waste
# → 404 {"detail":"not_found"}
```

Sebab: `api.py:4844` — `if not config.F22_WASTE_PREDICTOR_ENABLED …: raise 404`.
UI menampilkan `Gagal: not_found` tanpa menjelaskan bahwa fitur sedang dimatikan konfigurasi.
Perbaikan UI (boleh): tampilkan status "fitur dinonaktifkan (F22)" untuk 404 pada endpoint ini,
bukan pesan gagal generik.

---

## B12 · Kontras 1,8:1 pada tombol "Aktifkan"

**Pemilik:** shared UI (`frontend/shared/packages/ui/NotificationPanel.tsx:147`) · **P1**

Lighthouse `color-contrast` (skor 0):

```
foreground #ffffff, background #3fd99c, 13px/400 → contrast 1.8 (butuh 4.5)
```

Sebab: `background: var(--primary)` (hijau terang) dengan teks putih hardcode; token
`--on-primary` dipetakan di `design-tokens.css:18` tetapi **tidak pernah didefinisikan**.
Perbaikan: definisikan `--on-primary: var(--text-inverse)` (gelap) — 1 baris token,
tanpa mengubah komponen.

---

## B13 · Strata UI `dasar/atas` tidak cocok dengan skema `rendah/tinggi` → sidak gagal total

**Pemilik:** frontend · **P0** · ditemukan saat rombak

Reproduksi (kode sebelum rombak):

1. Seksi **A01 — Sidak**, pilih sekolah mana pun.
2. Pilih `Strata = dasar` (opsi pertama), isi checklist, klik **Catat sidak**.
3. UI tidak berubah; gulir ke bawah → `Invalid option: expected one of "rendah"|"menengah"|"tinggi"`.

Sebab: `App.tsx:222` menawarkan `<option>dasar</option><option>menengah</option><option>atas</option>`,
sementara `InspectFormSchema` memakai `StrataSchema = z.enum(["rendah","menengah","tinggi"])`
(`frontend/shared/packages/forms.ts:10`). Hanya `menengah` (default) yang lolos; `dasar` dan
`atas` selalu ditolak Zod **sebelum** request dikirim. Backend sendiri tidak memvalidasi strata
(`api.py:353` hanya `strata: str`), jadi bug ini murni ketidakcocokan dua daftar di frontend.

Perbaikan (frontend): opsi dirender dari `StrataSchema.options`, sehingga daftar hanya ada
satu sumber. **Terverifikasi sesudah rombak:** pilih `rendah` → `Sidak tercatat dan masuk
rantai audit.` (snapshot `uid=167_5`).

---

## B14 · Pilihan sekolah menampilkan ID batch, bukan nama sekolah

**Pemilik:** frontend · **P2**

Reproduksi (sebelum rombak): seksi A01, fokus input **Sekolah** → datalist berisi
`SCH-5B13AE`, bukan `SD Audit UI`.

Sebab: `App.tsx:34-35` membangun opsi dari `batches` (`school_id` sebagai `nama`), dan
`GET /v1/schools` (yang punya `nama`) hanya dipakai untuk 50 opsi pertama — tanpa pencarian
server. Jadi untuk sekolah yang tidak ada di 50 teratas, admin hanya melihat ID.

Perbaikan (frontend): opsi batch tetap ada sebagai jaring pengaman, ditambah pencarian server
`listSchools(q)` dengan `debounce(300)`; label memakai `nama`. **Terverifikasi:** datalist
menampilkan `SD Audit UI`.

---

## B15 · Input "Video ID" di galeri tanpa `id` (konsol: 1 isu)

**Pemilik:** shared UI (`frontend/shared/packages/cctv/SegmentGallery.tsx:84`) · **P3**

Reproduksi: buka `#/galeri` → konsol Chrome:
`[issue] A form field element should have an id or name attribute (count: 1)`;
`document.querySelectorAll('input')` → `<input placeholder="isi dari tab video dapur" value="">`
tanpa `id`/`name`.

Perbaikan: `htmlFor="seg-video-id"` + `id="seg-video-id"` (1 baris). **Terverifikasi:**
konsol `#/galeri` bersih (0 isu), `inputs` tanpa id = 0.
