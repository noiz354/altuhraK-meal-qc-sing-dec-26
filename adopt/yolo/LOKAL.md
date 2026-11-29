# VisionTrack & kitchen-monitoring — target LOKAL (venv host)

Target: `ENV=LOCAL` (AGENTS.md §3). Bukan docker. DB host 5433 (vector-ready).

## VisionTrack (`adopt/yolo/VisionTrack`)

DB via env (sama seperti `app.py`/`database.py`):

```bash
cd adopt/yolo/VisionTrack
python3 -m venv .venv
. .venv/bin/activate
pip install ultralytics opencv-python-headless psycopg[binary] python-dotenv pandas streamlit
export DB_HOST=127.0.0.1 DB_PORT=5433 DB_NAME=mealqc DB_USER=mealqc DB_PASSWORD=mealqc-local-only
streamlit run app.py --server.address=0.0.0.0 --server.port=8106
# buka http://localhost:8106
```

File `yolov8n.pt` sudah ada di clone. Belum diuji jalan.

## kitchen-monitoring (`adopt/yolo/kitchen-monitoring`)

```bash
cd adopt/yolo/kitchen-monitoring
uv sync --frozen --no-dev      # buat .venv lokal dari pyproject/uv.lock
. .venv/bin/activate
python src/gradio_ui/main.py   # http://localhost:8107
```

Folder `models/*.pt` upstream belum ada di clone — inferensi gagal sampai dilengkapi
(sumber belum jelas, `Q-KM-1`). UI bisa terbuka, inferensi mati.
