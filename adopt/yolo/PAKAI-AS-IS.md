# Dua repo YOLO yang dipakai apa adanya — penjelasan

Tanggal: 2026-11-28 · Dipakai **as-is** (termasuk `.pt` dan Streamlit/Gradio),
sesuai instruksi owner. Belum diuji jalan — build di bawah belum dijalankan.

## 1. VisionTrack (`oloyedev/VisionTrack`)

- **Kenapa ini:** dari 25 repo, satu-satunya dengan **PostgreSQL** (`psycopg`, env
  `DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD`). Pola RTSP + ByteTrack + simpan sesi
  per objek cocok untuk F11 live ladder.
- **Kenapa apa adanya:** `.pt` lokal (`yolov8n.pt`) + Streamlit sekarang legal (P1 baru,
  ADR-0013: model lokal boleh bila owner menyetujui). Tidak dimodifikasi.
- **Docker:** `adopt/yolo/VisionTrack/Dockerfile` → service `visiontrack` di
  `adopt/docker-compose.addons.yml`, port host **8106 → 8501**, DB = postgres mealqc
  (internal `postgres:5432`, host `5434`).
- **Belum terbukti:** image belum di-build; `videos/cctv_test.mp4` sudah ada untuk uji
  tanpa kamera asli.

## 2. kitchen-monitoring (`hoanghapham/kitchen-monitoring`)

- **Kenapa ini:** satu-satunya dari 25 yang punya **Docker valid** (Dockerfile upstream +
  `uv.lock`). Klasifikasi piring `empty / not_empty / kakigori` paling dekat ke
  Q1–Q4 di `m1.precheck`. Gradio dipakai apa adanya.
- **Docker:** upstream `docker/Dockerfile` dipakai sebagai `Dockerfile.local` → service
  `kitchen-monitoring`, port host **8107 → 8000**.
- **Belum terbukti:** folder `models/*.pt` upstream belum ada di clone (perlu unduh dari
  release repo); tanpa itu inferensi gagal walau container jalan. Image belum di-build.

## 3. Yang tidak dipakai

| Repo | Alasan |
|---|---|
| SafeVision-AI | compose kosong + frontend React kedua (= stack baru terlarang §3) |
| YOLOv8-CCTV-Analytics | SQLite vs PostgreSQL wajib |
| KitchenGuard-AI | repo kosong (0 commit) |

## 4. Lisensi

Semua repo: `?` (tidak ada lisensi eksplisit di GitHub API) — aman untuk **dipakai as-is
lokal/demo**, belum layak untuk kopian kode ke repo utama/perilisan sebelum lisensi jelas.
Kecuali repo MIT, jangan salin kode; cukup jalankan containernya.

## 5. Perintah

```bash
docker compose -f docker-compose.yml -f adopt/docker-compose.addons.yml --profile addons \
  up -d --build visiontrack kitchen-monitoring
docker compose -f docker-compose.yml -f adopt/docker-compose.addons.yml --profile addons ps
# VisionTrack UI:  http://localhost:8106
# kitchen UI:      http://localhost:8107
```
