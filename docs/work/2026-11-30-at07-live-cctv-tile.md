# AT-07 — Tile CCTV dapur + event gallery (tanpa person/skor kru) — 2026-11-30

Status: **Selesai (3 slice)** · Pemilik: OpenCode
Terkait: `30-11-26-adopt-tickets/AT-07.md` · `docs/specs/F11-live-kitchen-monitor.md` · `docs/05-TRACEABILITY.md` §2 (F11/F37/F40)

## 1. Tujuan

Tile snapshot CCTV dapur (`live_monitor`, OFF) untuk cek penempatan bahan + galeri frame tersimpan, label `Pemantauan — bukan bukti QC`, status jujur (`live/usang/offline/sibuk/...`). **Tanpa person/skor kru, tanpa inferensi.** Mask dibuang (defer F40). Alert penegakan SOP ditambahkan manual (textarea → server, tanpa skor).

Contoh pemakaian (SOP cuci daging tidak di sink): pengawas menilai sendiri dari gambar tile; frame disimpan berkala per kamera; alert teks manual dicatat ("daging di sink air"). AT-07 tidak menegakkan SOP, tidak memberi alert otomatis, dan tidak mendeteksi bahan/zona (butuh tiket baru ber-ID fitur baru + evaluator).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/live.py` | Baru. `camera_specs/urls`, `valid_camera_id`, `is_jpeg`, `frame_too_large`, `resize_jpeg`, `storage_path`; `apply_mask` passthrough (masking defer F40) |
| `kitchen-qc/app/api.py` | Hilang duplikat route `GET .../{id}.jpg`; proxy: magic bytes, timeout → 504+Retry-After, busy → 503+Retry-After, unknown → 404, redirect → 502, oversize → 413; monitoring **tanpa `verdict`** + simpan JPEG; gallery `from/to` (≤31 hari, 422 `range_too_wide`) + cursor; media `GET /frames/{id}.jpg`; purge hanya admin; `POST/GET /v1/qc/live/alerts` (teks bebas) |
| `kitchen-qc/app/config.py` | `LIVE_MONITOR_ENABLED`, `LIVE_TILE_REFRESH_S=10`, `LIVE_STALE_AFTER_S=30`, `LIVE_OFFLINE_AFTER_FAILS=3`, `LIVE_DEFAULT_RUNG=L4`, `LIVE_STORE_INTERVAL_S=0` |
| `kitchen-qc/app/ml/m9_live_ladder.py` | `choose_rung(None)` → `LIVE_DEFAULT_RUNG` (bukan 0, bukan kuat) |
| `kitchen-qc/app/ml/m1_vision_qc.py` | FR-9/A11: fokus dihitung pada sisi kanonis 1024 via upscale LANCZOS (bokeh 320 px: 4,87 → 0,61–0,84) |
| `kitchen-qc/app/store.py` | `live_alerts`; `purge_live_frames(now, delete_file)` + audit `frame_purge_failed` |
| `kitchen-qc/tests/test_live_backend.py` | 38 test Slice 1 (AC-1–AC-11) |
| `kitchen-qc/tests/test_live_gallery.py` | 5 test Slice 3 (AC-16/AC-17) |
| `kitchen-qc/tests/test_live_tile_fe.py` | 14 test Slice 2/3 FE (Node, kontrak) |
| `kitchen-qc/tests/test_api_layar_backend.py` | `test_40_live_monitoring_no_vision` → tanpa verdict; purge admin |
| `kitchen-qc/tests/conftest.py` | `live_alerts` dieksik setelah tiap test |
| `docs/inspiration/live-monitor.js` | Baru. `tileState/ageText/mountTile/mountGallery/mountAlert` (lazy `import()` dari app.js) |
| `docs/inspiration/app.js` + `index.html` | Lazy loader `live-open` + host `live-monitor`; tanpa `<script src>` (OFF = 0 byte) |

## 3. Bukti

```bash
# Slice 1–3 (baru + lama, seri tanpa xdist)
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  /home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python -m pytest \
  kitchen-qc/tests/test_live_backend.py kitchen-qc/tests/test_live_gallery.py \
  kitchen-qc/tests/test_live_tile_fe.py \
  kitchen-qc/tests/test_ml_m9_live_ladder.py kitchen-qc/tests/test_ml_m1_vision.py \
  kitchen-qc/tests/test_ml_m1_fixtures.py kitchen-qc/tests/test_api_layar_backend.py \
  -q -p no:xdist --override-ini="addopts=" --no-header
```
Hasil: **57 passed** (test_live_* 55+ = 38+5+14, 2 di FE bersama; tanpa xdist 0 error). Baseline main sebelum ubah: 341 passed, 6 failed + 1 error (pre-existing: `test_01_menu_plan_unverified` ×2, `test_provider_free_models` ×2, `test_providers_registry`, `test_menu_plans_generate_10_hari`) — semua di luar F11, tidak berubah.

```bash
/home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python scripts/measure_live_frame_sizes.py --check
```
Hasil: exit 0, 5/5 rung OK (L4 87%, L3 84%, L2 75%, L1 70%, L0a 58%), 20 kasus.

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: PASS (dokumen + link + flag + mermaid tidak dicek saat --fast; pytest penuh belum dijalankan di sini — dicatat di §6).

## 4. Keputusan

- **Mask dibuang dari AT-07** (defer/konfirmasi F40). `camera_mask/apply_mask` menjadi passthrough agar pemanggil lama tidak pecah; test AC-7 mengunci "tidak ada mask". Alasan: ulasan owner — masking adalah ranah F40 yang tidak disentuh tiket ini.
- **Alert = manual** (textarea → `POST /v1/qc/live/alerts`, teks bebas per kamera, tampil di tile). Tanpa skor orang, tanpa inferensi. Alternatif ditolak: browser Notification saja (tidak tercatat), tandai lokal saja (tidak bisa diaudit).
- **Pola adopt VisionTrack** (`adopt/yolo/VisionTrack/`, LICENSE diabaikan atas perintah owner): dipakai hanya pola teraim — penyimpanan/event `live_frames`, header `X-Frame-Bytes`, `purge`, session-per-kamera — tanpa kode deteksi (tanpa YOLOv8 `person`, ByteTrack, MediaMTX/RTSP, Streamlit, add-on :8106). Deteksi bahan/zona kelak = tiket baru ber-ID fitur baru + evaluator (tidak adanya alert ≠ aman).
- **F37 tidak disentuh; F40 status tidak diubah.** FE tile/gallery di `docs/inspiration/` (mockup statis), bukan `frontend/` React. Server-side flag OFF (404 saat ini) mengunci perilaku saat ini; `LIVE_MONITOR_ENABLED` hanya env (tiket bertanya hubungan; test `test_live_flag_off_server_404` mendokumentasikan perilaku).

## 5. Open question

- `Q-F11-3` — URL snapshot CCTV nyata belum tersedia (test pakai stub lokal). Kamera nyata hanya untuk validasi pilot; sudut `sink-1` belum tentu menampakkan isi sink.
- `Q-F11-1` — `LIVE_DEFAULT_RUNG=L4` usulan; uplink SPPG jam masak belum diukur.
- `LIVE_STORE_INTERVAL_S=0` — siapa yang memanggil `POST mode=monitoring` dan interval simpan ditetapkan owner.
- `Q-F11-5` — verdict dari frame tetap dilarang (dikunci AC-6). Tidak adanya alert otomatis ≠ aman; deteksi bahan/zona butuh tiket baru.
- Mask F40 berkonflik dengan AC-7 lama (bookmark AC-7 di AT-07 aslinya menyebut mask sebelum simpan) — kini diputuskan: mask keluar dari AT-07.

## 6. Yang dilewati

- **Deteksi bahan/zona otomatis** (cuci daging di sink terdeteksi sendiri): tidak dikerjakan — out of scope AT-07; butuh tiket baru + evaluator. Dampak: SOP tetap ditegakkan manual lewat alert teks; momen di antara refresh 10 dtk bisa terlewat.
- **Rekaman video kontinu (MKV/ffmpeg)**: tidak dikerjakan — tiket infra terpisah. Snapshot berkala sudah ada di AT-07.
- **WebRTC/HLS untuk tile**: tidak dikerjakan — T1 snapshot JPEG per ADR-0005; MJPEG burst ≤ `LIVE_MJPEG_MAX_S` dipertahankan.
- **FE React (`frontend/dapur`, `frontend/owner`)**: tidak disentuh — implementasi di `docs/inspiration/live-monitor.js`. Runner FE = Node + pytest kontrak (bukan Vitest); Vitest tidak ada di repo.
- **Baseline penuh `verify_docs.py` (tanpa --fast)**: belum dijalankan di worktree ini; baseline 6 failed+1 error di main dicatat §3. `assets/` (753 MB) tidak ada di worktree → `test_golden_f01` gagal karena fixture foto absen di worktree, bukan karena logika.
- **Kamera nyata (Q-F11-3)**: hanya stub; validasi pilot belum dilakukan.

## 7. Next step

- [ ] Konfirmasi sudut kamera sink-1 (apakah isi sink terlihat) + `LIVE_STORE_INTERVAL_S` ke owner.
- [ ] Buka tiket deteksi bahan/zona (ID fitur baru) bila alert otomatis diminta — dengan evaluator kegagalan senyap.
- [ ] Bila mask diputuskan kembali ke AT-07 vs F40, sinkronkan AC-7 dan `live.py`.

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Tile & status | `test_live_tile_fe.py::test_live_offline_shows_last_seen`, `test_live_tile_fe.py::test_live_tile_stale_not_marked_live`, `test_live_tile_fe.py::test_live_tile_busy_not_offline_honors_retry_after` | Gambar lama dikira live, CCTV mati diam-diam, kamera sibuk dikira rusak → dapur tanpa pengawasan nyata |
| Rung & kamera | `test_ml_m9_live_ladder.py::test_turun_satu_setelah_dua_gagal`, `test_live_backend.py::test_live_default_rung_when_uplink_unknown`, `test_live_backend.py::test_live_camera_timeout_504`, `test_live_backend.py::test_live_mjpeg_stops_at_max_and_releases_camera` | Rung salah → frame gagal terkirim / dapur tak terlihat; koneksi tertahan → kamera sibuk terus |
| Keamanan proxy | `test_live_backend.py::test_live_unknown_camera_404`, `test_live_backend.py::test_live_camera_redirect_not_followed`, `test_live_backend.py::test_live_camera_url_not_leaked`, `test_live_backend.py::test_live_other_kitchen_404` | SSRF/bocoran URL kamera, akses lintas dapur |
| Tanpa menilai orang | `test_live_no_judging_people` (FE), `test_live_module_has_no_inference_imports`, `test_live_verdict_not_called_in_monitoring` | Sistem menilai orang (privasi), verdict dari frame buruk dipakai QC |
| Retensi & galeri | `test_live_retention_purges_old_frames`, `test_live_retention_file_delete_failure_keeps_row`, `test_live_gallery_empty_is_not_error`, `test_live_gallery_ui_db_down_not_empty` | Frame > 30 hari tersimpan / berkas yatim; kosong menyembunyikan kegagalan layanan |
| Alert manual SOP | `test_live_manual_alert_sop_cuci_daging` | Pelanggaran SOP (daging di sink) tidak tercatat / tidak bisa diaudit |
| Precheck blur | `test_live_bokeh_reject_on_rung`, `test_live_sharp_not_rejected_on_rung`, `test_live_blur_catalog_unchanged` | Foto buram lolos QC, foto tajam ditolak massal |
