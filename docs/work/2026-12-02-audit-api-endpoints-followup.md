# 2026-12-02 — Tindak lanjut audit API: FR-1…FR-5 + OQ-1/OQ-2

Sumber kebenaran: `docs/work/2026-12-02-audit-api-endpoints.md` (§3 rantai ID, §4 FR-1…FR-5, §5 OQ-1…OQ-5). Verifikasi **hanya curl** ke `http://127.0.0.1:8017` (ENV=LOCAL, DB `mealqc`); pytest tidak dijalankan (dilarang user).

## 1. Tujuan

Menutup lima temuan audit (500 di pembayaran nota, 403 purge owner, ID bentuk salah balas 404/200, endpoint tulis menerima induk palsu, publish mendaftarkan kamera) dan mengunci kontrak ID/ tanggal, tanpa endpoint baru dan tanpa mengubah bentuk respons sukses.

## 2. Perubahan

| FR | File | Perubahan | Sebelum (curl) | Sesudah (curl) |
|---|---|---|---|---|
| FR-1 | `kitchen-qc/app/store.py` (+24) | `pay_invoice(conn, invoice_id)`: `SELECT 1 FROM invoices` → `None` bila tak ada; `INSERT INTO invoice_payments ... ON CONFLICT DO UPDATE` + `append_audit(...,'paid')`; commit | `POST /v1/invoices/zz_unknown_id/pay` → **500** `Internal Server Error` | **404** `{"detail":"not_found"}`; nota ada → **200** `{"invoice_id":"INV-AUDIT-PAY","status":"lunas"}` |
| FR-1 | `kitchen-qc/app/api.py` `pay_invoice` + `InvoicePayBody` | handler memetakan `None` → 404; `invoice_id` body jadi opsional (path sudah membawa id) | body `{}` → 500 (via `store.pay_invoice` hilang) | body `{}` → 404; body cocok → 200; body beda → 422 `invoice_mismatch` |
| FR-2 | `kitchen-qc/app/api.py` `purge_live` | peran diizinkan `admin` **dan** `owner` (sebelumnya hanya `admin`) | `X-Role: owner` → **403** | `X-Role: owner` → **200** `{"purged":0}` |
| FR-3 | `kitchen-qc/app/api.py` | helper `_valid_id()` + `_valid_date()` (regex `^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$`, tanggal `YYYY-MM-DD` nyata) dipanggil di **84 handler** (89 titik panggilan) | 19 endpoint uji → **404** `not_found`/`job_not_found`/… | 19/19 → **422** `{"detail":"invalid_id"}` |
| FR-4a | `kitchen-qc/app/api.py` `create_incident` | cek `store.get_batch` → 404; baris benar-benar ditulis ke tabel `incidents` (satu transaksi + audit) | `POST /v1/batches/zz_unknown_id/incidents` → **201** `{"incident_id":"07373b0c…"}` (tanpa baris) | **404** `{"detail":"batch_not_found"}`; batch nyata → **201** + baris |
| FR-4b | `kitchen-qc/app/api.py` `ack_incident_batch` | cek batch → 404; `UPDATE incidents ... RETURNING` → 404 `incident_not_found` bila tidak ada baris | batch palsu → **200** `"acked":true` | **404** `batch_not_found`; insiden palsu (batch nyata) → **404** `incident_not_found`; insiden nyata → **200** `acked:true` |
| FR-4c | `kitchen-qc/app/api.py` `put_location` | cek induk `schools`/`sppg` sebelum upsert | `PUT /v1/locations/school/zz_unknown_id` → **200** + baris baru | **404** `school_not_found`, `GET /v1/locations/school` tetap `{"items":[]}` |
| FR-4d | `kitchen-qc/app/api.py` `upsert_schedule` | cek `store.get_sppg` → 404; `_valid_date(tanggal)` | `PUT /v1/schedules/zz_unknown_id/2026-12-02` → **200** | **404** `sppg_not_found`, `GET /v1/schedules/zz_unknown_id` tetap `{"items":[]}` |
| FR-4e | `kitchen-qc/app/api.py` `inspection_estimate` + `create_inspection`; `store.py` `create_inspection()` (+11) | `POST /v1/inspection` mendaftarkan baris `inspections`; estimate `SELECT 1 FROM inspections` → 404 | `POST /v1/inspections/zz_unknown_id/estimate` → **201** `{"id":"zz_unknown_id"}` | **404** `inspection_not_found`; id dari `POST /v1/inspection` → **201** |
| FR-5 | `kitchen-qc/app/api.py` `camera_publish_info` | blok `store.ensure_camera` dihapus; `SELECT hls_url FROM cameras` → `None` = 404 (read-only) | `GET /v1/cameras/zz_baru_1/publish` → **200** + `whip_url` | **404** `camera_not_found`; kamera terdaftar → **200** (tanpa INSERT) |
| OQ-2 | `kitchen-qc/app/api.py` `_valid_date` | `2026-13-45` ditolak | `GET /v1/routes/SPPG-SEED/plan?tanggal=2026-13-45` → **404**; `PUT /v1/schedules/SPPG-SEED/2026-13-45` → **200** | **422** `invalid_id` di keduanya |

`git diff --stat kitchen-qc/app/api.py kitchen-qc/app/store.py` → `2 files changed, 207 insertions(+), 28 deletions(-)` (api.py +203/−28, store.py +32/−0). Tidak ada endpoint baru (`grep -c '^    @app\.'` sebelum `162` → sesudah `162`).

### Kontrak yang dipakai (dikunci di tugas ini)

| Aspek | Kontrak | Bukti |
|---|---|---|
| Auth | tanpa `X-Api-Key` → 401 | `POST /v1/invoices/zz_unknown_id/pay` tanpa header → `401 {"detail":"invalid_api_key"}` |
| ID bentuk salah | 422 `{"detail":"invalid_id"}` persis | 19 endpoint, §3 |
| ID valid tak ada | 404 detail spesifik (`job_not_found`, `camera_not_found`, `video_not_found`, `provider_not_found`, `not_found` yang memang sudah begitu) | 12 endpoint, §3 |
| Body hilang | 422 bentuk FastAPI bawaan | `PUT /v1/schedules/SPPG-SEED/20261202` → 422 `string_pattern_mismatch` |
| Error tunggal | semua error `{"detail": ...}` | tidak ada 500 baru: `grep -c "Traceback\|ERROR" /tmp/opencode/backend8017.log` → `0` |

## 3. Bukti — semua curl dengan HTTP persis

Perintah dasar (paced 1,15 dtk/req karena `RATE_LIMIT_PER_MINUTE=60`; 429 diulang setelah 20 dtk):

```bash
B=http://127.0.0.1:8017; K="X-Api-Key: dev-admin-token"; J="Content-Type: application/json"
curl -s -X POST -H "$K" -H "$J" -d '{}' "$B/v1/invoices/zz_unknown_id/pay" -w '\nhttp=%{http_code}\n'
```

### 3.1 FR-1 pembayaran nota

| Perintah | Sebelum | Sesudah |
|---|---|---|
| `POST /v1/invoices/zz_unknown_id/pay` `-d '{"invoice_id":"zz_unknown_id"}'` | `Internal Server Error` **500** | `{"detail":"not_found"}` **404** |
| `POST /v1/invoices/zz_unknown_id/pay` `-d '{}'` | **500** | `{"detail":"not_found"}` **404** |
| `POST /v1/invoices/INV-AUDIT-PAY/pay` `-d '{}'` (nota ada) | **500** | `{"invoice_id":"INV-AUDIT-PAY","status":"lunas"}` **200** |
| `POST /v1/invoices/INV-AUDIT-PAY/pay` diulang | — | **200** (idempoten; `SELECT invoice_id,status FROM invoice_payments` → `INV-AUDIT-PAY\|lunas`) |
| `POST /v1/invoices/!!bad/pay` | **500** | `{"detail":"invalid_id"}` **422** |
| `GET /v1/invoices/INV-AUDIT-PAY` setelah bayar | `dibayar=False` | `dibayar=True status_bayar=dibayar` |

**Bonus dari akar yang sama:** `store.save_pengajuan` memanggil `pay_invoice(conn, invoice_id)` sebagai nama telanjang (`store.py:1444`). Sebelum perbaikan itu `NameError` → 500; sekarang fungsi itu ada, jadi:

| Perintah | Sebelum (perkiraan dari akar yang sama) | Sesudah |
|---|---|---|
| `PUT /v1/invoices/INV-AUDIT-PENG/pengajuan -d '{"status_bayar":"dibayar"}'` | 500 (`NameError: pay_invoice`) | **200** `{"invoice_id":"INV-AUDIT-PENG","status_bayar":"dibayar","janji_bayar_tanggal":null,"catatan":null}` |

Catatan: "sebelum" tidak diukur dengan curl sebelum patch (jalur ini butuh nota nyata yang belum ada saat baseline); statusnya diturunkan dari akar yang sama (`grep -n "def pay_invoice" store.py` → 0 hasil sebelum patch). Karena itu baris ini **tidak** dihitung sebagai bukti FR-1.

Catatan: `INV-AUDIT-PAY` dibuat sebagai fixture lewat `psql INSERT` (tidak ada endpoint yang bisa membuat nota tanpa foto+vision). DB dev direset sesi lain beberapa kali; bukti di atas diambil dalam satu perintah yang sama.

### 3.2 FR-2 purge

| Perintah | Sebelum | Sesudah |
|---|---|---|
| `POST /v1/qc/live/purge -d '{}' -H "X-Role: owner"` | `403` `"Hanya admin yang dapat menghapus frame"` | **200** `{"purged":0}` |
| `POST /v1/qc/live/purge -d '{}' -H "X-Role: admin"` | `200` `{"purged":0}` | **200** `{"purged":0}` |
| `POST /v1/qc/live/purge -d '{}' -H "X-Role: siswa"` | `403` | **403** `{"detail":"forbidden","code":"forbidden","pesan":"Hanya admin/owner yang dapat menghapus frame"}` |

### 3.3 FR-3 bentuk ID salah `!!bad` → 422 `invalid_id`

| Endpoint | Sebelum | Sesudah |
|---|---|---|
| `GET /v1/batches/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/batches/!!bad/audit` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/batches/!!bad/waste` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/triage/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/jobs/!!bad` | 404 `job_not_found` | **422** `invalid_id` |
| `GET /v1/cameras/!!bad/alerts` | 404 `camera_not_found` | **422** `invalid_id` |
| `GET /v1/qc/videos/!!bad` | 404 `video_not_found` | **422** `invalid_id` |
| `GET /v1/vision/verdict/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/invoices/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/menu-plans/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/schools/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/siswa/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/routes/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/sppg/!!bad/bahan` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/sppg/!!bad/stok` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/bahan/!!bad` | 404 `not_found` | **422** `invalid_id` |
| `GET /v1/siswa/sync-status?idempotency_key=!!bad` | 404 `not_found` | **422** `invalid_id` |
| `PUT /v1/providers/!!bad` | 404 `provider_not_found` | **422** `invalid_id` |
| `DELETE /v1/providers/!!bad` | 404 `provider_not_found` | **422** `invalid_id` |

### 3.4 FR-3 ID valid tapi tidak ada → 404 spesifik (tidak diubah)

| Endpoint | Sesudah |
|---|---|
| `GET /v1/jobs/zz_unknown_id` | **404** `job_not_found` |
| `GET /v1/cameras/zz_unknown_id/alerts` | **404** `camera_not_found` |
| `GET /v1/qc/videos/zz_unknown_id` | **404** `video_not_found` |
| `GET /v1/vision/verdict/zz_unknown_id` | **404** `not_found` |
| `GET /v1/invoices/zz_unknown_id` | **404** `not_found` |
| `GET /v1/menu-plans/zz_unknown_id` | **404** `not_found` |
| `GET /v1/schools/zz_unknown_id` | **404** `not_found` |
| `GET /v1/siswa/zz_unknown_id` | **404** `not_found` |
| `GET /v1/routes/SPPG-SEED` | **404** `not_found` |
| `GET /v1/sppg/zz_unknown_id/bahan` | **404** `not_found` |
| `GET /v1/bahan/zz_unknown_id` | **404** `not_found` |
| `GET /v1/siswa/sync-status?idempotency_key=zz_unknown_id` | **404** `not_found` |
| `PUT /v1/providers/zz_unknown_id/default` | **404** `provider_not_found` (tidak disentuh) |

### 3.5 FR-4 induk tidak ada → 404 tanpa baris baru

| Endpoint + induk | Sebelum | Sesudah |
|---|---|---|
| `POST /v1/batches/zz_unknown_id/incidents` | **201** `{"incident_id":"07373b0c…"}` | **404** `batch_not_found` |
| `POST /v1/batches/zz_unknown_id/incidents/zz_unknown_id/ack` | **200** `acked:true` | **404** `batch_not_found` |
| `GET /v1/incidents` sebelum/sesudah | `{"kelompok":"aktif","items":[]}` | `{"kelompok":"aktif","items":[]}` (tidak bertambah) |
| `PUT /v1/locations/school/zz_unknown_id` | **200** + baris | **404** `school_not_found` |
| `GET /v1/locations/school` sebelum/sesudah | `{"items":[]}` | `{"items":[]}` (tidak bertambah) |
| `PUT /v1/schedules/zz_unknown_id/2026-12-02` | **200** | **404** `sppg_not_found` |
| `GET /v1/schedules/zz_unknown_id` sebelum/sesudah | `{"items":[]}` | `{"items":[]}` (tidak bertambah) |
| `POST /v1/inspections/zz_fresh_insp_1/estimate` | **201** (upsert baris) | **404** `inspection_not_found` |
| `POST /v1/inspections/!!bad/estimate` | **201** | **422** `invalid_id` |
| `POST /v1/cameras/zz_baru_1/alert` | **404** `camera_not_found` (sudah benar) | **404** `camera_not_found` |

### 3.6 FR-4 jalur sukses tetap hidup (induk nyata, fixture dibuat lewat API di perintah yang sama)

| Endpoint | Hasil |
|---|---|
| `POST /v1/sppg {"nama":"SPPG Audit Fix",…}` | 200/201 → `SPPG-23191F` |
| `POST /v1/schools` → `SCH-735DFE`; `POST /v1/batches` → `4fd8514038534156a99f8488bf98201d` | sukses |
| `POST /v1/batches/4fd851…/incidents` | **201** `{"incident_id":"c1a9266c…","status":"open","level":1,"acked":false}` |
| `POST /v1/batches/4fd851…/incidents/c1a9266c…/ack` | **200** `{"status":"acked","acked":true,"acked_at":"2026-12-02T11:39:09.81…"}` |
| `POST /v1/batches/4fd851…/incidents/zz_palsu_1/ack` | **404** `incident_not_found` |
| `PUT /v1/locations/school/SCH-735DFE` | **200** `{"kind":"school","id":"SCH-735DFE","lat":-6.2,"lon":106.8}` |
| `GET /v1/locations/school` | **200** `{"items":[{"id":"SCH-735DFE",…}]}` (baris muncul) |
| `POST /v1/sppg {"nama":"SPPG Audit Jadwal",…}` → `SPPG-EEBA55` | sukses |
| `PUT /v1/schedules/SPPG-EEBA55/2026-12-02` | **200** `{"sppg_id":"SPPG-EEBA55","tanggal":"2026-12-02","menu":"uji","porsi":10}` |
| `GET /v1/schedules/SPPG-EEBA55` | **200** `{"items":[{…"menu":"uji"…}]}` (baris muncul) |
| `POST /v1/inspection` → `d82128dd907c45b990b66ed3c54fae6d` | **201** |
| `POST /v1/inspections/d82128dd…/estimate` | **201** `{"id":"d82128dd…","human_band":"sedikit"}` |

### 3.7 FR-5 publish read-only

| Perintah | Sebelum | Sesudah |
|---|---|---|
| `GET /v1/cameras` (awal) | `{"cameras":[]}` | `{"cameras":[]}` |
| `GET /v1/cameras/zz_baru_1/publish` | **200** `{"camera_id":"zz_baru_1","whip_url":"…/zz_baru_1/whip",…}` | **404** `{"detail":"camera_not_found"}` |
| `GET /v1/cameras` \| `grep -c zz_baru_1` sesudah publish | `0` | `0` |
| `GET /v1/cameras/!!bad/publish` | **422** `invalid_camera_id` | **422** `invalid_camera_id` (tidak disentuh) |
| `POST /v1/cameras {"id":"cam-audit-fix",…}` lalu `GET /v1/cameras/cam-audit-fix/publish` | — | **200** `{"camera_id":"cam-audit-fix","whip_url":"…","hls_url":"…","whep_url":"…"}` |

### 3.8 OQ-2 tanggal mustahil

| Perintah | Sebelum | Sesudah |
|---|---|---|
| `GET /v1/routes/SPPG-SEED/plan?tanggal=2026-13-45&mode=antar` | **404** `not_found` | **422** `{"detail":"invalid_id"}` |
| `PUT /v1/schedules/SPPG-SEED/2026-13-45` | **200** (menyimpan tanggal mustahil) | **422** `{"detail":"invalid_id"}` |
| `GET /v1/routes/SPPG-SEED/plan?tanggal=2026-12-02` (tanggal sah) | **404** `not_found` | **404** `not_found` (tidak berubah) |
| `PUT /v1/schedules/SPPG-SEED/20261202` | **422** body pattern | **422** body pattern |

### 3.9 Smoke: tidak ada 500 baru

33 endpoint GET dijalankan berurutan (health, batches, schools, cameras, providers, jobs, outbox, platform/metrics, sppg, settings, cameras/alerts, cameras/discover, qc/live/*, qc/zones, nutrition/akg, incidents, invoices, coldchain/panel, stats/*, bahan, locations/school, siswa, siswa/alerts, siswa/sync-status, panels/o01, pengajuan/hitung, prices/benchmark, notifications, push/subscribe) → semua `200`/`404`/`422`/`307`/`405` sesuai harapan, **tidak ada 500**. `grep -c "Traceback\|ERROR" /tmp/opencode/backend8017.log` → `0`.

## 4. Keputusan

| # | Keputusan | Alasan | Akibat yang diterima |
|---|---|---|---|
| D-1 (FR-2/OQ-4) | Purge mengizinkan **owner dan admin** (bukan mengubah frontend) | Frontend owner sudah mengirim `X-Role: owner` (`owner/src/api.ts:513`); mengubah frontend berarti rebuild+redeploy 7 app untuk satu header. Backend satu titik ubah, dan admin tetap sah (AC-11 tidak hilang) | Teks `pesan` berubah → `"Hanya admin/owner yang dapat menghapus frame"`; peran lain tetap 403 |
| D-2 (OQ-1) | **SETUJU**: `_valid_id` dipasang di semua path param (84 handler), bukan hanya 17 | Kontrak "bentuk salah = 422" berlaku sama untuk semua resource; kalau hanya 17, endpoint lain tetap menyamarkan input rusak sebagai 404 | Endpoint yang berubah (404 → 422 untuk bentuk salah): `batches/{id}` (+`/audit`,`/waste`,`/waste/prediction`,`/waste-panel`,`/waste-prediction`,`/waste-decisions`,`/transitions`,`/signals`,`/signals/{id}/follow-up`,`/incidents`,`/incidents/{id}/ack`,`/menu-plan`,`/redistribute`,`/evidence`,`/events`), `triage/{id}`, `jobs/{id}` (+`/events`), `providers/{id}` (+`/default`,`/models`,`/test`), `cameras/{id}/alerts`,`/alert`, `qc/videos/{id}` (+`/digest`,`/segments`,`/analyze`,`/segmen/{n}/snapshot`), `qc/live/{camera_id}.jpg`/`.mjpeg`/`/events`, `qc/live/frames/{id}.jpg`, `vision/verdict/{id}`, `invoices/{id}` (+`/pay`,`/koreksi`,`/pengajuan`), `menu-plans/{id}` (+`export.csv`), `schools/{id}` (+`/targets`,`/diet-summary`), `siswa/{ref}` (+`/enroll-face`), `siswa/sync-status` (query), `routes/{id}` (+`/plan`,`/optimize`), `schedules/{id}`, `schedules/{id}/{tanggal}`, `sppg/{id}` (+`/bahan`,`/stok`,`/bahan/import-plan`,`/bahan/pakai`), `bahan/{kode}`, `makanan/{id}` (+`/komposisi`), `suppliers/{id}/evals`, `locations/{kind}/{ref_id}` (ref_id), `devices/link/{code}`, `photos/{id}`, `notifications/{id}/read`, `settings/{key}`, `incidents/{id}/ack` |
| D-3 (OQ-2) | **SETUJU**: tanggal divalidasi (`YYYY-MM-DD` + tanggal nyata) → 422 `invalid_id` | `2026-13-45` sebelumnya tersimpan 200 dan bisa masuk query DB | Berlaku di `routes/{id}/plan` (query) dan `schedules/{id}/{tanggal}` (path) |
| D-4 (OQ-3) | **ABAIKAN** `/v1/panels/o01` 307 → `/v1/batches/{id}/waste-panel` | Alias disengaja; `fetch` mengikuti redirect; mengubahnya menggeser kontrak tanpa manfaat | Tetap **307** (diverifikasi di smoke: `?batch_id=zz_unknown_id` → 307) |
| D-5 (OQ-5) | Detail 404 **tidak diseragamkan**: `job_not_found`, `camera_not_found`, `video_not_found`, `provider_not_found` dipertahankan; `not_found` dibiarkan pada handler yang memang begitu | Mengubahnya memecah klien yang sudah membaca detail itu dan tidak menambah informasi | 404 generik tetap ada di 8 endpoint (§3.4) |
| D-6 | **401 tetap `{"detail":"invalid_api_key"}`**, bukan `unauthorized` | String itu sudah dikunci di `docs/specs/F11-API-CONTRACT.md` (4 tempat), `F11-TEST-PLAN.md`, `03-ARCHITECTURE-SPEC.md`, dan oleh test `test_policy_requires_key`; mengubahnya memecah test+spec tanpa manfaat fungsional. Status 401 (yang esensial) sudah benar | Kontrak "401 unauthorized" **belum** dipenuhi secara literal — lihat OQ-6 |
| D-7 (FR-4 insiden) | `create_incident` kini **menulis** baris ke tabel `incidents` dan `ack` meng-update-nya | Tanpa baris, "induk tidak ada → 404" mustahil dibedakan dari "insiden palsu"; ack palsu tetap 200 (audit ID-15) | Tabel `incidents` (sebelumnya tidak pernah ditulis, tidak ada pembaca) sekarang berisi baris; respons sukses tidak berubah |
| D-8 (FR-5) | `ensure_camera` dihapus dari publish, **tetap** di `POST /v1/qc/photos` (mode monitoring) | Pendaftaran sah hanya saat ada kiriman frame; GET tidak boleh menulis | Kamera yang hanya punya `live_frames` tanpa baris `cameras` akan 404 di publish → lihat OQ-7 |

## 5. Open question

| ID | Pertanyaan | Dampak bila salah |
|---|---|---|
| OQ-6 | 401 detail: `invalid_api_key` (sekarang, sesuai spec+test) atau `unauthorized` (kontrak tugas)? | Satu baris `_authed`; mengubahnya menuntut ubah 6 dokumen + 1 test |
| OQ-7 | Kamera yang muncul di `/v1/cameras/discover` dari `live_frames` (tanpa baris `cameras`) kini 404 di `GET /publish`. Perlu fallback "daftarkan otomatis hanya bila ada frame" atau biarkan? | Live CCTV dapur yang belum terdaftar tidak bisa membuka URL publish |
| OQ-8 | `POST /v1/inspections/{id}/estimate` memakai `body: dict` (bukan Pydantic) sehingga error bentuknya `{"detail":"human_band_invalid"}` (string), bukan array FastAPI. Diseragamkan? | Frontend menampilkan `detail` sebagai teks; array akan tampil `[object Object]` |
| OQ-9 | `POST /v1/batches/{id}/incidents` menulis ke tabel `incidents` yang tidak dibaca endpoint mana pun (`grep -rn "FROM incidents"` → 0). Apakah insiden batch harus pindah ke `coldchain_incidents` (yang dibaca `GET /v1/incidents`)? | Dua sumber insiden; ack batch tidak terlihat di control-room |
| OQ-10 | `_valid_id` juga dipasang di `settings/{key}`: `!!bad` kini 422 (dulu 404 `unknown_setting_key`). Set kunci setting adalah enum, bukan ID. | Klien yang mengandalkan 404 untuk kunci tak dikenal melihat 422 |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (dilarang user; fixture truncate). Tidak ada test regresi untuk FR-1…FR-5 dan tidak bisa memastikan `test_policy_requires_key`/test batch lama tetap lulus setelah `_valid_id`. Wajib dijalankan begitu larangan dicabut.
2. **`docs/api/openapi.yaml` tidak diperbarui** — 84 handler berubah kode error (404→422 untuk bentuk salah). OpenAPI masih menyebut 404; regenerasi butuh menyentuh 155 path.
3. **Spec F11/F04/F21 tidak diperbarui** — perbaikan ini mengubah kode error, bukan perilaku fitur; `05-TRACEABILITY.md` tidak dinaikkan (tidak ada status fitur yang naik).
4. **Frontend tidak diubah** (FR-2 memilih jalur backend).
5. **`store.ensure_camera` tidak dihapus** (masih dipakai `POST /v1/qc/photos` di `api.py:3700`), hanya tidak dipanggil dari publish.
6. **DB dev tercemar lagi oleh verifikasi ini**: 3 SPPG fixture (`SPPG-23191F`, `SPPG-EEBA55`, + 1 dari percobaan pertama), 2 sekolah (`SCH-735DFE`, +1), 1 batch (`4fd8514038534156a99f8488bf98201d`), 1 insiden + ack, 1 baris `locations`, 1 baris `schedules`, 2 baris `inspections` (`zz_unknown_id` dari run sebelum perbaikan + `d82128dd…`), 1 kamera `cam-audit-fix`, 1 nota `INV-AUDIT-PAY` + 1 baris `invoice_payments`, beberapa baris `audit_logs`. Tidak dihapus: menghapus `audit_logs` akan memutus hash-chain.
7. **DB dev direset sesi lain selama pengujian** (`schools`/`sppg`/`batches`/`invoices` sempat 0 baris). Bukti jalur sukses karena itu diambil dengan fixture yang dibuat di perintah yang sama; satu percobaan `PUT schedules` gagal 404 `sppg_not_found` karena SPPG-nya terhapus di antara dua curl — diulang dan lulus (SPPG-EEBA55).
8. **`GET /v1/cameras` bukan bukti "tidak ada INSERT" yang kuat**: `ensure_camera` di publish ternyata sudah gagal senyap sebelum perbaikan (tabel `cameras` tetap kosong setelah publish), jadi efek samping yang terukur adalah status 200→404, bukan baris baru. Lihat §3.7.
9. **`POST` dengan body valid penuh tidak diuji untuk semua endpoint** yang saya sentuh; yang diuji jalur suksesnya: incidents, ack, locations, schedules, estimate, inspection, sppg, schools, batches, cameras, invoices/pay.
10. **`scripts/verify_docs.py` dijalankan mode `--fast`** (mode penuh menjalankan pytest) — hasil di §7.

## 7. Next step

1. Jalankan pytest penuh begitu larangan dicabut; fokus: `test_api_f01`, `test_api_f03_voice`, `test_policy_requires_key`, test batch/insiden, dan semua test yang memakai `!!`/id aneh sebagai path param (kini 422).
2. Jawab OQ-6 (401 detail) dan OQ-7 (publish untuk kamera dari `live_frames`).
3. Perbarui `docs/api/openapi.yaml` + `docs/specs/F11-API-CONTRACT.md` dengan tabel kode 422 `invalid_id`.
4. Bersihkan data fixture dev (§6.6) bila pemilik DB setuju.

## 8. Dampak per fitur

| Fitur | Endpoint/File yang berubah | Bukti | Dampak bila rusak |
|---|---|---|---|
| F04/F21 nota & pembayaran | `POST /v1/invoices/{id}/pay` (`api.py`), `store.pay_invoice` | §3.1: 500 → 404/200, idempoten | Owner tidak bisa menandai nota lunas; status `dibayar` tidak pernah berubah |
| F11 live CCTV (purge) | `POST /v1/qc/live/purge` | §3.2: owner 403 → 200 | Tombol hapus frame owner mati; retensi frame tidak pernah jalan |
| F11 live CCTV (publish) | `GET /v1/cameras/{id}/publish` | §3.7: 200 → 404 untuk kamera tak terdaftar | Kamera hantu hilang; risiko OQ-7 (kamera tanpa baris `cameras` tidak bisa siaran) |
| Kontrak API umum | `_valid_id` di 84 handler | §3.3/§3.4: 19 endpoint 404 → 422, 12 endpoint 404 spesifik tetap | Klien lama yang mengandalkan 404 untuk input rusak melihat 422; sebaliknya input rusak tidak lagi menyamar sebagai "data tidak ada" |
| Insiden batch (medis/sekolah) | `POST /v1/batches/{id}/incidents`, `…/{incident_id}/ack` | §3.5/§3.6 | Insiden untuk batch palsu tidak lagi dibuat; ack palsu 404; jalur nyata (201→200) tetap |
| Lokasi (denah/koordinat) | `PUT /v1/locations/{kind}/{ref_id}` | §3.5/§3.6 | Tidak ada lagi baris lokasi untuk sekolah/SPPG yang tidak ada |
| Jadwal mingguan (sopir) | `PUT /v1/schedules/{id}/{tanggal}`, `GET /v1/routes/{id}/plan` | §3.5/§3.6/§3.8 | Jadwal untuk SPPG palsu dan tanggal mustahil ditolak 404/422 |
| Estimasi sisa manusia (dapur) | `POST /v1/inspection`, `POST /v1/inspections/{id}/estimate` | §3.5/§3.6 | Estimasi hanya untuk inspeksi yang benar-benar dibuat; tidak ada baris untuk id karangan |
| Rate limit / auth | `_authed` (tidak diubah) | §2 tabel kontrak: 401 `invalid_api_key` | Lihat OQ-6 |

## Diagram alur keputusan ID

```mermaid
flowchart TD
  A["request /v1/... {id}"] --> B{"X-Api-Key cocok?"}
  B -->|tidak| C["401 invalid_api_key"]
  B -->|ya| D{"bentuk id cocok regex?"}
  D -->|tidak| E["422 invalid_id"]
  D -->|ya| F{"baris induk ada?"}
  F -->|tidak| G["404 detail spesifik<br/>batch_not_found / camera_not_found / ..."]
  F -->|ya| H["200/201 bentuk respons tidak berubah"]
```

## Perintah reproduksi

```bash
# restart backend :8017 (env sama seperti proses lama)
bash /tmp/opencode/restart8017.sh          # -> "restart ok (pid …)"

# FR-1
curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" \
  -d '{}' http://127.0.0.1:8017/v1/invoices/zz_unknown_id/pay -w '\nhttp=%{http_code}\n'   # 404

# FR-2
curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" \
  -H "X-Role: owner" -d '{}' http://127.0.0.1:8017/v1/qc/live/purge -w '\nhttp=%{http_code}\n'  # 200

# FR-3
curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/batches/!!bad -w '\nhttp=%{http_code}\n'  # 422

# FR-4
curl -s -X POST -H "X-Api-Key: dev-admin-token" -H "Content-Type: application/json" -d '{}' \
  http://127.0.0.1:8017/v1/batches/zz_unknown_id/incidents -w '\nhttp=%{http_code}\n'        # 404
curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/incidents                  # items tidak bertambah

# FR-5
curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras/zz_baru_1/publish -w '\nhttp=%{http_code}\n'  # 404
curl -s -H "X-Api-Key: dev-admin-token" http://127.0.0.1:8017/v1/cameras | grep -c zz_baru_1   # 0
```

## Hasil `python3 scripts/verify_docs.py --fast`

```
$ python3 scripts/verify_docs.py --fast
FAIL: 21 masalah
 - work log docs/work/2026-12-02-stream-nyata-whip.md kurang bagian: Tujuan, Perubahan, Open question
 - work log docs/work/2026-12-01-ticket-f16-f30.md kurang bagian: Tujuan, Perubahan, Bukti, Keputusan, Open question, Dampak
 - work log docs/work/2026-12-01-ticket-f01-f15.md kurang bagian: Tujuan, Perubahan, Bukti, Keputusan, Open question, Dampak
 - work log docs/work/2026-12-02-cctv-discover-join.md kurang bagian: Tujuan
 - work log docs/work/2026-12-02-audit-ui-ux-owner.md kurang bagian: Bukti, Keputusan
 - work log docs/work/2026-12-01-ticket-frontend-end-to-end.md kurang bagian: Tujuan, Perubahan, Bukti, Keputusan, Open question, Dampak
 - work log docs/work/2026-12-02-dapur-live-preview.md kurang bagian: Tujuan, Perubahan, Open question
 - work log docs/work/2026-12-02-triage-500-rag-hidup.md kurang heading Next step
 - work log docs/work/2026-12-02-owner-hifi-master.md kurang bagian: Tujuan, Perubahan
 (…total 21 baris; daftar penuh dari perintah di atas)
$ python3 scripts/verify_docs.py --fast 2>&1 | grep -c "audit-api-endpoints-followup"
0
```

**Nol dari 21 masalah menyebut file ini** — ke-21 masalah sudah ada sebelum tugas ini (work log sesi lain: `2026-12-01-ticket-*`, `2026-12-02-audit-ui-ux-owner`, `-cctv-discover-join`, `-dapur-live-preview`, `-owner-hifi-master`, `-stream-nyata-whip`, `-triage-500-rag-hidup`). Mode penuh (pytest) tidak dijalankan sesuai larangan.

Render diagram: `./render-diagrams.sh` → `blok: 116, gagal: 15, svg: 162`; diagram file ini berhasil (`docs/diagrams/2026-12-02-audit-api-endpoints-followup-01-flowchart.svg`). 15 kegagalan tetap milik `docs/work/2026-12-01-ticket-*.md` yang tidak disentuh tugas ini. Render ulang itu juga menulis ulang 11 SVG lama milik work log lain; semuanya sudah dikembalikan (`git checkout --` pada 11 file) supaya diff tugas ini tidak mencampur churn render.

