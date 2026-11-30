# Ranking CCTV / Live Dashboard — untuk Owner & Dapur (Meal QC)

Tanggal: 2026-11-30 · Sumber: `adopt/kitchen-cctv-repos-v2/setup.sh` (REPOS.md eval 2026-11 saat dijalankan) + `adopt/yolo/` + `docs/inspiration/` + 7 SPA.
Kebutuhan owner: **dashboard berisi CCTV live per dapur + semua alert**.

## Stacks

| # | Proyek | Stack | Live | Replay | Alert | PostgreSQL | Lisensi |
|---|--------|-------|------|--------|-------|------------|---------|
| G7/T7kitchen-cctv-repos-v2 #1 `sunilkmwtt/cctv` (home-cctv) | Django 5.2+DRF+PostgreSQL 17+MediaMTX 1.21+FFmpeg+htmx+hls.js | HLS via MediaMTX | MKV recording + calendar playback | ❌ | ✅ PG17 | ? (cek file LICENSE) |
| G7/T7kitchen-cctv-repos-v2 #2 `Vijayashok25/ai-smart-surveillance` | YOLOv8+ByteTrack+Streamlit+OpenCV+JSON/CSV | MJPEG stream | clip 10 dtk | ✅ searchable + CSV | ❌ JSON/CSV | ? |
| G7/T7kitchen-cctv-repos-v2 #3 `oloyedev/VisionTrack` | YOLOv8+ByteTrack+MediaMTX+PostgreSQL+Streamlit | OpenCV (bukan browser) | ❌ | ⚠️ table | ✅ PG sessions+rows | ? |
| G7/T5kitchen-cctv-repos-v2 #4 `vanshit14/Real-Time...Person-Detection` | YOLOv8n+worker+Bun+Hono API+React dashboard+MediaMTX+PostgreSQL+Redis Streams | **WebRTC/WHEP** (terkuat) | ❌ (snap URL saja) | ✅ person_detected | ✅ PG | ? |
| G7/T5kitchen-cctv-repos-v2 #5 `Ishan817/VigilEye` | YOLOv8+ByteTrack+Streamlit+Plotly+PostgreSQL+Shapely | Streamlit annotated | ❌ | ✅ alert table + timeline | ✅ PG+SQLite fallback | ? |

Status: semua 5 clone **BELUM dijalankan** — hanya `setup.sh` (evaluasi + clone) tidak dijalankan di sini. Lisensi semua "?" (file LICENSE tidak terverifikasi) — **tidak bisa produksi langsung**.

## Rank untuk OWNER (dashboard CCTV live per dapur + semua alert)

### 🥇 #1 `vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection`

Kenapa #1 untuk owner:
- **Satu-satunya dengan WebRTC/WHEP live view browser** (bukan HLS, bukan MJPEG, bukan OpenCV window). Owner di web dapur (browser) butuh stream browser — HLS juga bisa, tapi WHEP latensi ~200ms vs HLS ~2-6 detik.
- Yang memberi dashboard nyata: **React dashboard dengan JWT auth + camera CRUD + WebSocket events + WHEP live feed** + Docker Compose paling lengkap (worker+api+mediamtx+postgres+redis) di antara 25 kandidat.
- Schema: users, cameras, alerts, stats (PostgreSQL primary) → per dapur = per camera row.
- Docker Compose paling lengkap (worker + api + mediamtx + postgres + redis).
- Alert = `person_detected` dedup key — cocok untuk dapur (zone intrusion/deteksi orang tidak memakai topi).

Kenapa bukan # lainnya untuk owner:
- `VisionTrack`/`VigilEye` live = OpenCV window (tidak cocok untuk web owner).
- `sunilkmwtt/cctv` live = HLS via htmx (tidak ada React, tidak ada dedup alert).

### 🥈 #2 `sunilkmwtt/cctv` (home-cctv) — backbone DVR

Kenapa #2:
- Satu-satunya dengan triad DVR lengkap: **live HLS + recording MKV + playback calendar/hourly/seekable + storage API PostgreSQL**. Owner butuh "semua alert" bisa diputar ulang — hanya repo ini yang memberi playback.
- Komponen yang dipakai: MediaMTX config + PostgreSQL schema + recorder service + playback calendar UI (jangan modifikasi Django-nya; jalankan as-is untuk validasi DVR lalu tambahkan pemutar event dari #2).

Kenapa bukan #1: Tidak ada AI event log (tanpa YOLO) — alert kosong. Kombinasi #2 ai-smart-surveillance memberi alert layer.

### 🥉 #3 `Vijayashok25/ai-smart-surveillance` — alert layer

Kenapa #3:
- Satu-satunya dengan **searchable alert log + clip playback + snapshot evidence + CSV export** di Streamlit. Owner butuh "lihat semua alert dari semua dapur" — hanya repo ini yang memberi grep & CSV.
- Deteksi: COCO 80 classes (person, vehicle, utensils — kitchen-relevant). Mengirim snapshot + clip per alert ke bukti.

---

## Rank untuk DAPUR (tile per dapur + antrean)

### 🥇 #1 `vanshit14/...` (sama) — karena dapur = viewer di HP browser, WHEP jauh lebih baik daripada HLS

### 🥈 #2 `sunilkmwtt/cctv` — DVR playback di dapur untuk review insiden

### 🥉 #3 `oloyedev/VisionTrack` — wiring detection→ByteTrack→PostgreSQL (paling mudah di-copy wiring-nya)

Wiring yang dipakai:
- `mediamtx/mediamtx.yml` + `database.py` (schema) + `detector.py` (YOLOv8+ByteTrack wrapper) + `bytetrack.yaml` (conf=0.5) — copy-paste ready sebagai Python worker yang baca RTSP dari MediaMTX yang sudah di #1.

---

## Ranking gabungan Owner + Dapur (1–5, tertinggi di atas)

| Rank | Proyek | Alasan 1 baris |
|------|--------|----------------|
| 1 | **`vanshit14/...Person-Detection`** | WebRTC/WHEP live view browser + React dashboard + JWT + WebSocket dedup — **satu-satunya yang benar-benar bisa dibuka di owner browser hari ini** |
| 2 | **`sunilkmwtt/cctv`** | DVR triad lengkap (live HLS + recording MKV + playback seekable + PostgreSQL) — backbone owner |
| 3 | **`Vijayashok25/ai-smart-surveillance`** | Alert layer satu-satunya dengan evidence gallery + CSV — tutup gap owner "semua alert" |
| 4 | **`oloyedev/VisionTrack`** | Wiring reference detection→ByteTrack→PG untuk Python worker dapur |
| 5 | **`Ishan817/VigilEye`** | Zone-intrusion Shapely polygon logic untuk kitchen restricted area |
| 6 | **G03 `yapweijun1996/Screen-Recorder`** (frontend SPA di `frontend/shared/packages/video/`) | Frontend React 19+Vite 6 exact match — WebCodecs export pipeline, bukan CCTV server |

---

## Cara Pakai (tanpa menulis ulang framework)

1. **Clone**: `git clone --depth 1 https://github.com/vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection.git adopt/kitchen-cctv-repos-v2/` (atau jalankan `adopt/kitchen-cctv-repos-v2/setup.sh` PHASE 2).
2. **Lisensi check**: `cat <repo>/LICENSE[.md]` — semua "?" dari API, harus di-verifikasi sebelum produksi (All Rights Reserved bila tidak ada).
3. **Viewer frontend:** Ambil `HlsPlayer.tsx` dari `frontend/shared/packages/camera/` (sudah dipasang ke dapur — pakai `live_monitor` flag, OFF = 0 byte, lazy load HLS) sebagai titik integrasi MediaMTX HLS (atau WHEP bila pakai vanshit).
4. **Overlay skor/alert:** komponen Meal QC terpisah — tiles TIDAK menilai orang (P4). Alert berasal dari worker YOLO, bukan dari UI.
5. **Docker Compose:** vanshit punya Compose lengkap — audit `.env` + network sebelum dijalankan (jangan jalankan `docker compose` mentah di repo utama; jalankan di worktree/sandbox).

---

## Gap yang Belum Ditutup

- Lisensi semua 5 clone = "?" — **harus `ls <repo>/LICENSE`** sebelum produksi.
- `yolo/` di `adopt/yolo/` kosong (hanya file LOKAL.md, PAKAI-AS-IS.md) — tidak ada `.pt` weights committed selain VisionTrack `yolov8n.pt`.
- HLS vs WHEP: `live_monitor` saat ini snapshot (ADR-0005, bukan WebRTC) — pindah ke WHEP perlu MediaMTX WHEP config (dari vanshit) + worker RTSP.
- Event dedup `person_detected` (vanshit) vs ByteTrack IDs (VisionTrack/VigilEye) — perlu pilihan: ByteTrack persistent IDs untuk jejak dapur, atau dedup simple untuk alert owner.
