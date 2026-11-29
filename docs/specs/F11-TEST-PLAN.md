# F11 — Test Plan (live monitor)

> **Feature ID** F11 · **Dokumen** rencana & matriks uji · **Versi** v1.0 · **Status** Review · **Diperbarui** 2026-11-27
> **Induk** `specs/F11-live-kitchen-monitor.md` §9 · **Kontrak** `specs/F11-API-CONTRACT.md`
> **Basis** 74 test lulus (`pytest kitchen-qc/tests -q`, 2026-11-27)

## 1. Aturan uji (mengikat)

1. **Tanpa jaringan.** Semua panggilan keluar lewat injeksi: kamera → `httpx.MockTransport`,
   pendekatan lama → `FakeVision` (pola `tests/test_api_f01.py`). Tidak ada `sleep`; waktu diinjeksi
   lewat parameter `now`.
2. **Nilai eksak.** Setiap assert memakai angka, kode status, atau nilai kolom — bukan
   "tidak error".
3. **Tidak mengubah 74 test lama.** Semua field baru opsional; `POST /v1/qc/photos` tanpa
   field live harus tetap berperilaku persis F01.
4. **Endpoint baru default mati** (`LIVE_ENABLED=false`), jadi suite lama tidak terpengaruh.

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
.venv/bin/python -m pytest kitchen-qc/tests -q -k "live or ladder or f11"
```

## 2. Berkas uji

| Berkas | Isi | Menutup |
|---|---|---|
| `tests/test_ml_m9_live_ladder.py` | tabel rung, `budget_bytes`, 15 vektor `choose_rung` | FR-1, FR-2 |
| `tests/test_api_f11.py` | policy, proksi `.jpg`, `.mjpeg`, `frames`, `POST` mode/idempotency/rate limit | FR-1, FR-3, FR-4, FR-5, FR-8 |
| `tests/test_store_f11.py` | skema, idempotency, retensi, audit `frame_purged`, orphan sweep | FR-3, FR-6 |
| `tests/test_live_privacy.py` | mask sebelum simpan, batas 50%, tidak ada model di `monitoring` | FR-7 |

## 3. Matriks AC → test → hasil yang diharapkan

### 3.1 `test_ml_m9_live_ladder.py` (murni, tanpa I/O)

| Test | Masukan | Harapan |
|---|---|---|
| `test_policy_table_exact` | — | 6 rung; `L4` = `(800, 5, 1280, 80, 143360)`; `L0b` = `(0, 0, 320, 55, 18432)` |
| `test_budget_matches_rule` | `(128, 15)` | `budget_bytes` = **72 000**; `(800, 5)` = **150 000**; `(32, 20)` = **24 000** |
| `test_est_fits_budget` | semua rung | `est_bytes <= budget_bytes` untuk 5 rung ber-interval > 0 (**L0b dilewati**, `interval_s=0`) |
| `test_vectors` (parametris, 15) | tabel `F11-CLIENT-ADAPTATION.md` §2.1 | hasil persis: `800→L4`, `799→L3`, `255→L2`, `127→L1`, `63→L0a`, `31→L0b`, `(900,L2,0,3)→L3`, `(10,L3,2,0)→L2` |
| `test_floor_is_l0b` | `(10, "L0b", 99, 0)` | `"L0b"` |
| `test_never_jump_two` | `(2000, "L0b", 0, 9)` | `"L0a"` — **bukan** `L4` |

### 3.2 `test_api_f11.py` (TestClient + MockTransport)

| Test | Permintaan | Harapan eksak |
|---|---|---|
| `test_policy_requires_key` | `GET /v1/qc/live/policy` tanpa header | 401, body `{"detail":"invalid_api_key"}` |
| `test_policy_body` | dengan `X-API-Key` | 200, `policy_version == "live-policy-1"`, `len(rungs) == 6`, `rule` memuat `0.30` |
| `test_live_disabled_by_default` | `GET /v1/qc/live/policy`, `LIVE_ENABLED=false` | 404 `{"detail":"live_disabled"}` |
| `test_snapshot_ok` | `GET /v1/qc/live/cctv1.jpg`, kamera palsu 1920×1080 JPEG | 200, `Content-Type: image/jpeg`, `X-Frame-Bytes == len(body)`, `int(X-Camera-Latency-Ms) >= 0` |
| `test_snapshot_resize` | `?w=480` | `X-Frame-Width == 480`, body ≤ 40 KB |
| `test_snapshot_unknown_camera` | `cctv9` | 404 `unknown_camera`; **assert transport tidak dipanggil** (anti-SSRF) |
| `test_snapshot_timeout` | transport yang `raise httpx.ReadTimeout` | 504 `camera_timeout` |
| `test_snapshot_not_jpeg` | `Content-Type: text/html` | 415 `camera_not_jpeg` |
| `test_snapshot_busy` | 2 request bersamaan (thread) | satu 200, satu 503 + `Retry-After: 2` |
| `test_snapshot_invalid_width` | `?w=9999` | 422 `invalid_width` |
| `test_mjpeg_not_supported` | kamera `mjpeg:false` | 501 `mjpeg_not_supported` |
| `test_mjpeg_requires_l3` | `?rung=L2` | 409 `mjpeg_requires_rung_l3` |
| `test_mjpeg_closes_after_max` | `mjpeg_max_s=0.2`, `live.mjpeg_stream()` langsung | generator berhenti < 1 dtk, `X-Closed-Reason: max_duration` |
| `test_photos_monitoring_no_vision` | `mode=monitoring` + `FakeVision` yang `raise AssertionError` | 200, `vision.calls == 0`, `gate == "monitoring_only"`, `verdict == "unassessed"`, `frame_id` 32 hex |
| `test_photos_monitoring_small_ok` | 320×240, `mode=monitoring` | 200 |
| `test_photos_qc_min_size` | 320×240, `mode=qc` + `camera_id` | 422 `frame_too_small_for_qc` |
| `test_photos_qc_without_camera_unchanged` | 32×32 PNG tanpa `camera_id` (sama dengan test F01) | 200, `verdict == "retake"`, `vision.calls == 0` |
| `test_photos_invalid_mode` | `mode=video` | 422 `invalid_mode` |
| `test_photos_unknown_camera_field` | `camera_id=cctv9` | 422 `unknown_camera` |
| `test_photos_idempotent` | 2× POST, `Idempotency-Key: k-1` | keduanya 200, `id` **sama**, `count(live_frames) == 1`, `vision.calls` tidak bertambah |
| `test_photos_idempotency_conflict` | key sama, `camera_id` berbeda | 409 `idempotency_conflict` |
| `test_photos_rate_limit` | 2× `monitoring` pada `now=t` dan `t+1` | kedua 429 `too_frequent`, `Retry-After: 4` |
| `test_photos_rate_limit_expired` | kedua pada `t+5` | 200 |
| `test_photos_frame_too_large` | 320 KB, `mode=monitoring` | 413 `frame_too_large` |
| `test_frames_list` | 3 frame, `limit=2` | 200, `len(items) == 2`, `next` tidak null, urut `received_at` menurun |
| `test_frames_range_too_wide` | `from`−`to` = 40 hari | 422 `range_too_wide` |
| `test_timestamp_without_offset` | `captured_at=2026-11-27T04:00:00` | 422 `invalid_timestamp` |

### 3.3 `test_store_f11.py`

| Test | Aksi | Harapan |
|---|---|---|
| `test_schema_idempotent` | `connect()` 2× | tidak ada error; `live_frames` + `idempotency_keys` ada |
| `test_purge_31_days` | frame `received_at = now-31d`, `purge_old_frames(30, now)` | 0 baris tersisa, 1 audit `frame_purged` |
| `test_keep_29_days` | `now-29d` | baris tetap ada, 0 audit baru |
| `test_purge_idempotent` | jalankan 2× | run kedua: 0 baris hilang, **0** audit baru |
| `test_purge_removes_file` | berkas di `tmp_path` | `Path(media_path).exists()` → False |
| `test_orphan_sweep` | berkas tanpa baris | berkas terhapus, 1 audit `frame_orphan_purged` |
| `test_chain_still_valid` | setelah purge | `verify_chain(conn)` → True |

### 3.4 `test_live_privacy.py`

| Test | Aksi | Harapan |
|---|---|---|
| `test_mask_applied_before_store` | 200×100, `mask=[[0,0,50,50]]`, simpan | piksel `(10,10)` = `(0,0,0)`; piksel `(60,60)` ≠ hitam |
| `test_mask_flag_recorded` | idem | `live_frames.masked == 1` |
| `test_mask_over_half_rejected` | mask 60% luas | `create_app` → `RuntimeError` |
| `test_mask_out_of_bounds` | `x+w > width` | `RuntimeError` |
| `test_no_face_model` | `import app.live`, `mode=monitoring` | `sys.modules` tidak memuat `cv2`, `mediapipe`, `onnxruntime`, `face_recognition` |
| `test_monitoring_gate_never_auto` | 100 frame `monitoring` | semua `gate == "monitoring_only"`; `count(gate='auto') == 0` |

## 4. Regresi yang tidak boleh pecah

| Cek | Perintah | Batas |
|---|---|---|
| Suite lama | `pytest kitchen-qc/tests -q -k "not live and not f11 and not ladder"` | **74 passed** |
| Suite penuh | `pytest kitchen-qc/tests -q` | 74 lama + 60 kasus baru |
| Diagram | `./render-diagrams.sh` | `gagal: 0` |
| Tanpa jaringan | `grep -rn "httpx.get\|httpx.post" kitchen-qc/tests` | hanya lewat MockTransport |
| Tanpa `sleep` | `grep -rn "time.sleep\|asyncio.sleep" kitchen-qc/tests` | kosong |

Jumlah test baru adalah **target**, bukan hasil: **46 fungsi** di §3 (6 + 27 + 7 + 6), menjadi
**60 kasus** karena `test_vectors` diparametrisasi 15 vektor. Yang mengikat: setiap baris tabel
di §3 punya test dengan nama yang sama; menambah kasus boleh, mengurangi tidak.

## 5. Definition of Done untuk F11

- [ ] 46 fungsi / 60 kasus di §3 ada dan lulus; 74 test lama tetap lulus.
- [ ] AC FR-1…FR-8 di spec induk tertaut ke minimal satu test (kolom "Menutup" di §2).
- [ ] `05-TRACEABILITY.md` §2 diperbarui: F11 `PARTIAL`/`BUILD` sesuai kenyataan.
- [ ] `docs/research/MEASURE-LIVE-T1.md` berisi 1 pengukuran nyata (`X-Camera-Latency-Ms`,
      `X-Frame-Bytes`) — tanpa ini `Q-F11-1`/`Q-F11-2` tetap terbuka dan status tidak `Verified`.
- [ ] `./render-diagrams.sh` → `gagal: 0`.
- [ ] Flag `live_monitor` terdaftar, default OFF.

## 6. Golden set F11 — ukuran frame per rung (20 kasus, ada)

F11 **tidak** punya golden set *verdict*: `monitoring` = `unassessed`, jadi tidak ada label
kebenaran yang bisa dicocokkan. Golden set yang **ada** menguji hal yang bisa salah secara
terukur: apakah angka `est_bytes` di tabel rung benar untuk foto nyata.

| Hal | Nilai |
|---|---|
| Berkas | `kitchen-qc/tests/fixtures/{real_kitchen.jpg, real.heic, real2.heic, bokeh.jpg}` |
| Kasus | **20** = 4 foto × 5 rung (`L4`, `L3`, `L2`, `L1`, `L0a`) |
| Alat | `scripts/measure_live_frame_sizes.py` → `docs/research/data/live-frame-sizes.json` |
| Metrik | `est_bytes` (= maksimum terukur) ≤ `0,30 × uplink_Bps × interval_s` |
| Ambang lulus | **5 dari 5 rung** lolos; exit code 0 |
| Determinisme | dua kali jalan menghasilkan byte identik (JPEG `optimize=True`, Pillow) |

```bash
.venv/bin/python scripts/measure_live_frame_sizes.py --check
```

Hasil 2026-11-27: `L4 87% · L3 84% · L2 75% · L1 70% · L0a 58%` — semua OK, exit 0.

Batas kejujuran: 4 foto itu **bukan** foto SPPG lapangan (2 dapur, 1 potret, 1 bokeh). Golden
set ini membuktikan tabel rung konsisten dengan foto uji, bukan dengan dapur sungguhan. Karena
itu `Q-F11-2` hanya **sebagian** terjawab; `docs/research/MEASURE-LIVE-T1.md` tetap wajib diisi
sebelum status `Verified`.

## 6.1 Golden set verdict (24 kasus — gate M1 di CI, M2 manual)

Menjawab `Q-F11-5`: boleh tidaknya frame memberi verdict. Spesifikasi lengkap + hasil:
`specs/F11-GOLDEN-VERDICT.md`.

| Hal | Nilai |
|---|---|
| Kasus | **24** = 4 foto × 6 kondisi (penuh + `L4`…`L0a`) |
| M1 (CI, tanpa API) | keputusan `precheck()` harus sama dengan resolusi penuh, fokus dihitung pada 1024 px |
| Ambang M1 | **0 menyimpang** dari 24 |
| M2 (manual, berbayar) | verdict rung = verdict penuh, confidence ratio ≥ 0,80 |
| Ambang M2 | **≥ 14/15 sama** |
| Alat | `scripts/measure_live_verdict.py [--with-vision] [--check]` |

Hasil 2026-11-27: M1 `raw` **4/24 menyimpang** (bug), M1 `canon` **0/24**, M2 **6/15 sama** →
gate M2 **GAGAL**, I11 tidak dilonggarkan. `--check` menguji M1 saja (tidak memanggil jaringan),
jadi bisa dipakai sebagai gerbang tanpa biaya.
