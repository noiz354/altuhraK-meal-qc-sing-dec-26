# 25 Repo YOLO Kitchen / PPE / CCTV — Adopsi Meal QC

Sumber list: dari user (tempel utuh di bawah). Lisensi dicek via GitHub API
(`GET /repos/{owner}/{name}` → `license.spdx_id`, `?` = tidak ada lisensi
yang dinyatakan GitHub). Kategori A = dapur langsung, B = CCTV/tracking,
C = PPE generik. Detail inspeksi top-5: `adopt/yolo/REVIEW.md`.

## Daftar sumber (utuh dari user)

A: BigSmokeweb/KitchenGuard-AI, rudramdindorkar/Real-Time-Kitchen-Hygiene-and-Safety-Monitoring-Using-YOLO11-and-TensorRT-on-NVIDIA-Jetson-Nano, SabrySalah/ppe-compliance-detection-restaurants-, mh-masum6875/food-hygiene-vision, karankhandelwal399-sudo/FoodVerse-AI, HafizulIkram/PPE-Detection-System-in-Food-Industry-YOLO, Rextuscano611/canteen-hygiene-detection, hoanghapham/kitchen-monitoring

B: oloyedev/VisionTrack, saadkhan2003/CCTV_Video_Anomaly_Detection, thiziri-arour/vision-tracking-project, leosanjit10/YOLOv8-CCTV-Analytics-System, Kimhyeonjung06/realtime-object-detection-tracking-app, mlihgenel/multi-camera-tracking, jitendradoriya66/cctv-person-detector-ai, asif3252/real-world-cctv-anomaly-detection, Nikitha4414/Vision-Based-Object-Detection-Tracking

C: The-Harsh-Vardhan/PPE-Safety-Compliance-Detection-System, Utkarshsomvanshi45/SafeVision-AI, Abdelrahman-cs19/ppe-safety-detection, Hishammagdi/real-time-ppe-detection, bashar-11/PPE-Detection.yolov11, KristinZQ/safety_yolo_web, zeynbabid246-beep/realtime-site-safety-monitoring, rakshitha-hm/safety-vision-api

## Tabel perbandingan

| # | Repo (URL) | Kategori | Stack (dari desc/API) | Kelas deteksi | Dashboard | Tracking | RTSP | PostgreSQL | Kitchen domain | Lisensi (GitHub API) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | github.com/BigSmokeweb/KitchenGuard-AI | A | Python, YOLOv11s, FastAPI, OpenCV, Telegram | hygene & PPE compliance kitchen | — | — | — | — | **Ya, langsung** | ? |
| 2 | github.com/rudramdindorkar/Real-Time-Kitchen-Hygiene-and-Safety-Monitoring-Using-YOLO11-and-TensorRT-on-NVIDIA-Jetson-Nano | A | Python, YOLO11, TensorRT, Jetson Nano | kitchen hygiene & safety | — | — | — | — | **Ya** | ? |
| 3 | github.com/SabrySalah/ppe-compliance-detection-restaurants- | A | Python, YOLO, restoran | PPE compliance restoran | — | — | — | — | **Ya, restoran** | ? |
| 4 | github.com/mh-masum6875/food-hygiene-vision | A | Python, YOLO, food hygiene | food hygiene | — | — | — | — | **Ya** | ? |
| 5 | github.com/karankhandelwal399-sudo/FoodVerse-AI | A | Python, AI pangan | food safety | — | — | — | — | **Ya** | ? |
| 6 | github.com/HafizulIkram/PPE-Detection-System-in-Food-Industry-YOLO | A | Python, YOLO | PPE industri makanan | — | — | — | — | **Ya, food industry** | ? |
| 7 | github.com/Rextuscano611/canteen-hygiene-detection | A | Python, YOLO | higinitas kantin | — | — | — | — | **Ya, canteen** | ? |
| 8 | github.com/hoanghapham/kitchen-monitoring | A | Python, YOLO | dish & tray tracking | — | ya (dish/tray) | — | — | **Ya** | ? |
| 9 | github.com/oloyedev/VisionTrack | B | Python, vision tracking | object tracking | — | ya | — | — | — | ? |
| 10 | github.com/saadkhan2003/CCTV_Video_Anomaly_Detection | B | Python, CCTV anomaly | anomali video CCTV | — | — | ya (CCTV) | — | — | Apache-2.0 |
| 11 | github.com/thiziri-arour/vision-tracking-project | B | Python, vision tracking | object tracking | — | ya | — | — | — | MIT |
| 12 | github.com/leosanjit10/YOLOv8-CCTV-Analytics-System | B | Python, YOLOv8, ByteTrack, Streamlit, SQLite | object detection + line-crossing + zone + heatmap | Streamlit | ByteTrack | yes | tidak (SQLite) | — | ? |
| 13 | github.com/Kimhyeonjung06/realtime-object-detection-tracking-app | B | Python, realtime detection+tracking | object detection/tracking | — | ya | — | — | — | MIT |
| 14 | github.com/mlihgenel/multi-camera-tracking | B | Python, multi-camera tracking | multi-camera tracking | — | ya (multi-cam) | likely | — | — | ? |
| 15 | github.com/jitendradoriya66/cctv-person-detector-ai | B | Python, person detector CCTV | person | — | — | ya (CCTV) | — | — | ? |
| 16 | github.com/asif3252/real-world-cctv-anomaly-detection | B | Python, CCTV anomaly | anomali CCTV | — | — | ya (CCTV) | — | — | ? |
| 17 | github.com/Nikitha4414/Vision-Based-Object-Detection-Tracking | B | Python, detection+tracking | object detection/tracking | — | ya | — | — | — | ? |
| 18 | github.com/The-Harsh-Vardhan/PPE-Safety-Compliance-Detection-System | C | Python, YOLO, PPE | PPE compliance | — | — | — | — | — | ? |
| 19 | github.com/Utkarshsomvanshi45/SafeVision-AI | C | TypeScript, AI safety platform | PPE + surveillance analytics | ya (platform) | likely | likely | — | — | ? |
| 20 | github.com/Abdelrahman-cs19/ppe-safety-detection | C | Python, YOLO, PPE | PPE safety | — | — | — | — | — | MIT |
| 21 | github.com/Hishammagdi/real-time-ppe-detection | C | Python, realtime PPE | PPE | — | — | — | — | — | ? |
| 22 | github.com/bashar-11/PPE-Detection.yolov11 | C | Python, YOLOv11, PPE | PPE | — | — | — | — | — | MIT |
| 23 | github.com/KristinZQ/safety_yolo_web | C | Python, YOLO, web | safety/PPE | web | — | — | — | — | ? |
| 24 | github.com/zeynbabid246-beep/realtime-site-safety-monitoring | C | — | — | — | — | — | — | — | **404 (repo tidak ada)** |
| 25 | github.com/rakshitha-hm/safety-vision-api | C | Python, API, vision | safety vision | via API | — | — | — | — | ? |

Catatan: kolom yang diisi "—" berarti tidak dapat disimpulkan dari
deskripsi/topik GitHub tanpa clone/inspeksi isi repo. Jadi jangan dianggap
pasti absen. Kolom lisensi: hanya 4 dari 24 repo yang ada menyatakan lisensi
ke GitHub API (saadkhan2003 Apache-2.0; thiziri-arour, Kimhyeonjung06,
Abdelrahman-cs19, bashar-11 MIT). Itu 5 bila dihitung — GitHub API
mengembalikan `?` untuk sisanya.

## Top Picks (untuk referensi pola, bukan integrasi langsung — P1)

1. **BigSmokeweb/KitchenGuard-AI** (A, #1) — satu-satunya kandidat top-5 dengan
   kombinasi kitchen domain langsung + FastAPI + YOLOv11 + Telegram alert.
   Paling dekat ke flaggable visual CCTV + skor kru di Meal QC.
2. **leosanjit10/YOLOv8-CCTV-Analytics-System** (B, #12) — tracking
   (ByteTrack), zona/line-crossing, heatmap, event log, PDF report, SQLite
   storage, Streamlit dashboard. Berguna sebagai pola storage/event, bukan
   sebagai runtime.

Utkarshsomvanshi45/SafeVision-AI (C, #19) dan hoanghapham/kitchen-monitoring
(A, #8) di-clone untuk inspeksi, tetapi nilainya lebih rendah (platform TS
generik dan dish/tray matcher). oloyedev/VisionTrack (B, #9) di-clone sebagai
pembanding tracking generik.
