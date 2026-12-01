# Rencana Penutupan AT-07 — 7 Item Terbuka — 2026-11-30

Status: **Rencana (belum dikerjakan)** · Pemilik: OpenCode
Terkait: `docs/work/2026-11-30-at07-live-cctv-tile.md` (AT-07 sudah jalan di worktree `at-07`, belum merge) · `30-11-26-adopt-tickets/AT-07.md` §5/§6

## 1. Tujuan

Menutup 7 item yang belum selesai di AT-07: deteksi otomatis bahan/zona, rekaman video kontinu, kamera nyata (Q-F11-3), sudut `sink-1` + `LIVE_STORE_INTERVAL_S`, FE React, belum commit/merge, dan baseline `verify_docs.py` penuh.

## 2. Perubahan

Dokumen ini (`docs/work/2026-11-30-rencana-penutupan-at07.md`) adalah rencananya; belum ada perubahan kode. Semua pola adopt diambil dari `adopt/adopt/cctv-v2/` (LICENSE diabaikan atas perintah owner), `adopt/yolo/VisionTrack/`, dan `adopt/kitchen-gallery-cctv-repos/`. Prinsip: **tidak ada deteksi orang** (F37 tetap FLAG); deteksi bahan/zona = tiket fitur baru ber-ID sendiri + evaluator.

**Model streaming (explicit, dari `adopt/yolo/VisionTrack/`)** — kerangka yang mengikat item #2 (recorder/recording) dan #5 (FE React):

- Kamera langsung menyiarkan RTSP → **MediaMTX** (`mediamtx/mediamtx.yml`: `rtspAddress: :8554`, `hlsAddress: :8888`, `webrtcAddress: :8889`). Publisher per kamera via ffmpeg (`rtsp_publish.py`); `live.py` meneruskan WHIP (browser/HP) ke MediaMTX.
- **HLS** adalah jalur putar ke browser; **WebRTC/WHEP** adalah fallback interaktif. Tile AT-07 sendiri tetap snapshot JPEG T1 (ADR-0005) — streaming MediaMTX **bukan** pengganti snapshot, melainkan jalur gallery/recorder.
- Video direkam ke segmen di disk (`recordPath: ./recordings/%path/%Y-%m-%d_%H-%M-%S-%f_%z`, `recordPartDuration: 1s`, `recordSegmentDuration: 1h`, `recordDeleteAfter: 1d` → slot per kamera per jam, retensi 30 hari di sisi kita). Playback via galeri HTTP (Range) — bukan HLS langsung.
- Alur tier: **kamera → RTSP → MediaMTX → (HLS ke tile / segmen ke recorder)**. Item #2 = segmen recorder; item #5 = konsumsi HLS di FE.

| # | Item | Estimasi | Prasyarat |
|---|---|---|---|
| 1 | Deteksi otomatis bahan/zona + evaluator | L | Tiket fitur baru; tidak menahan AT-07 |
| 2 | Rekaman video kontinu (segmen MediaMTX + tabel `recordings`) | M (tiada UI) / L (dengan UI playback) | Disk + cron + retention policy; MediaMTX deploy |
| 3 | Kamera nyata (Q-F11-3) + validasi pilot | S–M (tergantung vendor) | Keputusan owner: berapa kamera |
| 4 | Sudut sink-1 + `LIVE_STORE_INTERVAL_S` | S | Uji lapangan dapur |
| 5 | FE React (tile HLS + gallery playback) | M | Screenshot desain; tile sudah ada di mockup; MediaMTX HLS per kamera |
| 6 | Commit + merge | S | `main` bersih (baseline 6 failed+1 error di luar F11) |
| 7 | `verify_docs.py` penuh (pytest + mermaid) | S | Baseline §3 work log AT-07 |

## 3. Bukti

Rencana ini ditulis dari membaca langsung isi `adopt/adopt/cctv-v2/`, `adopt/yolo/VisionTrack/`, dan `adopt/kitchen-gallery-cctv-repos/` pada 2026-11-30 (file dan baris yang dirujuk per item). Belum ada bukti eksekusi untuk 7 item (semua di §7 Next step). Baseline AT-07 yang sudah teruji (57 test PASS) tercatat di `docs/work/2026-11-30-at07-live-cctv-tile.md` §3 — tidak diulang di sini.

## 4. Keputusan

- **Deteksi bahan/zona terpisah dari AT-07** (tiket fitur baru, bukan F37-zona): AT-07 tidak mendeteksi apa pun; model mengukur objek di zona, bukan orang. Alternatif ditolak: deteksi person di AT-07 (melanggar batas privasi tiket).
- **Recorder tanpa UI playback dulu** (M, bukan L): playback UI = slice lanjutan. Alasan: mengunci bukti kontinu tanpa mengembang scope ke player.
- **Sudut kamera & interval simpan diputuskan owner di lapangan** (list §4 di bawah), bukan di kode. Aturan volume: ≈155 GB/kamera/30 hari pada 5 dtk/300 KB; interval 60 dtk menurunkan 12×.
- **Scan adopsi VisionTrack** (`detector.py` "rule dapur sehat", `processor.py` analytics per kelas, `recorder.py` slot MKV) dipakai sebagai pola pikir per kelas — bukan copy kode YOLO.

## 5. Open question

- `Q-F11-3` — berapa kamera pilot (1 `sink-1` vs 4 tile)? Keputusan owner; menahan item #3 (kamera nyata) dan #4 (sudut); tidak menahan #5–#7.
- `Q-F11-1` — rung default final (`LIVE_DEFAULT_RUNG=L4` usulan) menunggu uplink SPPG jam masak. Menahan klaim angka rung, bukan pengerjaan.
- `LIVE_STORE_INTERVAL_S=0` — siapa yang memanggil `POST mode=monitoring`, interval ditetapkan owner. Menahan item #4.
- `Q-F11-5` — verdict dari frame tetap dilarang; golden set deteksi bahan/zona (≥20 kasus berlabel ahli) siapa penilainya? Menahan item #1.
- **Sudut kamera sink-1** — belum diketahui apakah isi sink terlihat. Ditandai *konfirmasi*; menahan klaim monitoring SOP.

## 1. Deteksi otomatis bahan/zona + evaluator

- **Tujuan:** alarm otomatis "bahan mentah di zona larangan" (mis. daging di sink air) — bukan deteksi orang.
- **Tiket baru:** ID fitur baru (bukan F37-zona). Deskripsi: deteksi objek (daging/ayam) + zona (sink) + rasio aturan sistem (bahan AND zona). Bukan klasifikasi orang.
- **Model:** lokal bila owner setujui (P1 tetap wajib lewat adapter registry di `app/adapters/`; output tetap `AiResult` di BE) — atau gateway vision yang sudah terdaftar di `/v1/providers`. Semua inferensi tetap `AiResult` (confidence + evidence + model + prompt_version); tanpa evidence → `needs_review`.
- **Pola adopt (dicopy, bukan verbatim):**
  - `adopt/adopt/cctv-v2/ai-smart-surveillance/src/alerts.py` (`AlertManager`): ring-buffer bukti, snapshot + klip, `RuleAlert` per zona → inspirasi: **rule sistem = bahan AND zona → alert**.
  - `adopt/adopt/cctv-v2/ai-smart-surveillance/src/rules/*` + `detector.py`/`pipeline.py` + `config.yaml`: pola pipeline deteksi + config per kamera.
  - `adopt/yolo/VisionTrack/detector.py` ("rule dapur sehat: program per kamera") + `processor.py` (analytics `seen_objects` per kelas): pola berpikir per kelas.
  - `adopt/adopt/cctv-v2/ai-smart-surveillance/evaluate.py`: pola **evaluator** (sebelum janji model lulus).
- **Kode baru (minimal):**
  - `app/ml/m11_zone_ingredient.py` (baru): fungsi murni `evaluate_frame(frame, zona)` → boolean + evidence (tanpa I/O).
  - Endpoint `POST /v1/qc/live/zones/{camera_id}/evaluate` (baru, aditif) + `AiResult` (confidence + evidence + model + prompt_version).
  - Alert otomatis terhubung ke `live_alerts` (teks sistem, `mode=auto`) — menempel pada alert manual yang sudah ada, tidak ada tabel baru.
- **Test (wajib sebelum turun):**
  - `test_live_zone_ingredient_detects_sink` — fixture daging di sink → true; daging di zona aman → false; orang cuci tangan → false (tanpa interpretasi orang).
  - Evaluator: golden set ≥ 20 kasus berlabel ahli (Q-F11-5): `scripts/evaluate_zone_ingredient.py` (pola `ai-smart-surveillance/evaluate.py`) → klaim threshold ditolak bila recall/precision di bawah ambang.
- **Evidence:** perintah benchmark (pola `evaluate.py`), akurasi golden set, threshold yang dirilis ke klien. Tanpa evidence → status tetap "tidak boleh dipercaya".
- **Estimasi: L** (butuh golden set ahli ≥ 20 kasus; itu yang biasanya paling lama).

## 2. Rekaman video kontinu

- **Tujuan:** bukti kontinu per kamera untuk investigasi keracunan/insiden, di atas snapshot berkala AT-07 yang sudah ada.
- **Model streaming (eksplisit, dari `adopt/yolo/VisionTrack/`):**
  - Kamera → RTSP → **MediaMTX** (`mediamtx/mediamtx.yml`: `rtspAddress: :8554`, `hlsAddress: :8888`, `webrtcAddress: :8889`) → konsumen: HLS ke browser, segmen ke recorder.
  - Video direkam ke segmen di disk (`recordPath: ./recordings/%path/%Y-%m-%d_%H-%M-%S-%f_%z`, `recordPartDuration: 1s`, `recordSegmentDuration: 1h`, `recordDeleteAfter: 1d`) → slot per kamera per jam, retensi 30 hari di sisi kita. Playback via galeri HTTP (Range), bukan HLS bebas.
  - Alur tier: **kamera → RTSP → MediaMTX → (HLS ke tile / segmen ke recorder)**. Item #2 = sisi recorder; item #5 = sisi HLS FE.
- **Pola adopt:**
  - `adopt/adopt/cctv-v2/cctv/src/recordings/` (`api.py`, `playback.py`, `indexer.py`, `scanner.py`, `models.py`) — **pola inti**: scanner idempotent (tidak menyentuh video), `Recording` per jam per kamera, playback remux→MP4 dengan cache terbatas + Range, `month_summary` + `storage_summary` untuk kuota disk.
  - `adopt/yolo/VisionTrack/recorder.py` — slot `recordings/<path>/<YYYY-MM-DD>/<HH-MM.mkv>` via ffmpeg dari RTSP (dicopy untuk worker ARQ).
  - `adopt/kitchen-gallery-cctv-repos/media-manager/` (`app/*` + migrations + worker) — pola worker + migrasi tabel.
- **Keputusan arsitektur:**
  - **Tanpa UI playback di slice ini** (estimasi M): job ARQ + tabel `recordings` + purge 30 hari + endpoint `GET /v1/recordings` saja. Playback UI = slice lanjutan (L).
  - Batas: **1 kamera dulu**; 4 tile menunggu throughput disk terukur.
  - Rate limit: 1 proses recorder per kamera; jadwal via cron/ARQ (sudah ada `workers/`), bukan framework baru.
  - MediaMTX di-deploy di server (config `mediamtx.yml` dicopy ke `deploy/mediamtx.yml` dengan port dari atas).
- **Kode baru:** `app/workers/recorder.py` (ARQ job), tabel `recordings` di `store.py`, endpoint `GET /v1/qc/live/recordings` (daftar + `storage_summary`), `deploy/mediamtx.yml` (copy config adopt).
- **Test:** `test_live_recording_lists_and_storage` — rekaman terlihat, ca 30 hari terpurge, disk penuh tidak menggagalkan galeri snapshot.
- **Estimasi: M** (tiada UI) / **L** (dengan UI playback). Volume kasar ≈ 155 GB/kamera/30 hari pada snapshot 5 dtk/300 KB (sudah dicatat di AT-07).

## 3. Kamera nyata (Q-F11-3) + validasi pilot

- **Tujuan:** ganti stub test dengan kamera nyata untuk validasi pilot.
- **Pola adopt:**
  - `adopt/adopt/cctv-v2/cctv/src/cameras/` (`live.py` `camera_status`, `api.py` `status` per kamera, `models.py` `Camera`) — pola: status per kamera (`ready/standby/unavailable/not_configured`, reader, track) → inspirasi untuk `GET /v1/qc/live/{id}.jpg` yang sudah punya state jujur (live/usang/offline).
  - `adopt/adopt/cctv-v2/cctv/src/core/paths.py` (`SafePath`/anti traversal) — memperkuat `valid_camera_id` yang sudah ada.
- **Keputusan owner yang dibutuhkan:** 1 kamera dulu (dipilih `sink-1`) atau 4 tile sekaligus. Sistem sudah mendukung per kamera; pilot 1 kamera cukup untuk validasi.
- **Yang dikerjakan:** `QC_CAMERAS` diisi URL nyata via env; uji `GET .../{id}.jpg` (200, magic bytes, `X-Frame-Bytes`); latency `X-Camera-Latency-Ms` terhadap `LIVE_CAMERA_TIMEOUT_S`; tanpa hardcode URL di kode (tinggal env).
- **Test pilot:** `test_live_pilot_camera_snapshot` (manual + `curl`) — buktikan 200 + JPEG + header; screenshot tile di mockup.
- **Estimasi: S–M** (tergantung vendor kamera; tanpa akses fisik, tetap stub saja).

## 4. Sudut sink-1 + `LIVE_STORE_INTERVAL_S`

- **Tujuan:** pastikan kamera memang melihat isi sink (prop memenuhi syarat privasi + monitoring); tetapkan interval simpan agar momen pelanggaran tidak hilang, volume tetap terkendali.
- **Pola adopt:** `adopt/adopt/cctv-v2/cctv/src/recordings/scanner.py` + `live.py` `current_slot_dir(camera, now)` — pola slot per kamera per jam. Tidak ada yang perlu dipindah ke kode; yang dipakai adalah **metodologi**: uji lapang per kamera.
- **Daftar periksa lapangan (owner/dapur):**
  1. Pasang kamera `sink-1` menghadap isi sink (bukti: screenshot tile dilihat pengawas).
  2. Simpan 1 frame uji daging di sink → apakah daging terlihat dan bisa dinilai pengawas dari gambar tile? (bukan diklaim sistem)
  3. Tetapkan `LIVE_STORE_INTERVAL_S` (volume ≈ 155 GB/kamera/30 hari pada 5 dtk/300 KB — kalau interval 60 dtk, volume turun 12×).
  4. Catat di `docs/work/2026-11-30-at07-live-cctv-tile.md` §5 (open question) — tanggal + angka.
- **Test:** `curl` + screenshot; tidak ada test baru (verifikasi manual).
- **Estimasi: S** (lapangan, tanpa kode).

## 5. FE React (`frontend/`)

- **Tujuan:** tile + galeri + alert di aplikasi React (dapur/owner), memakai flag `live_monitor`.
- **Pola adopt:**
  - UI React/Vite: `adopt/adopt/cctv-v2/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection/frontend/src/` (pola tile grid + polling 10 dtk di `useCctvDashboard` — **dicopy sebagai pola**, bukan verbatim; tanpa mode deteksi person).
  - Galeri: `adopt/kitchen-gallery-cctv-repos/CCTV_Footage_Intelligence-/frontend/app.js` (`monitoringCameras`, `monitoringReports`, arsip) — pola galeri per kamera.
  - Backend `media-manager/app/*` + migrasi — hanya pola worker, tidak dicopy.
- **Yang dikerjakan:**
  - `frontend/dapur/src/LiveMonitor.tsx` (baru): kirim `useLiveTile` (pola polling sequential + age text) + **HLS player** (`useHlsTile` via HlsPlayer yang sama seperti `packages/cctv/HlsPlayer.tsx` yang sudah ada) untuk jalur streaming MediaMTX; pakai flag `live_monitor`; pakai `LiveAlertForm` (textarea → POST alerts). Lazy `import()` agar OFF = 0 byte (pola `app.js` mockup).
  - `frontend/owner/src/CctvPage.tsx`: ganti placeholder HLS ke tile HLS yang sama (bukan snapshot saja).
  - Label `Pemantauan — bukan bukti QC` di semua state (kontrak tile).
  - Streaming MediaMTX: HLS per kamera (`:8888`/`<path>`), WHEP dengan RTSP path per kamera; tile snapshot tetap polling JPEG untuk galeri.
- **Model streaming (eksplisit, dari `adopt/yolo/VisionTrack/`):** lihat §2 (kerangka kamera → RTSP → MediaMTX → (HLS ke tile / segmen ke recorder)). FE React mengonsumsi HLS; recorder mengonsumsi segmen. Keduanya dari satu MediaMTX yang sama.
- **Test:** kontrak file seperti `test_prototype_contracts.py` (pola `data-flag-toggle` ↔ toggle ↔ lazy `import()`). Runner: `node --input-type=module` sudah ada; Vitest bila ditambahkan harus dicatat di Open Questions.
- **Estimasi: M.**

## 6. Commit + merge

- **Tujuan:** masukkan AT-07 yang teruji (57 test PASS) ke `main`.
- **Langkah:**
  1. Baseline `main` saat ini: 6 failed + 1 error (pre-existing, di luar F11: `test_01_menu_plan_unverified` ×2, `test_provider_free_models` ×2, `test_providers_registry`, `test_menu_plans_generate_10_hari`) — jangan diubah; catat sebagai baseline.
  2. Commit di worktree `at-07` (branch `at-07`), `git add` per file — bukan `git add -A` (hindari `assets/` 753 MB).
  3. Merge ke `main` via PR; CI (bila ada) / manual: ulangi perintah baseline §3 work log AT-07 di `main` — jumlah test lama tidak boleh berubah, test baru muncul di `--collect-only`.
  4. `docs/05-TRACEABILITY.md` sudah diperbarui di worktree; pastikan diff tidak mengubah label status F11/F37/F40 (sudah dicek: ketiga-tiganya tetap).
- **Estimasi: S.**

## 7. `verify_docs.py` penuh (pytest + mermaid)

- **Tujuan:** gate penuh lolos sebelum dinyatakan selesai resmi.
- **Langkah:**
  1. `python3 scripts/verify_docs.py` (tanpa --fast) di worktree `at-07` — run pytest penuh + render mermaid (`gagal: 0`).
  2. Bila gagal hanya karena 6 failed + 1 error pre-existing di main (§6), catat sebagai tidak berubah; bila muncul kegagalan baru di file AT-07, perbaiki sebelum merge.
  3. `assets/` 753 MB tidak ada di worktree → `test_golden_f01` gagal karena fixture foto absen, bukan logika. Di `main` (folder induk) ulangi; di worktree cukup catat sebagai peninggalan.
- **Estimasi: S.**

## 6. Yang dilewati

- **WebRTC/HLS untuk tile**: tidak dikerjakan — T1 snapshot JPEG per ADR-0005; MJPEG burst ≤ `LIVE_MJPEG_MAX_S` dipertahankan. Dampak: tidak ada streaming low-latency; tile refresh 10 dtk cukup untuk monitoring berkala.
- **Deteksi person/skor kru** (dari VisionTrack `detector.py` "rule dapur sehat"): tidak dikerjakan — out of scope AT-07 dan F37 tetap FLAG. Dampak: tidak ada penilaian orang di sistem; kepatuhan tetap dinilai manusia dari gambar.
- **Deteksi bahan/zona otomatis hari ini**: tidak dikerjakan — tiket baru + golden set ≥20 kasus (item #1). Dampak: SOP ditegakkan manual lewat alert teks; momen di antara refresh bisa terlewat.
- **Kamera nyata tanpa uji lapangan**: tidak dikerjakan — item #3/#4 menunggu keputusan owner. Dampak: klaim "kamera bekerja" tetap OPEN-QUESTION sampai pilot.
- **Baseline penuh `verify_docs.py` (tanpa --fast)**: belum dijalankan di sini; baseline 6 failed+1 error di main dicatat §3 AT-07. Dampak: belum bisa dinyatakan selesai resmi sampai gate penuh dijalankan.

## 7. Next step

- [ ] Item #4 (sudut `sink-1` + `LIVE_STORE_INTERVAL_S` dip memutuskan owner di lapangan).
- [ ] Item #3 (kamera nyata pilot, 1 kamera).
- [ ] Item #5 (FE React dari mockup).
- [ ] Item #2 (recorder kontinu tanpa UI).
- [ ] Item #6 (commit + merge ke `main`).
- [ ] Item #7 (`verify_docs.py` penuh).
- [ ] Item #1 (tiket deteksi bahan/zona + evaluator).

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Tile snapshot & state jujur | `test_live_tile_fe.py::test_live_offline_shows_last_seen`, `test_live_tile_fe.py::test_live_tile_stale_not_marked_live` | Kamera mati diam-diam dikira live → dapur tanpa pengawasan zona cuci |
| Galeri frame per kamera | `test_live_gallery.py::test_live_gallery_order_and_pagination`, `test_live_gallery.py::test_live_gallery_empty_is_not_error` | Investigasi keracunan gagal; kosong dikira tidak ada pelanggaran |
| Alert manual SOP | `test_live_backend.py::test_live_manual_alert_sop_cuci_daging` | Pelanggaran SOP (daging di sink) tidak tercatat / tidak bisa diaudit |
| Deteksi bahan/zona (tiket baru) | (belum ada — golden set ahli ≥20 kasus) | False positive/negative; kegagalan senyap bukan ditegakkan |
| Recorder kontinu | (belum ada — `test_live_recording_lists_and_storage` rencana) | Bukti insiden hilang; disk penuh menggagalkan galeri |

## Urutan pengerjaan

| Urutan | Item | Alasan |
|---|---|---|
| 1 | #4 sudut + interval (lapangan) | Tanpa sudut yang benar, #3 pilot tidak berarti |
| 2 | #3 kamera nyata pilot | Membuktikan Q-F11-3 |
| 3 | #5 FE React | Tile sudah teruji di mockup; naikkan ke aplikasi nyata |
| 4 | #2 recorder kontinu (tanpa UI) | Menopang investigasi insiden |
| 5 | #6 commit + merge | Mengunci yang sudah jadi |
| 6 | #7 `verify_docs.py` penuh | Gate resmi selesai |
| 7 | #1 deteksi bahan/zona + evaluator | Terakhir; butuh golden set ahli (L) dan tidak menahan AT-07 |

Catatan privasi (bergerak dari atas ke bawah): tidak ada item yang menambah deteksi/penilaian orang. Deteksi bahan/zona (#1) mengukur Objek di zona, bukan orang; evaluator-nya bertugas membuktikan kegagalan senyap tidak terjadi.
