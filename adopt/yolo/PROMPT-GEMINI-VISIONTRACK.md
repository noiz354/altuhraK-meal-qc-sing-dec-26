# VisionTrack — Prompt End-to-End CCTV App (copy ke Gemini)

> Copy semua di bawah ini ke Gemini. Hasilkan satu folder proyek, bukan snippet.

---

Build a complete, runnable CCTV analytics application called **VisionTrack** — a real-time object detection + multi-object tracking dashboard for a kitchen CCTV camera.

## Tech stack (wajib)

- Python 3.12, YOLOv8 (`ultralytics`, model `yolov8n.pt`), ByteTrack (`bytetrack.yaml`), OpenCV
- RTSP input: `rtsp://127.0.0.1:8554/cctv` via MediaMTX v1.21.4 (Linux amd64) di `:8554`
- Dashboard: Streamlit di `:8106`, UI "Gallery Bukti Visual" grid 4 kolom
- Database: PostgreSQL 17 (`mealqc` DB, user `mealqc`), via `psycopg`
- Web upload: HTTP server ringan di `:8108` (stdlib saja, tanpa FastAPI) untuk upload mp4 → publish RTSP loop

## Generator

- `rtsp_publish.py` — ffmpeg `-re -stream_loop -1` baca `videos/cctv_test.mp4` → publish h264 ke `rtsp://127.0.0.1:8554/cctv` (gunakan `ffmpeg -f rtsp -rtsp_flags listen` atau publish client ke MediaMTX)
- `ingest.py` — `GET /` halaman HTML upload + `POST /upload` multipart → simpan ke `videos/` (lowercase + spasi→underscore) → restart publisher dengan file baru

## Detector & tracker

- `detector.py` — `model.track(source=frame, conf=0.5, persist=True, tracker="bytetrack.yaml")`, kembalikan annotated frame + list deteksi `{object, confidence, track_id, bbox}`. Tambahkan field `alert`: bila `object == "person"` → `"PPE: cek penutup kepala"` (pola, bukan model PPE)
- `processor.py` — `create_analytics()` + `update_analytics()`: hitung `seen_objects` per `track_id`, `visible_by_class` per frame
- `camera.py` — `open_camera(source)` wrapper `cv2.VideoCapture`

## Detection loop (detect.py)

1. Buka RTSP `rtsp://127.0.0.1:8554/cctv` via `open_camera()`
2. Loop: baca frame → `detect_objects()` → filter deteksi baru (`track_id` belum di `seen_objects`)
3. Untuk tiap deteksi baru: crop bbox → simpan `snapshots/<session>_<track>_<object>.jpg`, sertakan path di record
4. `save_detections(session_id, records)` ke PostgreSQL; tampilkan annotate + FPS via `cv2.imshow`; tekan `q` untuk berhenti

## Database schema (PostgreSQL)

```sql
CREATE TABLE IF NOT EXISTS detection_sessions (
  id SERIAL PRIMARY KEY,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS detected_objects (
  id SERIAL PRIMARY KEY,
  session_id INTEGER REFERENCES detection_sessions(id),
  track_id INTEGER NOT NULL,
  object_name VARCHAR(100) NOT NULL,
  confidence FLOAT NOT NULL,
  detected_at TIMESTAMPTZ DEFAULT NOW(),
  snapshot_path TEXT,
  bbox JSONB,
  alert VARCHAR(100),
  UNIQUE(session_id, track_id)
);
-- migrasi: ALTER TABLE ... ADD COLUMN IF NOT EXISTS snapshot_path/bbox/alert
```

Env: `DB_HOST=127.0.0.1 DB_PORT=5433 DB_NAME=mealqc DB_USER=mealqc DB_PASSWORD=mealqc-local-only`

## Dashboard (app.py, Streamlit)

- Page config: `VisionTrack`, wide layout, icon 👁️
- Query: overview (total sessions, total objects, categories), category summary, recent detections (20), sessions
- Visuals:
  1. System Overview: 3 metric cards
  2. Object Detection Analytics: bar chart + dataframe
  3. Recent Detection Records: dataframe + banner error merah bila ada `alert`
  4. **Gallery - Bukti Visual**: grid 4 kolom `st.image(snapshot_path)` + caption `object #track confidence` + `st.warning(alert)` (12 foto terbaru)
  5. Detection Session History: dataframe
- Tangani error DB dengan `st.error`

## Cara menjalankan (berikan sebagai README)

```bash
# Terminal 1
cd mediamtx-linux && ./mediamtx
# Terminal 2
python3 ingest.py --port 8108        # upload via http://localhost:8108
# Terminal 3
streamlit run app.py --server.address=0.0.0.0 --server.port=8106
python3 detect.py
```

## Batasan

- Hanya RTSP loop file video — belum ada live webcam HP/Browser (WebRTC/WHIP)
- Aturan `alert` PPE adalah placeholder pola — belum ada model penutup kepala terlatih
- Lisensi repo upstream tidak eksplisit — jangan klaim MIT
