# AT-07 DONE dengan YOLO + MediaMTX (pola VisionTrack) + integrasi owner — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner sesi 2026-12-02)
Terkait: `app/adapters/yolo_detector.py` · `app/workers/cctv_worker.py` · `GET /v1/cameras` · `GET /v1/cctv/alerts` · `frontend/owner/src/CctvPage.tsx`

## 1. Tujuan

Bangun AT-07 DONE versi YOLO + MediaMTX mengikuti `adopt/yolo/VisionTrack/*` (detector, database, camera, mediamtx) lalu integrasikan ke `frontend/owner` (panel Alert YOLO di halaman CCTV). Lisensi: VisionTrack tanpa file LICENSE → pola ditulis ulang, bukan salinan verbatim (sesuai aturan adopt).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/adapters/yolo_detector.py` | Baru: `detect_frame(bytes)` — lazy import ultralytics, `model.track(persist, bytetrack.yaml)`, return deteksi + performance; tanpa ultralytics → `RuntimeError("ultralytics_belum_terinstal")` jujur |
| `kitchen-qc/app/workers/cctv_worker.py` | Baru: `run_once(conn, camera, frame)` (detect → `save_cctv_alert` dedup → sinyal batch opsional) + `main()` loop snapshot QC_CAMERAS tiap `CCTV_POLL_S` |
| `kitchen-qc/app/store.py` | `ALTER alerts ADD alert TEXT` (DB lama); `save_cctv_alert` (dedup_key sama → None), `list_cctv_alerts`, `list_cameras` |
| `kitchen-qc/app/api.py` | `GET /v1/cameras` + `GET /v1/cctv/alerts` (503 db_unavailable, bukan 500) |
| `kitchen-qc/migrations/0006-cctv-cameras-alerts.sql` | Baru: tabel cameras + alerts idempoten |
| `frontend/owner/src/CctvPage.tsx` | Panel "Alert YOLO" di bawah galeri: fetch `/v1/cctv/alerts?camera_id=cctv1`, empty state + error + badge advisory |
| `kitchen-qc/tests/test_cctv_yolo_mediamtx.py` | Baru: 4 test kontrak (endpoint, store dedup, panel owner, file ada) |

Tidak diubah: `infra/mediamtx/mediamtx.yml` (sudah cocok: 8554/8888/8889), `app/live.py` (snapshot path tetap), test lama AT-07.

## 3. Bukti

```bash
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  OTEL_SDK_DISABLED=true .venv/bin/python -m pytest kitchen-qc/tests/test_cctv_yolo_mediamtx.py \
  kitchen-qc/tests/test_live_backend.py -q -p no:cacheprovider
```
Hasil: 42 passed.

```bash
curl /v1/cameras → 200 {'cameras': []}; /v1/cctv/alerts → 200 {'items': []}
```
Hasil: keduanya 200 via TestClient (setelah ALTER alert).

```bash
cd frontend/owner && npx tsc --noEmit --skipLibCheck --declaration false 2>&1 | grep CctvPage
```
Hasil: kosong (bersih).

## 4. Keputusan

- **Worker terpisah, bukan di FastAPI.** Alasan: pola VisionTrack (`detect.py` proses sendiri); torch di request process = latency + OOM. Worker tulis alert → API hanya baca.
- **Alert masuk sinyal batch opsional.** Alasan: CCTV-02/06 butuh alert terlihat di sinyal; `batch_id` dari kamera bila dipetakan, tanpa tabel kedua.
- **YOLO via adapter + lazy import.** Alasan: aturan P1 baru (adapter wajib); backend tetap start tanpa torch/ultralytics (test S3/lokal tidak butuh GPU).
- **MediaMTX config tidak diubah.** Alasan: `infra/mediamtx/mediamtx.yml` sudah 8554/8888/8889 + record; VisionTrack `mediamtx.yml` hanya referensi.

## 5. Open question

- `Q-CCTV-1` — `yolov8n.pt` auto-download ultralytics (±6MB) vs vendor weight resmi? Kini lazy (download saat worker pertama jalan). Penentu: owner infra (boleh unduh saat runtime?).
- `Q-CCTV-2` — Pemetaan camera_id → batch_id/sppg untuk sinyal otomatis? Kini sinyal hanya bila `batch_id` diberikan. Penentu: owner operasional.
- `Q-CCTV-3` — Model PPE dapur khusus (penutup kepala/masker) vs COCO person generik? Kini taksonomi label + alert teks. Penentu: ahli K3.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Worker belum dijalankan end-to-end dengan kamera nyata (tanpa QC_CAMERAS berisi URL; smoke pakai frame statis menunggu).
- `ultralytics`/`torch` belum diinstal di venv (adapter lazy; test kontrak file-based, bukan inferensi nyata).
- MediaMTX binary VisionTrack (`mediamtx-linux/`) tidak dipakai; yang dipakai `infra/mediamtx/mediamtx.yml` repo.
- Full pytest + `verify_docs.py` tidak dijalankan (hanya file terkait).

## 7. Next step

- [x] Adapter + worker + endpoint + panel owner + 42 test hijau
- [ ] Isi `QC_CAMERAS` + jalankan worker (`python -m app.workers.cctv_worker`) bila kamera siap
- [ ] Putuskan Q-CCTV-1/2/3 (weight, mapping batch, model PPE)
- [ ] Smoke `videos/cctv_test.mp4` VisionTrack tanpa kamera nyata

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Deteksi YOLO + alert (`yolo_detector` + worker + store) | `test_cctv_yolo_mediamtx.py` (4 passed) | Alert ganda (dedup jebol) atau worker crash mematikan API (bila tidak terpisah) |
| Endpoint kamera/alert | curl 200 di §3 | Tile owner kosong; galeri tanpa konteks deteksi |
| Panel Alert YOLO owner | `test_cctv_owner_panel_wired` + tsc bersih | Owner buta deteksi; hanya lihat stream mentah |
