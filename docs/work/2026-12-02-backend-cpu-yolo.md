# Backend CPU: YOLO + plate + compliance worker + klasifikasi dapur — 2026-12-02

Status: **Selesai** · Pemilik: agen (perintah owner: integrasikan ke backend, target CPU)
Terkait: `app/adapters/{yolo_detector,plate_classifier}` · `app/workers/tasks.compliance_job` · `POST /v1/qc/photos/classify-plate` · FE dapur klasifikasi

## 1. Tujuan

Integrasikan 8 fitur adopt ke backend dengan target CPU only: YOLO detector (cache model + device cpu), klasifikasi piring Q1-Q4 (heuristik -> weight), worker compliance CPU (sampling + YOLO + plate -> digest), endpoint klasifikasi + tombol dapur.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `app/adapters/yolo_detector.py` | Cache model 1x (`_MODEL`), `device="cpu"`, `imgsz=640`, `OMP/OPENBLAS=4`, `torch.set_num_threads(4)` |
| `app/adapters/plate_classifier.py` | Baru: `classify_plate` CPU (detector COCO + heuristik area Q; `DISH/TRAY_CLASSIFIER_PT` opsional tahap 2) |
| `app/workers/tasks.py` | `compliance_job` baru: baca video s3/lokal → sampling 3 frame → YOLO + plate → tulis `compliance_results`; terdaftar di `settings.py` |
| `app/api.py` | `POST /v1/qc/photos/classify-plate` (413/415/503 jujur) |
| `frontend/dapur` | `classifyPlate` (api.js+api.ts) + tombol Klasifikasi piring + output Q |
| `kitchen-qc/tests/test_backend_cpu_yolo.py` | Baru: 4 test kontrak CPU |

Tidak diubah: MediaMTX yml, QC_CAMERAS, skema compliance (sudah ada).

## 3. Bukti

```bash
curl /v1/qc/photos/classify-plate → 200 {kelas, q_estimate, basis} (foto nota asli, CPU)
worker compliance_job(video sintetis) → digest {ringkasan, q_rata, basis yolo_cpu+plate_heuristik}
pytest test_backend_cpu_yolo + test_dapur_video_digest → 6 passed
tsc dapur → bersih
```

## 4. Keputusan

- **CPU only, thread 4.** Alasan: perintah owner target CPU; CUDA ada tapi tidak dipakai (16 core/31GB cukup; YOLOv8n ~14ms/frame).
- **Heuristik area tahap 1.** Alasan: weight dish/tray tidak ada di clone; klasifikasi nyata menunggu weight (DISH_CLASSIFIER_PT env siap).
- **Sampling 3 frame.** Alasan: video 10-30 dtk cukup untuk digest; full-frame = lambat di CPU.

## 5. Open question

- `Q-VID-1` TERJAWAB sebagian: worker kini isi digest; tersisa weight dish/tray asli.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- Uji video dapur nyata (worker diuji video sintetis; kamera dapur belum ada).
- Weight dish/tray asli belum ada (env disiapkan).
- Full pytest + verify_docs tidak dijalankan.

## 7. Next step

- [x] CPU lock + plate + worker + endpoint + tombol + 6 test
- [ ] Unduh/pasang weight dish/tray bila tersedia
- [ ] Uji klip dapur nyata end-to-end

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| YOLO CPU + plate + worker | `test_backend_cpu_yolo.py` (4 passed) | GPU dipakai diam-diam / OOM; digest kosong lagi |
| Klasifikasi dapur | `classifyPlate` + tsc bersih | Dapur salah baca sisa piring |
