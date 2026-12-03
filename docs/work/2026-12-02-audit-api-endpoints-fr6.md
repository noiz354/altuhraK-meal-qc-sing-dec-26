# 2026-12-02 — FR-6: tutup sisa deviasi kontrak ID (lanjutan audit endpoint)

Lanjutan `docs/work/2026-12-02-audit-api-endpoints-followup.md` (FR-1…FR-5). Sumber: sisa temuan audit §3 yang belum patuh, diukur ulang dengan curl ke `:8017`. pytest tetap tidak dijalankan (dilarang user).

## 1. Tujuan

Menutup 7 endpoint yang masih menerima/mengembalikan `200`/`410` untuk ID valid-tapi-tidak-ada, memakai pola yang sama dengan FR-4 (cek induk sebelum baca/tulis), tanpa endpoint baru dan tanpa mengubah bentuk respons sukses.

## 2. Perubahan

Satu file: `kitchen-qc/app/api.py` (+7 pemeriksaan induk, 0 route baru — `grep -c '^    @app\.'` tetap **162**).

| # | Handler | Baris | Perubahan | Sebelum (curl) | Sesudah (curl) |
|---|---|---|---|---|---|
| FR-6a | `list_siswa_alerts` | `api.py:985` | `_valid_id(siswa_id)` + `store.get_siswa` → 404 `siswa_not_found` (param `siswa_id` sebelumnya **diabaikan** sama sekali) | `GET /v1/siswa/alerts?siswa_id=zz_unknown_id` → **200** `{"alerts":[],"next":null}` | **404** `{"detail":"siswa_not_found"}` |
| FR-6b | `waste_prediction` (jalur `/waste/prediction`) | `api.py:1628` | `store.get_batch` → 404 `batch_not_found` sebelum prediktor dipanggil | **200** `{"prediksi":null,"alasan":"model_belum_terdaftar"}` | **404** `{"detail":"batch_not_found"}` |
| FR-6c | `list_signals` | `api.py:1886` | `store.get_batch` → 404 `batch_not_found` | **200** `{"items":[]}` | **404** `{"detail":"batch_not_found"}` |
| FR-6d | `redeem_device_link` | `api.py:2210` | status 410 → **404**, detail `kode_kedaluwarsa_atau_terpakai` dipertahankan | **410** `{"detail":"kode_kedaluwarsa_atau_terpakai"}` | **404** `{"detail":"kode_kedaluwarsa_atau_terpakai"}` |
| FR-6e | `verify_school_photos` (`POST /v1/onboarding/schools`) | `api.py:2908` | `_valid_id(body.school_id)` + `store.get_school` → 404 `school_not_found` (sebelumnya `school_id` tidak pernah dicek) | **200** `{"verified":true,"missing":[]}` untuk sekolah palsu | **404** `{"detail":"school_not_found"}` |
| FR-6f | `upsert_route` (`PUT /v1/routes/{sppg_id}`) | `api.py:2922` | `store.get_sppg` → 404 `sppg_not_found` sebelum `upsert_route` | **200** `{"sppg_id":"zz_unknown_id",…}` + baris tersimpan | **404** `{"detail":"sppg_not_found"}` + tidak ada baris |
| FR-6g | `list_schedules` (`GET /v1/schedules/{sppg_id}`) | `api.py:3055` | `store.get_sppg` → 404 `sppg_not_found` | **200** `{"items":[]}` | **404** `{"detail":"sppg_not_found"}` |

**Tidak dikerjakan (sengaja): `POST`/`GET /v1/suppliers/{id}/evals`.** Tidak ada tabel master `suppliers` (`grep -n "CREATE TABLE.*supplier" kitchen-qc/app/store.py` → hanya `supplier_evals`); `supplier_id` adalah **label bebas** yang diketik owner di `frontend/owner/src/SupplierDashboard.tsx:12` (`useState("")` → input teks). Menambah 404 untuk supplier tak dikenal akan **mematikan alur eval pertama** (owner mengetik nama pemasok baru lalu menyimpan eval pertama). Jadi tetap **200** `{"items":[],"observasi":{"status":"insufficient_data"}}` — status ini sah menurut kontrak ("data kosong"), bukan deviasi. Lihat OQ-11.

## 3. Bukti — semua curl dengan HTTP persis

Perintah dasar (pace 1,15 dtk; `RATE_LIMIT_PER_MINUTE=60`):

```bash
B=http://127.0.0.1:8017; K="X-Api-Key: dev-admin-token"; J="Content-Type: application/json"
curl -s -H "$K" "$B/v1/schedules/zz_unknown_id" -w '\nhttp=%{http_code}\n'
```

### 3.1 ID valid tapi tidak ada → 404 (sesudah)

| Endpoint | Sebelum | Sesudah |
|---|---|---|
| `GET /v1/schedules/zz_unknown_id` | 200 `{"items":[]}` | **404** `sppg_not_found` |
| `GET /v1/batches/zz_unknown_id/signals` | 200 `{"items":[]}` | **404** `batch_not_found` |
| `GET /v1/batches/zz_unknown_id/waste/prediction` | 200 `{"prediksi":null,…}` | **404** `batch_not_found` |
| `GET /v1/siswa/alerts?siswa_id=zz_unknown_id` | 200 `{"alerts":[],"next":null}` | **404** `siswa_not_found` |
| `GET /v1/devices/link/zz_unknown_id` | **410** `kode_kedaluwarsa_atau_terpakai` | **404** `kode_kedaluwarsa_atau_terpakai` |
| `PUT /v1/routes/zz_unknown_id` | 200 + baris tersimpan | **404** `sppg_not_found` |
| `POST /v1/onboarding/schools {"school_id":"zz_unknown_id","slots":[true,true,true,true]}` | 200 `{"verified":true}` | **404** `school_not_found` |

### 3.2 Bentuk ID salah tetap 422 `invalid_id` (tidak regresi)

| Endpoint | Hasil |
|---|---|
| `GET /v1/schedules/!!bad` | **422** `invalid_id` |
| `GET /v1/batches/!!bad/signals` | **422** `invalid_id` |
| `GET /v1/siswa/alerts?siswa_id=!!bad` | **422** `invalid_id` |
| `GET /v1/devices/link/!!bad` | **422** `invalid_id` |
| `POST /v1/onboarding/schools {"school_id":"!!bad",…}` | **422** `invalid_id` |

### 3.3 Tidak ada baris baru (id segar `zz_fr6_route_1`)

| Perintah | Hasil |
|---|---|
| `GET /v1/routes/zz_fr6_route_1` (sebelum) | **404** `not_found` |
| `PUT /v1/routes/zz_fr6_route_1` | **404** `sppg_not_found` |
| `GET /v1/routes/zz_fr6_route_1` (sesudah) | **404** `not_found` → tidak ada baris dibuat |

Catatan: `GET /v1/routes/zz_unknown_id` **masih 200** karena baris `zz_unknown_id` sudah ditulis oleh verifikasi FR-4/audit **sebelum** perbaikan ini; itu data lama, bukan tulis baru. Karena itu bukti "tanpa baris baru" memakai id segar di atas.

### 3.4 Jalur sukses tetap hidup (induk nyata, fixture dibuat lewat API)

| Perintah | Hasil |
|---|---|
| `POST /v1/sppg` → `SPPG-717331`; `POST /v1/schools` → `SCH-A57266`; `POST /v1/batches` → `8e9f5df2…` | 200/201 |
| `GET /v1/schedules/SPPG-717331` (belum ada jadwal) | **200** `{"items":[]}` |
| `GET /v1/batches/8e9f5df2…/signals` (kosong) | **200** `{"items":[]}` |
| `PUT /v1/routes/SPPG-717331` | **200** `{"sppg_id":"SPPG-717331","supplier":"Pemasok A","sekolah_ids":["SCH-A57266"],…}` |
| `POST /v1/onboarding/schools {"school_id":"SCH-A57266","slots":[true,true,false,true]}` | **200** `{"verified":false,"missing":["kantin"]}` |
| `POST /v1/siswa {"siswa_ref":"ZZ9Q1","school_id":"SCH-8E4D23"}` lalu `GET /v1/siswa/alerts?siswa_id=ZZ9Q1` | **200** `{"alerts":[],"next":null}` |
| `GET /v1/siswa/alerts?siswa_id=ZZ9Q1&school_id=SCH-8E4D23` | **200** `{"alerts":[],"next":null}` |

### 3.5 Smoke 32 endpoint GET

`/v1/health` … `/v1/notifications` → semua `200` (kecuali `/v1/siswa/alerts` tanpa `siswa_id` → `422` field required, perilaku lama). `grep -c "Traceback\|Internal Server Error" /tmp/opencode/backend8017.log` → **0**.

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-9 | `GET /v1/devices/link/{code}`: **410 → 404** dengan detail tetap `kode_kedaluwarsa_atau_terpakai` | Kontrak ID menuntut 404 untuk "valid tapi tidak ada". Informasi "kedaluwarsa/sudah dipakai" tetap terbaca dari `detail`. Aman untuk frontend: `grep -rn "410" frontend/*/src` → **0 hasil**, jadi tidak ada percabangan UI yang bergantung pada status 410 |
| D-10 | `POST`/`GET /v1/suppliers/{id}/evals` **tidak** diberi 404 | Tidak ada entitas master supplier; `supplier_id` label bebas yang diketik owner (`SupplierDashboard.tsx:12`). 404 akan mematikan alur "eval pertama untuk pemasok baru". Status 200 `items:[]` + `insufficient_data` sudah jujur (observasi ≠ vonis, P4) |
| D-11 | Cek induk memakai helper `store` yang sudah ada (`get_batch`, `get_sppg`, `get_school`, `get_siswa`) | Tidak ada query baru, tidak ada abstraksi baru; pola sama dengan FR-4 |
| D-12 | `GET /v1/siswa/alerts` tetap mengembalikan alert **per sekolah/batch** | Tabel `siswa_alerts` tidak punya kolom `siswa_id` (`store.py:291`), jadi `siswa_id` hanya dipakai untuk memvalidasi bahwa siswanya ada. Memfilter per siswa butuh perubahan skema → di luar lingkup (OQ-12) |

## 5. Open question

| ID | Pertanyaan | Dampak bila salah |
|---|---|---|
| OQ-11 | Perlu entitas master `suppliers` (tabel + CRUD) supaya `404 supplier_not_found` bisa ditegakkan? Sekarang supplier hanya label di `supplier_evals` + `routes.suppliers` JSON. | Tanpa master, eval bisa dibuat untuk nama pemasok apa pun (termasuk salah ketik) dan tidak bisa dibedakan dari pemasok yang belum punya eval |
| OQ-12 | `siswa_alerts` tidak punya `siswa_id`; alert per siswa sebenarnya alert per sekolah. Perlu kolom `siswa_id` (migrasi) atau parameter dihapus dari kontrak? | Frontend mengirim `siswa_id` (`medis/src/api.js:25`, `sekolah/src/api.js:89`) dan mengira alert-nya per siswa |
| OQ-13 | `GET /v1/batches/{id}/waste/prediction` (jalur lama, `api.py:1628`) dan `GET /v1/batches/{id}/waste-prediction` (`api.py:4981`) sama-sama ada; yang lama tidak memakai `config.F22_WASTE_PREDICTOR_ENABLED`. Dua jalur untuk satu fitur? | Dua perilaku berbeda untuk hal yang sama; membingungkan klien dan menyulitkan test |
| OQ-14 | `GET /v1/routes/zz_unknown_id` masih 200 karena baris sisa verifikasi FR-4/audit. Perlu pembersihan data dev (id `zz_*`, `!!bad`, `zz_fr6_*`)? | Data palsu di DB dev bisa menutupi bug "row hilang" saat demo |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan user, fixture truncate). Tidak ada test regresi FR-6; yang ada hanya curl.
2. **`POST`/`GET /v1/suppliers/{id}/evals` tidak diperbaiki** — alasan di D-10/OQ-11.
3. **Tidak ada perubahan skema** — `siswa_alerts.siswa_id` (OQ-12) dan tabel `suppliers` (OQ-11) tidak dibuat.
4. **`docs/api/openapi.yaml` belum diperbarui** — 7 handler berubah kode error (200/410 → 404).
5. **Data dev tercemar lagi**: `SPPG-717331`, `SPPG-60B2E6`, `SCH-A57266`, `SCH-8E4D23`, batch `8e9f5df2…`, siswa `ZZ9Q1`, 1 baris `routes` untuk `SPPG-717331`, beberapa baris `audit_logs`. Tidak dihapus (tidak ada endpoint hapus; `audit_logs` = hash-chain).
6. **`GET /v1/routes/zz_unknown_id` tidak bisa dibuat 404** karena baris sisa verifikasi lama sudah ada; bukti "tanpa baris baru" memakai id segar `zz_fr6_route_1`.
7. **`scripts/verify_docs.py` hanya mode `--fast`** (mode penuh = pytest). Hasil: `FAIL: 23 masalah`; **0** menyebut file ini (`grep -c "audit-api-endpoints-fr6"` → `0`). Ke-23 masalah ada di 10 work log sesi lain: `2026-12-01-ticket-f01-f15`, `-f16-f30`, `-frontend-end-to-end`, `2026-12-02-audit-ui-ux-owner`, `-cctv-discover-join`, `-dapur-live-preview`, `-owner-hifi-master`, `-sekolah-ui-modern`, `-stream-nyata-whip`, `-triage-500-rag-hidup`. Angka naik dari 21 (sebelumnya) karena work log `-sekolah-ui-modern` bertambah dari sesi lain, bukan dari tugas ini. Render diagram: `blok: 117, gagal: 15, svg: 163`; diagram FR-6 berhasil, 15 kegagalan tetap milik `2026-12-01-ticket-*.md`; 11 SVG lama yang ikut ditulis ulang sudah dikembalikan (`git checkout --`).

## 7. Next step

1. Jawab OQ-11 (master supplier) dan OQ-12 (`siswa_id` di alert) — keduanya butuh perubahan skema, bukan perbaikan handler.
2. Satukan dua jalur prediksi sisa (OQ-13): pertahankan yang memakai flag `F22_WASTE_PREDICTOR_ENABLED`, hapus/aliaskan yang lama.
3. Jalankan pytest penuh begitu larangan dicabut; fokus test yang memakai path param `!!`/id aneh (kini 422) dan test schedules/signals/alerts yang mungkin mengandalkan 200 kosong.
4. Perbarui `docs/api/openapi.yaml` untuk FR-1…FR-6 sekaligus.

## 8. Dampak per fitur

| Fitur | Endpoint yang berubah | Bukti | Dampak bila rusak |
|---|---|---|---|
| F15 jadwal mingguan (sopir) | `GET /v1/schedules/{sppg_id}` | §3.1, §3.4 | SPPG hantu tampil "tidak ada jadwal" alih-alih 404; sebaliknya 404 keliru mematikan jadwal SPPG nyata |
| Sinyal lapangan (sekolah/sopir) | `GET /v1/batches/{id}/signals` | §3.1, §3.4 | Batch palsu tampil "tanpa sinyal" — menyamarkan salah ketik batch |
| Prediksi sisa (owner/admin) | `GET /v1/batches/{id}/waste/prediction` | §3.1 | Prediksi untuk batch palsu balas `prediksi:null` seolah model belum ada |
| Alert siswa (medis/sekolah) | `GET /v1/siswa/alerts` | §3.1, §3.4 | `siswa_id` palsu sebelumnya diterima diam-diam; kini 404 `siswa_not_found` |
| Pairing perangkat (sekolah) | `GET /v1/devices/link/{code}` | §3.1, D-9 | Kode kedaluwarsa: 410 → 404; UI tidak bercabang pada 410 jadi tidak ada perubahan tampilan |
| Onboarding sekolah | `POST /v1/onboarding/schools` | §3.1, §3.4 | Sekolah palsu sebelumnya "verified:true"; kini 404 |
| Rute pasok (owner) | `PUT /v1/routes/{sppg_id}` | §3.1, §3.3, §3.4 | Rute untuk SPPG palsu tidak lagi tersimpan |
| Evaluasi pemasok (owner) | `POST`/`GET /v1/suppliers/{id}/evals` | D-10 | **Tidak berubah** — eval pertama pemasok baru tetap bisa; risiko salah ketik nama tetap ada (OQ-11) |

## Diagram alur FR-6

```mermaid
flowchart TD
  A["GET/PUT /v1/... {id}"] --> B{"_valid_id lolos?"}
  B -->|tidak| C["422 invalid_id"]
  B -->|ya| D{"induk ada di DB?"}
  D -->|tidak| E["404 spesifik<br/>batch_not_found / sppg_not_found /<br/>school_not_found / siswa_not_found"]
  D -->|ya| F["200/201 respons tidak berubah"]
  G["suppliers/{id}/evals"] --> H{"master supplier ada?"}
  H -->|"tidak ada tabel master"| I["tetap 200 items:[]<br/>insufficient_data (OQ-11)"]
```

---

## Koreksi 2026-12-04 — FR-4d terlalu ketat untuk `POST /v1/inspections/{id}/estimate`

**Gejala (dilaporkan owner):** `POST /v1/inspections/d01-Q4/estimate` dari
`frontend/dapur/src/components/HumanEstimateInput.tsx:32` → **404** `inspection_not_found`.
UI menampilkan `Gagal simpan: HTTP 404`.

**Sebab:** FR-4d menambahkan cek `SELECT 1 FROM inspections WHERE id=%s`. Padahal
`inspection_id` di endpoint ini adalah **kunci draft klien** (`d01-${kuartal}` di
`frontend/dapur/src/App.tsx:694`), bukan entitas yang dibuat lewat
`POST /v1/inspection`. Dapur tidak pernah memanggil endpoint pendaftaran itu, jadi
setiap "Simpan estimasi" pasti 404. Premis audit ("upsert baris untuk id apa pun =
201 palsu") benar secara teknis, tetapi menutup alur klien yang sah.

**Perbaikan:** cek keberadaan `inspections` **dihapus**; estimasi kembali upsert.
Induk yang benar-benar FK adalah `batch_id` — itu yang diperiksa, dan hanya bila dikirim:

```python
if str(batch_id or "").strip() and store.get_batch(conn, str(batch_id)) is None:
    raise HTTPException(status_code=404, detail="batch_not_found")
```

`store.create_inspection()` (dipakai `POST /v1/inspection`) tetap ada — tidak berubah.

**Bukti (curl `:8017`):**

| Perintah | Sebelum | Sesudah |
|---|---|---|
| `POST /v1/inspections/d01-Q4/estimate` body `{"human_band":"sedang","quarter_id":"Q4","batch_id":"","human_note":""}` | **404** `inspection_not_found` | **201** `{"id":"d01-Q4","batch_id":"","quarter":"Q4","human_band":"sedang",…}` |
| `…` dengan `batch_id:"zz_unknown_id"` | 404 (karena id inspeksi) | **404** `batch_not_found` |
| `POST /v1/inspections/!!bad/estimate` | 422 | **422** `invalid_id` (tidak berubah) |
| `…` `human_band:"banyak-sekali"` | 422 | **422** `human_band_invalid` (tidak berubah) |

**Yang tetap berlaku dari FR-4:** `POST /v1/batches/{id}/incidents`, `…/ack`,
`PUT /v1/locations/{kind}/{ref}`, `PUT /v1/schedules/{id}/{tanggal}` — keempatnya
tetap menolak induk yang tidak ada (tidak disentuh koreksi ini).

**Dilewati:** keputusan produk "apakah estimasi tanpa batch boleh disimpan" tidak
diubah (tetap boleh) — `batch_id` kosong berarti kru belum memilih kiriman, dan
`HumanEstimateInput` tidak mewajibkannya; baris `inspections` dengan `batch_id=''`
sudah menjadi bentuk lama yang diterima.
